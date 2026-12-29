// Live wall-clock server + two independently decoded, script-controlled seats.
// Runs locally, never submits progression. Restart each completed round.
import { WebSocket } from "ws";
import { once } from "node:events";
import { createLobbyServer } from "../../server/index.js";
import { SnapshotDecoder, SNAPSHOT_CODEC } from "../../src/snapshot-delta.js";
import { unpackGame } from "../../src/multiplayer-protocol.js";
const service = createLobbyServer({ diagnostics: true });
await new Promise((resolve) => service.server.listen(0, "127.0.0.1", resolve));
const clients = [];
const seconds = Number(process.env.SECONDS_PER_MODE || 600);
let rounds = 0,
  inputs = 0;
try {
  for (let i = 0; i < 2; i++) {
    const ws = new WebSocket("ws://127.0.0.1:" + service.server.address().port);
    await once(ws, "open");
    const decoder = new SnapshotDecoder(),
      client = { ws, frames: 0 };
    clients.push(client);
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw);
      if (msg.kind === "error") throw Error(msg.message);
      if (msg.kind !== "snapshot") return;
      const state = decoder.receive(msg);
      if (!state) throw Error("Missed snapshot");
      client.game = unpackGame(state.game, client.game);
      client.frames++;
      client.round = state.roundId;
    });
    ws.send(
      JSON.stringify({
        kind: "join",
        mode: "tdm",
        guest: true,
        element: i ? "water" : "air",
        snapshotCodec: SNAPSHOT_CODEC,
        movementPrediction: "movement-v1",
      }),
    );
    await once(ws, "message");
  }
  const [room] = service.rooms.values();
  if (room.members.size !== 2) throw Error("Room mismatch");
  const start = () => {
    room.startBattle();
    rounds++;
  };
  start();
  const begin = performance.now();
  let next = 30;
  while (true) {
    if (room.phase === "results") {
      room.preparedGame = null;
      room.createLobby();
      start();
    }
    inputs++;
    for (const [i, { ws }] of clients.entries()) {
      const angle = inputs / 20 + i * Math.PI;
      const send = (data) => ws.send(JSON.stringify(data));
      send({
        kind: "move",
        x: Math.cos(angle),
        y: Math.sin(angle),
        seq: inputs,
      });
      if (inputs % 10 === 0) send({ kind: "strike" });
      if (inputs % 50 === 0) send({ kind: "startCharge" });
      if (inputs % 50 === 25) send({ kind: "releaseCharge" });
      if (inputs % 160 === 0) send({ kind: "utility", args: [true] });
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
    const elapsed = (performance.now() - begin) / 1000;
    if (elapsed >= next || elapsed >= seconds) {
      console.log(
        JSON.stringify({
          elapsed,
          rounds,
          frames: clients.map((c) => c.frames),
          sameRound: clients[0].round === clients[1].round,
          phase: room.phase,
          heap: process.memoryUsage().heapUsed,
        }),
      );
      next += 30;
    }
    if (elapsed >= seconds) break;
  }
} finally {
  for (const { ws } of clients) ws.terminate();
  await service.close();
}
