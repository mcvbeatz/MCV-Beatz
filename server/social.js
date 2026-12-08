import { MAX_SPECTATORS, roomStatus } from "../src/lobby-status.js";
export const SOCIAL_CAPABILITY = "friends-v1";
export class SocialHub {
  constructor({ rpc, clients, rooms, now = () => Date.now() }) {
    Object.assign(this, { rpc, clients, rooms, now });
    this.peers = new Map();
    this.invites = new Map();
    this.limits = new Map();
  }
  attach(ws, user, token) {
    if (this.peers.size >= 128)
      throw Error("Friends connections are busy. Retry shortly.");
    let expires = this.now() + 3600000;
    try {
      expires = Math.min(
        expires,
        JSON.parse(Buffer.from(token.split(".")[1], "base64url")).exp * 1000 ||
          expires,
      );
    } catch {}
    this.peers.set(ws, { user, token, expires });
  }
  expire() {
    for (const [ws, p] of this.peers)
      if (p.expires <= this.now()) {
        this.detach(ws);
        ws.close(1008, "Sign in again");
      }
  }
  detach(ws) {
    this.peers.delete(ws);
  }
  limit(id) {
    const now = this.now(),
      old = this.limits.get(id),
      entry = old && now - old.at < 60000 ? old : { at: now, count: 0 };
    this.limits.set(id, entry);
    if (++entry.count > 30)
      throw Error("Too many social actions. Try again shortly.");
    for (const [key, v] of this.limits)
      if (now - v.at > 60000) this.limits.delete(key);
  }
  availability(id) {
    const connections = [...this.clients.values()].filter(
      (c) => !c.user.guest && c.user.id === id,
    );
    const c = connections.find((c) => c.room),
      r = c?.room;
    const online =
      connections.length > 0 ||
      [...this.peers.values()].some((p) => p.user.id === id);
    if (!r) return { online, status: online ? "Available" : "Offline" };
    const joinable =
      r.phase === "lobby"
        ? r.members.size < r.capacity
        : r.spectatorOccupancy < MAX_SPECTATORS;
    return {
      online: true,
      status: roomStatus(r).status || r.phase,
      roomId: r.id,
      mode: r.mode,
      joinable,
      reason: joinable ? "" : "Lobby and spectator seats are full",
    };
  }
  async act(ws, msg) {
    const p = this.peers.get(ws);
    if (!p) throw Error("Sign in to use Friends.");
    const id = p.user.id,
      action = msg.action;
    if (action !== "list") this.limit(id);
    const friendActions = [
      "list",
      "request",
      "accept",
      "decline",
      "cancel",
      "remove",
    ];
    const rows = await this.rpc(
      p.token,
      friendActions.includes(action) ? action : "list",
      msg.username,
      msg.request,
    );
    const friends = new Set(
      rows.filter((r) => r.status === "accepted").map((r) => r.userId),
    );
    const now = this.now();
    for (const [key, i] of this.invites)
      if (i.expires <= now) this.invites.delete(key);
    if (action === "invite") {
      if (!friends.has(msg.target))
        throw Error("Only accepted friends can be invited.");
      const c = [...this.clients.values()].find(
        (c) => c.user.id === id && c.room,
      );
      if (!c) throw Error("Join a lobby before inviting a friend.");
      const a = this.availability(id);
      if (!a.joinable) throw Error(a.reason);
      const key = `${id}:${msg.target}:${c.room.id}`;
      if (!this.invites.has(key))
        this.invites.set(key, {
          id: key,
          from: id,
          username: p.user.user_metadata.username,
          to: msg.target,
          roomId: c.room.id,
          mode: c.room.mode,
          expires: now + 120000,
        });
    } else if (["acceptInvite", "declineInvite"].includes(action)) {
      const invite = this.invites.get(msg.invite);
      if (!invite || invite.to !== id || !friends.has(invite.from))
        throw Error("Invitation expired or friendship ended.");
      const room = this.rooms.get(invite.roomId);
      if (
        action === "acceptInvite" &&
        (!room ||
          (room.phase === "lobby"
            ? room.members.size >= room.capacity
            : room.spectatorOccupancy >= MAX_SPECTATORS))
      )
        throw Error("That lobby is full or no longer available.");
      this.invites.delete(msg.invite);
      if (action === "acceptInvite")
        return { join: { roomId: room.id, mode: room.mode } };
    } else if (!friendActions.includes(action))
      throw Error("Unknown social action");
    return {
      relationships: rows.map((r) => {
        const a = r.status === "accepted" ? this.availability(r.userId) : {};
        return { ...a, ...r, statusLabel: a.status };
      }),
      invitations: [...this.invites.values()]
        .filter((i) => i.to === id && friends.has(i.from))
        .map(({ from, to, ...i }) => i),
      canInvite: !![...this.clients.values()].find(
        (c) => c.user.id === id && c.room,
      ),
    };
  }
}
