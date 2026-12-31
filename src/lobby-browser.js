import { roomStatusText } from "./lobby-status.js";
import { MODES } from "./mode-catalog.js";
import { escapeHTML as esc } from "./progression-ui.js";

function roomMarkup(mode, room) {
  const active = room.phase && room.phase !== "lobby";
  const full = room.humans >= room.capacity;
  const disabled = (active || full) && !room.canSpectate;
  const action =
    active || (full && room.canSpectate) ? "Spectate" : full ? "Full" : "Join";
  return `<article class="open-lobby">
    <div><strong>Captain: ${esc(room.captainName)}</strong>
      <p>${room.humans} / ${room.capacity} players${room.spectators ? ` · ${room.spectators} watching` : ""}</p>
      <p>${esc(MODES[mode].name)} · ${esc(roomStatusText(room) || "Waiting")}</p>
    </div>
    <button data-join="${esc(room.roomId)}" ${disabled ? "disabled" : ""}>${action}</button>
  </article>`;
}

export function renderLobbyBrowser(
  root,
  { mode, rooms = [], signedIn = false, loading = false, message = "" },
  { onCreate, onJoin, onRefresh, onAccount },
) {
  root.innerHTML = `<section class="lobby-browser">
    <h1>${esc(MODES[mode].name)} · Lobbies</h1>
    <nav class="lobby-entry-actions">
      <button data-create ${loading ? "disabled" : ""}>Create Lobby</button>
      <button data-refresh>Refresh</button>
      ${signedIn ? "" : "<button data-account>Sign in</button>"}
    </nav>
    <p class="lobby-browser-message" role="status">${esc(message || (loading ? "Connecting…" : ""))}</p>
    <div class="open-lobbies">${rooms.length ? rooms.map((room) => roomMarkup(mode, room)).join("") : loading || message ? "" : "<p>No open lobbies.</p>"}</div>
  </section>`;
  root.querySelector("[data-create]").onclick = onCreate;
  root.querySelector("[data-refresh]").onclick = onRefresh;
  root.querySelector("[data-account]")?.addEventListener("click", onAccount);
  root
    .querySelectorAll("[data-join]")
    .forEach((b) => (b.onclick = () => onJoin(b.dataset.join)));
}
