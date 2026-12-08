import { completedSnapshot } from "../src/match-statistics.js";
import { resultFor } from "../src/multiplayer-protocol.js";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
export function authoritativeResults(room) {
  if (!room.game.finished) return [];
  return (room.verifiedRoster || []).flatMap((member) => {
    if (member.guest || member.interrupted) return [];
    const g = room.game,
      player = g.fighters.find((a) => a.id === member.actorId);
    const stats = g.sessionActors?.get(member.actorId)?.stats;
    if (!player || !stats) return [];
    const view = Object.assign(Object.create(g), {
      player,
      matchStats: stats,
      result: resultFor(g, player),
    });
    const match = completedSnapshot(view, {
      id: member.matchId,
      practice: false,
    });
    return match ? [{ userId: member.id, match }] : [];
  });
}
// Idempotent database receipts permit retries after ambiguous HTTP failures.
// Persist before sending. Render's ephemeral disk survives process restarts but
// not service replacement: configure a persistent path for durable deployments.
export class ResultOutbox {
  constructor(send, path = null) {
    this.send = send;
    this.path = path;
    this.pending = new Map();
    this.busy = false;
    if (path)
      try {
        for (const receipt of JSON.parse(readFileSync(path, "utf8")))
          this.pending.set(receipt.match.id, receipt);
      } catch {}
  }
  persist() {
    if (!this.path) return;
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(
      this.path + ".tmp",
      JSON.stringify([...this.pending.values()]),
      { mode: 0o600 },
    );
    renameSync(this.path + ".tmp", this.path);
  }
  add(receipts) {
    for (const r of receipts) this.pending.set(r.match.id, r);
    try {
      this.persist();
      this.storageError = false;
    } catch {
      this.storageError = true;
    }
  }
  async flush() {
    if (this.busy || !this.send) return;
    this.busy = true;
    try {
      for (const [id, r] of this.pending) {
        try {
          await this.send(r);
          this.pending.delete(id);
          this.persist();
        } catch {
          // A deleted account or a malformed historical receipt must not block
          // everybody else's ranking. Keep it for retry, but rotate it behind
          // the remaining receipts before backing off for this flush.
          if (this.pending.has(id)) {
            this.pending.delete(id);
            this.pending.set(id, r);
            try { this.persist(); } catch { this.storageError = true; }
          }
          break;
        } // no tokens, identities or private payloads in logs
      }
    } finally {
      this.busy = false;
    }
  }
}
