// Timers are simulation time, so pauses/celebrations do not invent deadlines.
export const SPECTATOR_CAPABILITY = "spectate-v1";
export const MAX_SPECTATORS = 16;
export function roomStatus(room) {
  const g = room.game;
  const remaining =
    room.phase === "battle" && Number.isFinite(g.timeLimit)
      ? Math.max(0, g.timeLimit - g.time)
      : null;
  return {
    phase: room.phase,
    remaining,
    status:
      room.phase === "battle"
        ? g.finished
          ? "Match complete"
          : remaining === 0
            ? "Sudden death"
            : remaining === null
              ? "In progress"
              : "Playing"
        : room.phase === "results"
          ? "Results"
          : room.phase === "countdown"
            ? "Starting"
            : "Waiting",
  };
}
export function roomStatusText(room) {
  if (room.remaining == null || room.remaining <= 0) return room.status;
  const seconds = Math.ceil(room.remaining);
  return `${room.status} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} remaining`;
}
