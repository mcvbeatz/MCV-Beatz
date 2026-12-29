import { advanceSimulation } from "../src/simulation-clock.js";
import { SocialHub, SOCIAL_CAPABILITY } from "./social.js";
import { authoritativeResults, ResultOutbox } from "./verified-results.js";
import {
  SPECTATOR_CAPABILITY,
  MAX_SPECTATORS,
  roomStatus,
} from "../src/lobby-status.js";
import { enableMovement, MOVEMENT_CAPABILITY } from "../src/movement-ack.js";
import { LOBBY_PROTOCOL, SnapshotGraph } from "../src/multiplayer-protocol.js";
import http from "node:http";
import { performance } from "node:perf_hooks";
import { SnapshotEncoder, SNAPSHOT_CODEC } from "../src/snapshot-delta.js";
import { NetworkMetrics } from "./network-metrics.js";
import { pathToFileURL } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { MULTIPLAYER_MODES } from "../src/mode-catalog.js";
import { LobbyRoom } from "../src/lobby-room.js";
export function createLobbyServer({
  verifyUser,
  socialRpc = null,
  saveVerifiedResult = null,
  outboxPath = null,
  loadPlayerStats = async () => null,
  origins = [],
  maxRooms = 12,
  snapshotHz = 10,
  prediction = process.env.MOVEMENT_PREDICTION !== "0",
  diagnostics = process.env.NETWORK_DIAGNOSTICS === "1",
  compression = process.env.WS_COMPRESSION !== "0",
  compressionLevel = Number(process.env.WS_COMPRESSION_LEVEL || 6),
} = {}) {
  if (![10, 15, 20, 30].includes(snapshotHz))
    throw Error("Unsupported snapshot cadence");
  const metrics = new NetworkMetrics(diagnostics);
  const rooms = new Map(),
    clients = new Map();
  const social = new SocialHub({ rpc: socialRpc, clients, rooms });
  const outbox = new ResultOutbox(saveVerifiedResult, outboxPath);
  const submitted = new WeakMap();
  const guestSessions = new Map();
  const encoders = new WeakMap();
  const graphs = new WeakMap();
  const server = http.createServer((req, res) => {
    if (diagnostics && req.url === "/network-metrics") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(metrics.report()));
      return;
    }
    res.writeHead(req.url === "/health" ? 200 : 404, {
      "Content-Type": "application/json",
    });
    res.end(
      JSON.stringify({
        ok: req.url === "/health",
        rooms: rooms.size,
        protocolVersion: LOBBY_PROTOCOL,
        snapshotCodec: SNAPSHOT_CODEC,
        socialFeatures: socialRpc ? SOCIAL_CAPABILITY : null,
        verifiedRankings: !!saveVerifiedResult,
        lobbyFeatures: SPECTATOR_CAPABILITY,
        movementPrediction: prediction ? MOVEMENT_CAPABILITY : null,
      }),
    );
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 8192,
    perMessageDeflate: compression
      ? {
          threshold: 1024,
          zlibDeflateOptions: {
            level: Math.max(1, Math.min(9, compressionLevel || 6)),
          },
        }
      : false,
    verifyClient: ({ origin }) => !origins.length || origins.includes(origin),
  });
  const transmit = (ws, json, snapshot = false, byteLength) => {
    if (
      ws.readyState !== WebSocket.OPEN ||
      (snapshot && (ws.bufferedAmount >= 256 * 1024 || ws.snapshotPending))
    ) {
      metrics.add("skippedSends");
      return false;
    }
    const bytes = byteLength ?? (diagnostics ? Buffer.byteLength(json) : 0);
    metrics.add("serializedBytes", bytes);
    if (snapshot) metrics.observe("snapshotBytes", bytes);
    const start = performance.now();
    if (snapshot) ws.snapshotPending = true;
    ws.send(json, () => {
      if (snapshot) ws.snapshotPending = false;
      metrics.observe("sendCompletionMs", performance.now() - start);
    });
    return true;
  };
  const send = (ws, packet) => {
    const start = performance.now();
    const json = JSON.stringify(packet);
    metrics.observe("serializeMs", performance.now() - start);
    return transmit(ws, json, packet.kind === "state");
  };
  function leave(ws, reconnect = false) {
    const c = clients.get(ws);
    if (c) {
      metrics.setActive(ws, false);
      c.room?.leave(c.user.id, { reconnect });
      if (c.resumeToken && guestSessions.has(c.resumeToken))
        guestSessions.get(c.resumeToken).until = Date.now() + 60000;
      clients.delete(ws);
      if (c.room && !c.room.population && !c.room.rejoinReservations.size)
        rooms.delete(c.room.id);
    }
  }
  wss.on("connection", (ws) => {
    metrics.track(ws);
    ws.isAlive = true;
    ws.on("pong", () => (ws.isAlive = true));
    let busy = false,
      windowAt = Date.now(),
      messages = 0;
    const authTimeout = setTimeout(() => {
      if (!clients.has(ws) && !social.peers.has(ws))
        ws.close(1008, "Lobby request required");
    }, 10000);
    ws.on("message", async (raw) => {
      if (Date.now() - windowAt > 1000) {
        messages = 0;
        windowAt = Date.now();
      }
      if (++messages > 100) return ws.close(1008, "Too many messages");
      try {
        const msg = JSON.parse(raw);
        let c = clients.get(ws);
        if (msg.kind === "social-auth") {
          if (busy || social.peers.has(ws) || c) return;
          if (!socialRpc)
            throw Error("Friends requires the server and database update.");
          busy = true;
          const user = await verifyUser(msg.token);
          if (!user?.id || ws.readyState !== WebSocket.OPEN) {
            busy = false;
            return;
          }
          social.attach(ws, user, msg.token);
          clearTimeout(authTimeout);
          busy = false;
          send(ws, { kind: "social-ready", capability: SOCIAL_CAPABILITY });
          return;
        }
        if (msg.kind === "social") {
          if (!social.peers.has(ws)) throw Error("Sign in required");
          if (busy) {
            send(ws, {
              kind: "social-result",
              requestId: msg.requestId,
              error: "Another request is pending. Please retry.",
            });
            return;
          }
          busy = true;
          try {
            send(ws, {
              kind: "social-result",
              requestId: msg.requestId,
              data: await social.act(ws, msg),
            });
          } catch (error) {
            send(ws, {
              kind: "social-result",
              requestId: msg.requestId,
              error: error.message,
            });
          } finally {
            busy = false;
          }
          return;
        }
        if (["browse", "join"].includes(msg.kind)) {
          if (busy) return;
          busy = true;
          if (!MULTIPLAYER_MODES.includes(msg.mode))
            throw new Error("Unknown multiplayer mode");
          if (!c) {
            const guest = msg.guest === true && msg.token == null;
            for (const [token, session] of guestSessions)
              if (session.until <= Date.now()) guestSessions.delete(token);
            const resumed =
              guest && typeof msg.guestResume === "string"
                ? guestSessions.get(msg.guestResume)
                : null;
            if (guest && !resumed && guestSessions.size >= 1024)
              throw new Error("Guest connections are busy. Try again shortly.");
            const guestId = guest ? crypto.randomUUID() : null;
            const user = guest
              ? resumed?.user || {
                  id: `guest:${guestId}`,
                  guest: true,
                  user_metadata: {
                    username: `Guest ${guestId.slice(0, 6).toUpperCase()}`,
                  },
                }
              : { ...(await verifyUser(msg.token)), guest: false };
            if (ws.readyState !== WebSocket.OPEN) return;
            if (!user?.id) throw new Error("Sign in to join an online lobby.");
            const stats = user.guest
              ? null
              : await Promise.resolve()
                  .then(() => loadPlayerStats(user, msg.token))
                  .catch(() => null);
            if (ws.readyState !== WebSocket.OPEN) return;
            for (const [other, member] of clients)
              if (member.user.id === user.id) {
                send(other, {
                  kind: "error",
                  message:
                    "This account connected in another browser. Use different accounts to play together.",
                });
                leave(other, true);
                other.close(1000, "Joined on another connection");
              }
            c = {
              user,
              stats,
              spectators: msg.lobbyFeatures === SPECTATOR_CAPABILITY,
              resumeToken: guest
                ? resumed
                  ? msg.guestResume
                  : crypto.randomUUID()
                : null,
              room: null,
              delta: msg.snapshotCodec === SNAPSHOT_CODEC,
              prediction:
                prediction &&
                msg.movementPrediction === MOVEMENT_CAPABILITY &&
                msg.snapshotCodec === SNAPSHOT_CODEC,
              frameId: 0,
            };
            clients.set(ws, c);
            if (guest)
              guestSessions.set(c.resumeToken, { user, until: Infinity });
            clearTimeout(authTimeout);
          }
          if (c.room) throw new Error("Leave your current lobby first.");
          if (msg.kind === "browse") {
            send(ws, {
              kind: "directory",
              protocolVersion: LOBBY_PROTOCOL,
              mode: msg.mode,
              rooms: [...rooms.values()]
                .filter(
                  (r) =>
                    r.mode === msg.mode &&
                    (c.spectators || r.phase === "lobby"),
                )
                .map((r) => ({
                  roomId: r.id,
                  captainName: r.members.get(r.captain)?.name || "Player",
                  humans: r.members.size,
                  capacity: r.capacity,
                  spectators: r.spectators.size,
                  canSpectate:
                    c.spectators &&
                    r.phase !== "lobby" &&
                    r.spectatorOccupancy < MAX_SPECTATORS,
                  ...roomStatus(r),
                })),
            });
          } else {
            const action = msg.action || "auto";
            if (!["auto", "quick", "create", "join"].includes(action))
              throw new Error("Unknown lobby action");
            let room =
              action === "join"
                ? rooms.get(msg.roomId)
                : ["auto", "quick"].includes(action)
                  ? [...rooms.values()].find(
                      (r) =>
                        (action === "quick" || r.mode === msg.mode) &&
                        r.phase === "lobby" &&
                        r.members.size < r.capacity,
                    )
                  : null;
            if (
              action === "join" &&
              (!room ||
                room.mode !== msg.mode ||
                (room.phase === "lobby" &&
                  room.members.size >= room.capacity) ||
                (room.phase !== "lobby" &&
                  (!c.spectators ||
                    (room.spectatorOccupancy >= MAX_SPECTATORS &&
                      !room.canResume(c.user.id)))))
            )
              throw new Error(
                "That lobby is full or no longer open. Refresh the list or create a lobby.",
              );
            if (!room) {
              if (rooms.size >= maxRooms)
                throw new Error("All rooms are busy. Try again shortly.");
              room = new LobbyRoom(msg.mode);
              rooms.set(room.id, room);
            }
            if (room.mode === "turnpike" && !c.spectators)
              throw new Error(
                "Racing has updated course walls. Refresh the game website before joining.",
              );
            const watching =
              room.phase !== "lobby" || room.members.size >= room.capacity;
            room[watching ? "spectate" : "join"](
              c.user.id,
              c.user.user_metadata?.username,
              msg.element,
              msg.cosmetics,
              { guest: c.user.guest, stats: c.stats },
            );
            if (c.prediction && room.members.has(c.user.id))
              enableMovement(room.members.get(c.user.id));
            c.room = room;
            metrics.setActive(ws, true);
            c.frameId = 0;
            if (c.delta)
              send(ws, {
                kind: "identity",
                movementPrediction: c.prediction ? MOVEMENT_CAPABILITY : null,
                protocolVersion: LOBBY_PROTOCOL,
                userId: c.user.id,
                lobbyFeatures: c.spectators ? SPECTATOR_CAPABILITY : null,
                resumeToken: c.resumeToken,
              });
            else
              send(ws, {
                kind: "state",
                userId: c.user.id,
                ...room.snapshot(),
              });
          }
          busy = false;
          return;
        }
        if (!c) return;
        if (msg.kind === "leave") {
          leave(ws);
          ws.close(1000, "Left lobby");
          return;
        }
        if (msg.kind === "ping") {
          const tick = metrics.samples.tickMs;
          send(ws, {
            kind: "pong",
            at: Number(msg.at) || 0,
            tickMs: msg.timing && tick?.n ? tick.sum / tick.n : undefined,
          });
          return;
        }
        if (!c.room) return;
        if (msg.kind === "resync" && c.delta) {
          if (!c.lastResync || Date.now() - c.lastResync >= 1000) {
            c.frameId = 0;
            c.lastResync = Date.now();
            metrics.add("resyncs");
          }
          return;
        }
        const result = c.room.command(c.user.id, msg);
        for (const userId of result?.kicked || []) {
          for (const [other, member] of clients) {
            if (member.room === c.room && member.user.id === userId) {
              metrics.setActive(other, false);
              member.room = null;
              send(other, {
                kind: "kicked",
                message:
                  "The captain reduced the player limit and removed you from this lobby. Choose another lobby or create your own.",
              });
            }
          }
        }
      } catch (error) {
        busy = false;
        send(ws, { kind: "error", message: error.message });
      }
    });
    ws.on("close", () => {
      clearTimeout(authTimeout);
      metrics.collect(ws, true);
      social.detach(ws);
      leave(ws, true);
    });
    ws.on("error", () => {});
  });
  let frame = 0,
    last = Date.now();
  const timer = setInterval(() => {
    const now = Date.now(),
      dt = Math.max(0, (now - last) / 1000);
    metrics.add(
      "playerSeconds",
      ([...clients.values()].filter((c) => c.room).length * (now - last)) /
        1000,
    );
    metrics.add("roomSeconds", (rooms.size * (now - last)) / 1000);
    last = now;
    const tickStart = performance.now();
    for (const room of rooms.values()) {
      try {
        const combatStart = performance.now();
        if (room.phase === "battle" && !room.game.finished) {
          advanceSimulation(dt, 0.05, (step) => {
            room.tick(step);
            return room.phase === "battle" && !room.game.finished;
          });
        } else room.tick(Math.min(dt, 0.05));
        if (
          saveVerifiedResult &&
          room.game.finished &&
          submitted.get(room) !== room.roundId
        ) {
          outbox.add(authoritativeResults(room));
          submitted.set(room, room.roundId);
        }
        if (!room.population && !room.rejoinReservations.size) {
          rooms.delete(room.id);
          continue;
        }
        metrics.observe("combatMs", performance.now() - combatStart);
        const tick = ++room.sequence;
        if (
          Math.floor((tick * snapshotHz) / 30) !==
          Math.floor(((tick - 1) * snapshotHz) / 30)
        ) {
          const recipients = [];
          for (const entry of clients) {
            const [ws, c] = entry;
            if (c.room !== room) continue;
            if (
              ws.readyState !== WebSocket.OPEN ||
              ws.snapshotPending ||
              ws.bufferedAmount >= 256 * 1024
            ) {
              metrics.add("skippedSends");
              continue;
            }
            recipients.push(entry);
          }
          if (!recipients.length) {
            room.game.audioEvents = [];
            continue;
          }
          const hasDelta = recipients.some(([, c]) => c.delta);
          const packStart = performance.now();
          let graph = graphs.get(room);
          if (hasDelta && !graph)
            graphs.set(room, (graph = new SnapshotGraph()));
          const state = room.snapshot(hasDelta ? graph : null);
          const legacy =
            hasDelta && recipients.some(([, c]) => !c.delta)
              ? room.snapshot()
              : state;
          metrics.observe("packMs", performance.now() - packStart);
          metrics.add("snapshots");
          let encoded;
          if (hasDelta) {
            let encoder = encoders.get(room);
            if (!encoder) encoders.set(room, (encoder = new SnapshotEncoder()));
            const start = performance.now();
            encoded = encoder.encode(state);
            if (
              diagnostics &&
              (encoded.materialized ||
                recipients.some(
                  ([, c]) => c.delta && c.frameId !== encoded.id - 1,
                ))
            ) {
              encoded.fullBytes = Buffer.byteLength(encoded.full);
              metrics.observe("fullSnapshotBytes", encoded.fullBytes);
            }
            metrics.observe("encodeMs", performance.now() - start);
            if (diagnostics)
              encoded.deltaBytes = Buffer.byteLength(encoded.delta);
          }
          for (const [ws, c] of recipients) {
            const member = room.members.get(c.user.id);
            if (c.prediction && member && !member.moveState)
              enableMovement(member);
            if (!c.delta)
              send(ws, { kind: "state", userId: c.user.id, ...legacy });
            else {
              const full = c.frameId !== encoded.id - 1 || encoded.keyframe;
              if (
                transmit(
                  ws,
                  full ? encoded.full : encoded.delta,
                  true,
                  full ? encoded.fullBytes : encoded.deltaBytes,
                )
              ) {
                c.frameId = encoded.id;
                metrics.add(full ? "keyframes" : "deltaFrames");
              }
            }
          }
          room.game.audioEvents = [];
        }
      } catch (error) {
        console.error("Room stopped:", error.message);
        for (const [ws, c] of clients)
          if (c.room === room) {
            send(ws, {
              kind: "error",
              message: "The room stopped. Please rejoin.",
            });
            ws.close(1011);
          }
        rooms.delete(room.id);
      }
    }
    metrics.observe("tickMs", performance.now() - tickStart);
    if (++frame % 600 === 0) social.expire();
    if (frame % 600 === 0)
      for (const ws of wss.clients) {
        if (!ws.isAlive) ws.terminate();
        else {
          ws.isAlive = false;
          ws.ping();
        }
      }
  }, 1000 / 30);
  const resultTimer = setInterval(() => outbox.flush(), 5000);
  resultTimer.unref();
  const metricsTimer = diagnostics
    ? setInterval(() => {
        console.log(JSON.stringify({ network: metrics.report() }));
        metrics.reset();
      }, 60000)
    : null;
  metricsTimer?.unref();
  return {
    metrics,
    social,
    outbox,
    server,
    wss,
    rooms,
    close: async () => {
      clearInterval(timer);
      clearInterval(resultTimer);
      clearInterval(metricsTimer);
      metrics.close();
      for (const ws of wss.clients) ws.terminate();
      await new Promise((r) => wss.close(r));
      await new Promise((r) => server.close(r));
    },
  };
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const verifyUser = async (token) => {
    if (!url || !key)
      throw new Error("Account sign-in is not configured on this server.");
    if (typeof token !== "string" || token.length > 4096)
      throw new Error("Sign in required");
    const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Your session expired. Sign in again.");
    const user = await response.json();
    const profile = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=username`,
      {
        headers: { apikey: key, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!profile.ok) throw Error("Account profile is unavailable.");
    const [row] = await profile.json();
    if (!row) throw Error("Account profile is unavailable.");
    return {
      ...user,
      user_metadata: { ...user.user_metadata, username: row.username },
    };
  };
  const rpc = async (key, token, name, body) => {
    const response = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/rpc/${name}`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) {
      const e = await response.json().catch(() => ({}));
      throw Error(e.message || "Account service unavailable");
    }
    return response.status === 204 ? null : response.json();
  };
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const app = createLobbyServer({
    verifyUser,
    socialRpc:
      url && key
        ? (token, action, username, request) =>
            rpc(key, token, "friend_action", {
              p_action: action,
              p_username: username || null,
              p_request: request || null,
            })
        : null,
    saveVerifiedResult:
      url && serviceKey
        ? ({ userId, match }) =>
            rpc(serviceKey, serviceKey, "record_verified_match", {
              p_user: userId,
              p_match: match,
            })
        : null,
    outboxPath:
      process.env.RESULT_OUTBOX_PATH || "/tmp/fusion-verified-results.json",
    loadPlayerStats: async (user, token) => {
      const response = await fetch(
        `${url.replace(/\/$/, "")}/rest/v1/player_stats?user_id=eq.${encodeURIComponent(user.id)}&select=kills,deaths,wins,losses`,
        {
          headers: { apikey: key, Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(5000),
        },
      );
      return response.ok ? (await response.json())[0] : null;
    },
    origins: (
      process.env.ALLOWED_ORIGINS || "https://mcvbeatz.github.io"
    ).split(","),
  });
  app.server.listen(Number(process.env.PORT) || 8080, "0.0.0.0", () =>
    console.log("Fusion Throwdown lobby server ready"),
  );
}
