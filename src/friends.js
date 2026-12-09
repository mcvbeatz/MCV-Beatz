const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export class FriendsClient {
  constructor(account, getUrl, onJoin) {
    Object.assign(this, { account, getUrl, onJoin });
    this.listeners = new Set();
    this.pending = new Map();
    this.serial = 0;
    this.connection = 0;
    this.state = { relationships: [], invitations: [] };
    this.status = "Connecting Friends…";
    this.timer = setInterval(() => {
      if (this.ready) this.refresh();
      else if (account.user && !this.ws) this.connect();
    }, 15000);
  }
  emit() {
    for (const listener of this.listeners) listener();
  }
  async connect() {
    this.close();
    if (!this.account.user) {
      this.status = "Sign in to use Friends.";
      this.emit();
      return;
    }
    const generation = this.connection,
      identity = this.account.user.id,
      url = this.getUrl();
    if (!url) {
      this.status = "Friends requires the online server.";
      this.emit();
      return;
    }
    let data;
    try {
      ({ data } = await this.account.require().auth.getSession());
    } catch {
      if (generation === this.connection) {
        this.status = "Friends unavailable. Retrying shortly…";
        this.emit();
      }
      return;
    }
    if (
      generation !== this.connection ||
      this.account.user?.id !== identity ||
      !data.session?.access_token
    )
      return;
    const ws = (this.ws = new WebSocket(url));
    this.status = "Connecting Friends…";
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          kind: "social-auth",
          token: data.session.access_token,
        }),
      );
    ws.onmessage = ({ data }) => {
      if (this.ws !== ws) return;
      const m = JSON.parse(data);
      if (m.kind === "social-ready") {
        this.ready = true;
        this.status = "";
        this.refresh();
      }
      if (m.kind === "error") {
        this.status = m.message;
        this.emit();
      }
      if (m.kind === "social-result") {
        const p = this.pending.get(m.requestId);
        if (!p) return;
        clearTimeout(p.timer);
        this.pending.delete(m.requestId);
        m.error ? p.reject(Error(m.error)) : p.resolve(m.data);
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.close();
      this.status = "Friends offline. Reconnecting…";
      this.emit();
    };
    ws.onerror = () => {};
  }
  close() {
    this.connection++;
    const ws = this.ws;
    this.ws = null;
    this.ready = false;
    ws?.close();
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(Error("Connection changed. Please retry."));
    }
    this.pending.clear();
    this.state = { relationships: [], invitations: [] };
    this.emit();
  }
  async act(action, values = {}) {
    if (!this.ready) throw Error(this.status || "Friends is reconnecting.");
    const requestId = String(++this.serial);
    const data = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(Error("Request timed out. Please retry."));
      }, 10000);
      this.pending.set(requestId, { resolve, reject, timer });
      this.ws.send(
        JSON.stringify({ kind: "social", requestId, action, ...values }),
      );
    });
    if (data.join) {
      await this.onJoin(data.join);
      await this.refresh();
    } else {
      this.state = data;
      this.status = "";
      this.emit();
    }
    return data;
  }
  async refresh() {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      await this.act("list");
    } catch (e) {
      this.status = e.message;
      this.emit();
    } finally {
      this.refreshing = false;
    }
  }
}
export function mountFriends(root, client) {
  let view = "friends",
    message = "";
  async function action(fn) {
    try {
      const result = await fn();
      message = typeof result === "string" ? result : "Updated.";
    } catch (e) {
      message = e.message;
    }
    render();
  }
  function render() {
    const s = client.state;
    const template = document.createElement("template");
    template.innerHTML = `<h2>Friends</h2><p data-friends-status role="status">${esc(message || client.status)}</p><form data-find class="friends-search"><label>Exact username<input name="username" minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+" required autocomplete="off" autocapitalize="none" spellcheck="false"></label><button type="submit" class="friend-primary">Send friend request</button></form><nav class="progress-toolbar">${[
      ["friends", "Friends"],
      ["incoming", "Incoming Requests"],
      ["sent", "Sent Requests"],
    ]
      .map(
        ([v, l]) =>
          `<button data-view="${v}" aria-pressed="${view === v}">${l}</button>`,
      )
      .join(
        "",
      )}<button data-refresh>Refresh</button></nav><div class="friend-list">${
      s.relationships
        .filter((r) =>
          view === "friends"
            ? r.status === "accepted"
            : view === "incoming"
              ? r.incoming
              : r.incoming === false,
        )
        .map(
          (r) =>
            `<article class="progress-card"><h3>${esc(r.username)}</h3><p>${esc(r.status === "accepted" ? (r.online ? "Online" : "Offline") : r.status === "pending" ? (r.incoming ? "Incoming request" : "Request sent / pending") : r.status)}</p>${r.status === "accepted" ? `<p>${esc(r.statusLabel || r.availability || "")}</p><button data-join="${r.userId}" ${r.joinable ? "" : "disabled"} title="${esc(r.reason || "Join this friend")}">Join Game</button><button data-invite="${r.userId}" ${s.canInvite ? "" : "disabled"}>Invite to Lobby</button><button data-action="remove" data-id="${r.id}">Remove Friend</button>` : r.status === "pending" ? (r.incoming ? `<button data-action="accept" data-id="${r.id}">Accept</button><button data-action="decline" data-id="${r.id}">Decline</button>` : `<button data-action="cancel" data-id="${r.id}">Cancel request</button>`) : ""}</article>`,
        )
        .join("") || "<p>No players in this view yet.</p>"
    }</div>`;
    root.classList.add("friends-panel");
    if (root.querySelector("[data-find]")) {
      // Presence refreshes must not replace the focused input: replacing it can
      // dismiss/reopen the iPhone keyboard and reset the caret while typing.
      for (const selector of ["h2", "[data-friends-status]", "nav", ".friend-list"])
        root.querySelector(selector).replaceWith(template.content.querySelector(selector));
    } else root.replaceChildren(template.content);
    root.querySelector("[data-find]").onsubmit = (e) => {
      e.preventDefault();
      action(async () => {
        const name = e.target.elements.username.value;
        const data = await client.act("request", { username: name });
        const r = data.relationships.find(
          (r) => r.username.toLowerCase() === name.trim().toLowerCase(),
        );
        return r?.status === "accepted"
          ? "Already friends."
          : r?.incoming
            ? "Incoming request: open Incoming Requests to respond."
            : "Request sent / pending.";
      });
    };
    root.querySelectorAll("[data-view]").forEach(
      (b) =>
        (b.onclick = () => {
          view = b.dataset.view;
          message = "";
          render();
        }),
    );
    root.querySelector("[data-refresh]").onclick = () => client.refresh();
    root
      .querySelectorAll("[data-action]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            action(() =>
              client.act(b.dataset.action, { request: b.dataset.id }),
            )),
      );
    root
      .querySelectorAll("[data-invite]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            action(() => client.act("invite", { target: b.dataset.invite }))),
      );
    root.querySelectorAll("[data-join]").forEach(
      (b) =>
        (b.onclick = () =>
          action(() => {
            const r = s.relationships.find((r) => r.userId === b.dataset.join);
            return client.onJoin({ roomId: r.roomId, mode: r.mode });
          })),
    );
  }
  const update = () => {
    if (root.isConnected) render();
    else client.listeners.delete(update);
  };
  client.listeners.add(update);
  render();
  client.refresh();
  return () => client.listeners.delete(update);
}
export function friendsDialog(client, player = null) {
  const dialog = document.createElement("dialog");
  dialog.className = "friends-dialog";
  dialog.innerHTML =
    '<button data-close aria-label="Close Friends">×</button><section></section>';
  document.getElementById("orientation-root").append(dialog);
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  let cleanup = () => {};
  if (player) {
    const relationship = client.state.relationships.find(
      (r) => r.userId === player.id,
    );
    dialog.querySelector("section").innerHTML =
      `<h2>${esc(player.name)}</h2><button class="friend-primary" data-request ${!client.ready || ["accepted", "pending"].includes(relationship?.status) ? "disabled" : ""}>${relationship?.status === "accepted" ? "Already friends" : relationship?.status === "pending" ? "Request pending" : "Send Friend Request"}</button><button data-invite ${client.state.canInvite && relationship?.status === "accepted" ? "" : "disabled"}>Invite to Lobby</button><p role="status"></p>`;
    for (const [selector, action, args] of [
      ["request", "request", { username: player.name }],
      ["invite", "invite", { target: player.id }],
    ])
      dialog.querySelector(`[data-${selector}]`).onclick = async () => {
        try {
          await client.act(action, args);
          dialog.querySelector("[role=status]").textContent =
            "Request sent. Check Friends for its status.";
        } catch (e) {
          dialog.querySelector("[role=status]").textContent = e.message;
        }
      };
  } else cleanup = mountFriends(dialog.querySelector("section"), client);
  dialog.onclose = () => {
    cleanup();
    dialog.remove();
  };
  dialog.showModal();
}
export function installInvitations(client) {
  const root = document.createElement("aside");
  root.className = "friend-invitations";
  root.setAttribute("aria-live", "polite");
  document.getElementById("orientation-root").append(root);
  let error = "";
  client.listeners.add(() => {
    root.innerHTML =
      client.state.invitations
        .map(
          (i) =>
            `<article><strong>${esc(i.username)} invited you to a lobby</strong><button data-accept="${esc(i.id)}">Accept</button><button data-decline="${esc(i.id)}">Decline</button></article>`,
        )
        .join("") + (error ? `<p>${esc(error)}</p>` : "");
    for (const [selector, action] of [
      ["accept", "acceptInvite"],
      ["decline", "declineInvite"],
    ])
      root.querySelectorAll(`[data-${selector}]`).forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              error = "";
              await client.act(action, { invite: b.dataset[selector] });
            } catch (e) {
              error = e.message;
              client.emit();
            }
          }),
      );
  });
}
