import { FriendsClient, friendsDialog, installInvitations } from "./friends.js";
import { closeLobbyElementPicker } from "./lobby-element-picker.js";
import { cameraSpectating, updateRespawnCamera } from "./camera.js";
import { PresentationBuffer } from "./presentation-buffer.js";
import {
  defaultElement,
  saveDefaultElement,
  BASE_FORMS,
} from "./player-preferences.js";
import { renderLobbyBrowser } from "./lobby-browser.js";
import { renderLobbyTeams } from "./lobby-teams.js";
import { emptyProgress } from "./progression.js";
import { LobbyClient } from "./lobby-client.js";
import { unpackGame, resultFor } from "./multiplayer-protocol.js";
import { renderLobbyPanel } from "./lobby-ui.js";
import { escapeHTML } from "./progression-ui.js";
import { excludesOverallPerformance } from "./session-results.js";
import { ProgressionStore } from "./progression-storage.js";
import { completedSnapshot } from "./match-statistics.js";
import {
  mountProgression,
  renderMatchReport,
  mountPersonalStats,
} from "./progression-ui.js";
import { cosmeticCatalog } from "./rewards.js";
import { createMenuDissolve } from "./menu-transition.js";
import { isCancelControl } from "./menu-sfx.js";
import { musicScene } from "./music-catalog.js";
import { icon } from "./icons.js";
import { portraitMarkup, paintPortraits } from "./characters.js";
import { orientationPoint, enableOrientedScroll } from "./orientation.js";
import {
  MODES,
  PLAY_MODES,
  TEAM_MODES,
  MULTIPLAYER_MODES,
  SOLO_MODES,
  PRACTICE_LIST,
  CONTROL_SLIDES,
  SKILL_HELP,
} from "./mode-catalog.js";
import {
  ELEMENTS,
  COMBOS,
  recipe,
  nameOf,
  skillsFor,
  extraSkillsFor,
} from "./combat.js";
import { AccountService } from "./account.js";
import { Soundtrack } from "./sound.js";
const $ = (id) => document.getElementById(id);
// Catalog rewards are immutable. Match snapshots only carry equipped IDs.
const auraTones = new Map(
  cosmeticCatalog().filter(c => c.slot === "aura").map(c => [c.id,c.tone]),
);

export function createApp(api) {
  let settings = {
    sfx: 0.6,
    music: 0.25,
    orientation: "landscape",
    abilityLayout: "standard",
    charging: "hold",
  };
  try {
    const saved = JSON.parse(
      localStorage.getItem("elemental-settings") || "{}",
    );
    for (const key of ["sfx", "music"])
      if (Number.isFinite(saved[key]))
        settings[key] = Math.max(0, Math.min(1, saved[key]));
    if (["portrait", "landscape", "auto"].includes(saved.orientation))
      settings.orientation = saved.orientation;
    if (["standard", "cluster"].includes(saved.abilityLayout))
      settings.abilityLayout = saved.abilityLayout;
    if (["hold", "tap"].includes(saved.charging))
      settings.charging = saved.charging;
  } catch {}
  const sound = new Soundtrack(settings),
    account = new AccountService();
  let accountView = null;
  const progressionStores = new Map();
  const progressionStore = (id = account.user?.id || null) => {
    if (!progressionStores.has(id))
      progressionStores.set(id, new ProgressionStore(id));
    return progressionStores.get(id);
  };
  let accountSection = "records",
    accountInitialization = Promise.resolve();
  let lobby = null,
    lobbyUrl = "",
    lobbyRound = null,
    lobbySignature = "",
    resultControls = null,
    lobbyCountdown = null,
    lastSession = null;
  const friends = new FriendsClient(
    account,
    () => lobbyUrl,
    ({ mode, roomId }) => openLobby(mode, false, { action: "join", roomId }),
  );
  installInvitations(friends);
  const lobbyPanel = document.createElement("aside");
  lobbyPanel.id = "lobby-panel";
  lobbyPanel.hidden = true;
  document.getElementById("game-wrap").append(lobbyPanel);
  enableOrientedScroll(lobbyPanel);
  const lobbyControls = document.createElement("nav");
  lobbyControls.id = "lobby-controls";
  lobbyControls.setAttribute("aria-label", "Lobby controls");
  lobbyControls.hidden = true;
  $("battle-controls").append(lobbyControls);
  const lobbyTeams = document.createElement("nav");
  lobbyTeams.id = "lobby-team-picker";
  lobbyTeams.setAttribute("aria-label", "Choose a team");
  lobbyTeams.hidden = true;
  $("game-wrap").append(lobbyTeams);
  const lobbyStatus = document.createElement("p");
  lobbyStatus.id = "lobby-status";
  lobbyStatus.hidden = true;
  const lobbyClock = document.createElement("div");
  lobbyClock.id = "lobby-countdown";
  lobbyClock.hidden = true;
  lobbyClock.setAttribute("role", "status");
  $("game-wrap").append(lobbyStatus, lobbyClock);
  const lastResultsButton = document.createElement("button");
  lastResultsButton.id = "last-results-btn";
  lastResultsButton.textContent = "Last Results";
  lastResultsButton.hidden = true;
  document.querySelector(".arena-topline").prepend(lastResultsButton);
  const lastResultsPanel = document.createElement("section");
  lastResultsPanel.id = "last-results-panel";
  lastResultsPanel.className = "game-overlay results-report";
  lastResultsPanel.setAttribute("role", "dialog");
  lastResultsPanel.setAttribute("aria-label", "Last session results");
  lastResultsPanel.hidden = true;
  $("game-wrap").append(lastResultsPanel);
  enableOrientedScroll(lastResultsPanel);
  function closeLastResults() {
    lastResultsPanel.hidden = true;
    lastResultsPanel.replaceChildren();
    api.releaseInput();
  }
  lastResultsButton.onclick = () => {
    if (!lastSession || !api.game().lobby) return;
    api.releaseInput();
    lastResultsPanel.hidden = false;
    lastResultsPanel.innerHTML =
      '<button data-close-results>Back to lobby</button><h2>Last session results</h2><div class="last-session-report"></div>';
    lastResultsPanel.querySelector("[data-close-results]").onclick =
      closeLastResults;
    renderMatchReport(
      lastResultsPanel.querySelector(".last-session-report"),
      lastSession.report,
      lastSession.state,
      {
        username: lastSession.username,
        review: true,
        onNext: (kind) => sound.menuClick(kind),
        onStage: () => (lastResultsPanel.scrollTop = 0),
        onRecords: () => {
          closeLastResults();
          Promise.resolve(show("leaderboard")).then(renderSelfStats);
        },
        onChangeMode: () => show(category),
      },
    );
  };
  function leaveLobby() {
    lobby?.close();
    lobby = null;
    lastSession = null;
    lastResultsButton.hidden = true;
    closeLastResults();
    lobbyRound = null;
    lobbyCountdown = null;
    lobbySignature = "";
    lobbyPanel.hidden =
      lobbyControls.hidden =
      lobbyTeams.hidden =
      lobbyStatus.hidden =
      lobbyClock.hidden =
        true;
    delete lobbyPanel.dataset.tab;
    delete document.body.dataset.lobby;
    $("overlay-play").disabled = false;
    document.body.dataset.spectating = "false";
    api.releaseInput();
  }
  function roomProfile() {
    return {
      element: defaultElement(account.user),
      cosmetics: { ...progressionStore().state.equipped },
    };
  }
  function enterMode(id) {
    const quick = id === "random";
    if (quick)
      id =
        MULTIPLAYER_MODES[Math.floor(Math.random() * MULTIPLAYER_MODES.length)];
    return MULTIPLAYER_MODES.includes(id)
      ? openLobby(id, false, { action: quick ? "quick" : "browse" })
      : chooseMode(id);
  }
  async function openLobby(id, offline = false, options = {}) {
    leaveLobby();
    dissolve.cancel();
    api.chooseMode(id);
    category = "team-battles";
    api.selectElement(defaultElement(account.user));
    // Stay on a menu until the first authoritative lobby snapshot is ready.
    // Quick Match must never expose the selected battle map as its lobby.
    setScreen("lobbies");
    enableOrientedScroll($("shell-content"));
    const browsing = options.action === "browse";
    let directory = {
      mode: id,
      loading: true,
      view: options.view || "choose",
      signedIn: !!account.user,
      message: browsing ? "" : "Joining a lobby…",
    };
    let directorySignature = "";
    const paintDirectory = () => {
      if (lobby !== client || screen !== "lobbies") return;
      const signature = JSON.stringify(directory);
      if (signature === directorySignature) return;
      directorySignature = signature;
      renderLobbyBrowser($("shell-content"), directory, {
        onCreate: () => {
          if (
            client.closed ||
            (!client.local && client.socket?.readyState !== 1)
          )
            return openLobby(id, false, { action: "create" });
          client.joinRoom();
        },
        onChooseJoin: () => {
          directory.view = "join";
          paintDirectory();
          client.refresh();
        },
        onChooseBack: () => {
          directory.view = "choose";
          paintDirectory();
        },
        onJoin: (roomId) => client.joinRoom(roomId),
        onRefresh: () => {
          if (client.closed || client.socket?.readyState !== 1)
            return openLobby(id, false, { action: "browse", view: "join" });
          directory.message = "";
          directorySignature = "";
          client.refresh();
        },
        onAccount: () =>
          Promise.resolve(show("account")).then(() => renderAuth()),
      });
    };
    sound.prepareBattle(id);
    const profile = roomProfile();
    const client = new LobbyClient({
      url: lobbyUrl,
      account,
      onState: (state) => receiveLobby(state, client, profile),
      onDirectory: (state) => {
        directory = {
          ...state,
          view: directory.view,
          signedIn: !!account.user,
          message:
            directory.message === "Joining a lobby…" ? "" : directory.message,
        };
        paintDirectory();
      },
      onKicked: (message) =>
        openLobby(id, false, { action: "browse", message }),
      onError: (message) => {
        if (lobby !== client) return;
        api.releaseInput();
        if (screen === "lobbies") {
          directory = { ...directory, loading: false, message };
          paintDirectory();
          return;
        }
        const sizeError = lobbyPanel.querySelector("[data-size-error]");
        if (client.sizeDraft && sizeError) {
          sizeError.textContent = message;
          return;
        }
        lobbyPanel.hidden = false;
        lobbyPanel.innerHTML = `<h2>Lobby notice</h2><p>${escapeHTML(message)}</p><button data-retry>Open lobbies</button><button data-exit>Back</button>`;
        lobbyPanel.querySelector("[data-retry]").onclick = () =>
          openLobby(id, false, { action: "browse" });
        lobbyPanel.querySelector("[data-exit]").onclick = () =>
          show("team-battles");
      },
    });
    lobby = client;
    directory.message = options.message || directory.message;
    paintDirectory();
    try {
      await accountInitialization;
      if (lobby !== client) return;
      Object.assign(profile, roomProfile());
      await client.connect(id, profile, offline, options);
    } catch (e) {
      client.onError(e.message);
    }
  }
  function receiveLobby(state, client, profile) {
    if (lobby !== client) return;
    client.mode = state.mode;
    const member =
      state.members.find((m) => m.id === client.userId) ||
      state.spectators?.find((m) => m.id === client.userId);
    if (!member) return;
    const context = `${state.roomId}:${state.roundId}:${state.phase}:${!!member.resultsDone}:${!!member.spectator}`;
    const fresh = client.presentationContext !== context;
    client.presentationContext = context;
    const old = api.game();
    const localFocus =
      old.networked && !old.player.alive ? old.spectatorFocus : null;
    const earlyLobby =
      state.phase === "results" && member.resultsDone && state.waitingGame;
    const g = unpackGame(earlyLobby || state.game, old.networked ? old : null);
    g.matchClock = () => client.endingNow();
    const waiting =
      !!earlyLobby || ["lobby", "countdown"].includes(state.phase);
    g.spectating = !!member.spectator;
    g.player = member.spectator
      ? {
          ...g.fighters[0],
          id: "spectator-view",
          alive: false,
          ghost: false,
          hp: 0,
          displayName: "Spectating",
          respawnAt: Infinity,
        }
      : waiting
        ? g.fighters[member.seat]
        : g.fighters.find((a) => a.id === member.actorId);
    if (!g.player) return;
    g.spectatorFocus = !g.player.alive ? localFocus : null;
    g.networked = true;
    g.lobby = waiting;
    if (member.spectator) client.prediction.clear();
    client.prediction.reconcile(
      g,
      member.movementAck,
      `${state.roomId}:${state.roundId}:${state.phase}:${member.seat}:${!!earlyLobby}`,
    );
    g.localPrediction = member.spectator ? null : client.prediction;

    g.networkCommand = (message) => client.send(message);
    g.update = (dt, input) => {
      updateRespawnCamera(g, Math.min(dt, 0.04), input);
      if (cameraSpectating(g)) {
        if (!client.cameraOnly && !member.spectator)
          client.send({ kind: "neutral" });
        client.cameraOnly = true;
        return;
      }
      client.cameraOnly = false;
      client.move(
        lastResultsPanel.hidden ? input.x : 0,
        lastResultsPanel.hidden ? input.y : 0,
        dt,
      );
    };
    g.advanceCelebration = () => {};
    // Local controls express actions; only the room server changes gameplay state.
    g.strike = () => {
      if (member.spectator || performance.now() - (client.lastStrike || 0) < 80)
        return;
      client.lastStrike = performance.now();
      client.send({ kind: "strike" });
    };
    for (const [method, kind] of Object.entries({
      startCharge: "startCharge",
      releaseCharge: "releaseCharge",
      utility: "utility",
      switchForm: "switchForm",
      teleport: "teleport",
      placeChasm: "chasm",
    }))
      g[method] = (_actor, ...args) =>
        !member.spectator && client.send({ kind, args });
    g.chooseReward = (id) =>
      !member.spectator && client.send({ kind: "reward", args: [id] });
    if (g.sessionActors) {
      for (const row of g.sessionActors.values())
        row.isPlayer = row.id === g.player.id;
      g.matchStats = g.sessionActors.get(g.player.id)?.stats || g.matchStats;
    }
    if (g.finished) g.result = resultFor(g, g.player);
    for (const a of g.fighters)
      a.cosmeticAura = auraTones.get(a.cosmetics?.aura) || null;
    if (g.portals.placingOwners)
      g.portals.placing = g.portals.placingOwners.has(g.player.id)
        ? g.player.id
        : null;
    if (fresh) client.buffer = new PresentationBuffer();
    g.presentationBuffer = client.buffer;
    client.buffer.push(g, state.serverNow, performance.now(), client.diagnostics);
    if (screen !== "battle") setScreen("battle");
    api.receiveGame(g, fresh);
    lastResultsButton.hidden =
      !(state.phase === "lobby" || earlyLobby) || !lastSession;
    if ((!waiting || state.phase === "countdown") && !lastResultsPanel.hidden)
      closeLastResults();
    document.body.dataset.lobby = String(waiting);
    document.body.dataset.spectating = String(!!member.spectator);
    lobbyControls.hidden = lobbyStatus.hidden = !waiting;
    if (!waiting) {
      lobbyPanel.hidden = true;
      closeLobbyElementPicker(lobbyPanel);
    }
    renderLobbyTeams(lobbyTeams, state, client.userId, (team) => {
      api.releaseInput();
      client.send({ kind: "team", team });
    });
    if (
      !member.spectator &&
      state.phase === "battle" &&
      lobbyRound !== state.roundId
    ) {
      lobbyRound = state.roundId;
      start();
      matchTicket.id = member.matchId;
    }
    if (state.phase === "countdown" && lobbyCountdown !== state.deadline) {
      lobbyCountdown = state.deadline;
      sound.setScene(
        musicScene("battle", { mode: state.mode, mapId: state.nextMapId }),
        false,
        true,
      );
    }
    if (member.spectator) {
      matchTicket = null;
      lobbyPanel.hidden = lobbyControls.hidden = true;
      lobbyStatus.hidden = false;
      lobbyStatus.textContent = `${MODES[state.mode].name} · Spectating · Queue ${member.queuePosition} · You’ll join when a seat opens in the waiting lobby.`;
    }
    if (waiting && !member.spectator) {
      const signature = JSON.stringify([
        state.phase,
        state.capacity,
        state.captain,
        state.members.map((m) => [
          m.id,
          m.seat,
          m.element,
          m.elementLocked,
          m.ready,
          m.cosmetics,
        ]),
      ]);
      if (signature !== lobbySignature) {
        lobbySignature = signature;
        renderLobbyPanel(lobbyPanel, client, progressionStore(), profile, {
          controls: lobbyControls,
          status: lobbyStatus,
          onOpen: api.releaseInput,
          onFriends: () => {
            api.releaseInput();
            friendsDialog(friends);
          },
          onPlayer: (m) => {
            api.releaseInput();
            friendsDialog(friends, m);
          },
          onStart: () => client.send({ kind: "start" }),
          onSize: (size, kick = []) =>
            client.send({ kind: "size", size, kick }),
          onProfile: (element) => {
            profile.element = element;
            client.send({ kind: "profile", ...profile });
          },
          onEquip: (slot, id) => {
            const store = progressionStore(),
              old = store.state.equipped[slot];
            if (old && old !== id) store.equip(old);
            if (id && old !== id) store.equip(id);
            profile.cosmetics = { ...store.state.equipped };
            client.send({ kind: "profile", ...profile });
            if (account.user) syncProgress(store);
          },
        });
      }
    }
    if (earlyLobby)
      lobbyStatus.textContent = `${MODES[state.mode].name} · Waiting for others to finish results. The captain starts the next match.`;
    // Background tabs may suspend animation frames while the room keeps running.
    // Persist a completed round before its next match replaces the ticket.
    if (g.finished) tick(g);
    if (waiting) matchTicket = null;
  }
  function showDefaultPicker() {
    const current = defaultElement(account.user);
    const panel = document.createElement("section");
    panel.className = "default-picker";
    panel.innerHTML = `<h2>Favorite Elemental</h2><p>Your starting choice in lobbies. Mode-specific forms still apply.</p><div>${BASE_FORMS.map((e) => `<button data-default="${e}" aria-pressed="${e === current}">${portraitMarkup(e)}${nameOf(e)}</button>`).join("")}</div><p role="status"></p><button data-close>Done</button>`;
    $("shell-content").replaceChildren(panel);
    paintPortraits(panel);
    panel.querySelector("[data-close]").onclick = renderAccount;
    panel.querySelectorAll("[data-default]").forEach(
      (button) =>
        (button.onclick = async () => {
          button.disabled = true;
          try {
            await saveDefaultElement(button.dataset.default, account);
            api.selectElement(button.dataset.default);
            panel
              .querySelectorAll("[data-default]")
              .forEach((b) =>
                b.setAttribute("aria-pressed", String(b === button)),
              );
            panel.querySelector("[role=status]").textContent =
              "Favorite Elemental saved.";
          } catch (e) {
            panel.querySelector("[role=status]").textContent = e.message;
          } finally {
            button.disabled = false;
          }
        }),
    );
  }

  function openProgress(section = "records") {
    accountSection = section;
    return show("account");
  }
  async function syncProgress(store = progressionStore()) {
    await store.sync(account.client);
    if (
      screen === "account" &&
      store === progressionStore() &&
      !account.recovery &&
      !$("manage-account-forms") &&
      !$("shell-content").querySelector(".default-picker")
    )
      accountView?.refresh();
    if (api.game().progressReport && matchTicket?.store === store)
      $("save-status").textContent = store.status;
  }
  let screen = "home",
    category = "play",
    slide = 0,
    slides = [],
    matchTicket = null,
    leaderPage = 0,
    metric = "kd_ratio",
    request = 0;
  const root = document.createElement("section");
  root.id = "app-shell";
  root.innerHTML = `<div class="menu-scenery" aria-hidden="true"><div class="concept-art"></div></div><header class="shell-header"><button id="shell-back" aria-label="Back to home">← Back</button><div><span class="shell-wordmark">◇ FUSION THROWDOWN</span><span id="shell-title">CHOOSE YOUR NEXT FORM</span></div><button id="shell-account">Guest</button></header><main id="shell-content"></main><div id="intro-screen" hidden><video id="logo-video" playsinline muted preload="auto" aria-label="Opening logo video"></video><button id="intro-play" hidden>Play intro</button><button id="intro-skip">Skip intro →</button></div>`;
  document.getElementById("orientation-root").prepend(root);
  const dialog = document.createElement("dialog");
  dialog.id = "slides-dialog";
  dialog.innerHTML = `<header><span id="slides-label">HOW TO PLAY</span><button id="slides-close" aria-label="Close how to play">×</button></header><article id="slide-card" tabindex="0"><img id="slide-screenshot" alt=""><div id="slide-art" aria-hidden="true"></div><h2 id="slide-title"></h2><p id="slide-body"></p></article><footer><button id="slide-prev" aria-label="Previous slide">← Previous</button><span id="slide-count"></span><button id="slide-next" aria-label="Next slide">Next →</button></footer>`;
  document.getElementById("orientation-root").append(dialog);
  const reward = document.createElement("div");
  reward.id = "wave-reward";
  reward.hidden = true;
  reward.className = "wave-reward";
  reward.innerHTML =
    '<span class="eyebrow">WAVE CLEARED</span><h2>Choose your next advantage.</h2><p id="wave-reward-caption"></p><p id="wave-reward-timer" role="status" aria-live="polite"></p><div id="reward-options"></div>';
  $("game-wrap").append(reward);
  const save = document.createElement("p");
  save.id = "save-status";
  save.setAttribute("role", "status");
  $("game-overlay").append(save);
  const setupHeader = document.createElement("div");
  setupHeader.className = "setup-app-heading";
  setupHeader.innerHTML =
    '<h2 id="setup-mode-title">Duel</h2><div><button id="setup-how">How to play</button><button id="setup-element-guide">Element guide</button></div>';
  document.querySelector(".setup-panel").prepend(setupHeader);
  const resume = document.createElement("button");
  resume.id = "resume-btn";
  resume.textContent = "Resume match";
  resume.hidden = true;
  document.querySelector(".setup-panel").append(resume);
  const change = document.createElement("button");
  change.id = "change-mode-btn";
  change.textContent = "Change Mode";
  document.querySelector(".setup-panel").append(change);
  change.onclick = () => show(category);
  const setupActions = document.createElement("div");
  setupActions.className = "setup-actions";
  setupActions.append(change, $("begin-btn"), resume);
  document.querySelector(".setup-panel").append(setupActions);
  // One information scroller; the footer occupies its own reserved grid row.
  const setupPanel = document.querySelector(".setup-panel");
  const setupContent = document.createElement("div");
  setupContent.className = "setup-content";
  const setupFooter = document.createElement("div");
  setupFooter.className = "setup-footer";
  setupFooter.append($("mode-description"), setupActions);
  setupContent.append(...setupPanel.childNodes);
  setupPanel.append(setupContent, setupFooter);
  function setScreen(next) {
    if (next !== "battle") closeLobbyElementPicker(lobbyPanel);
    if (next !== "battle" && battleSettings.open) {
      resumeAfterSettings = false;
      battleSettings.close();
    }
    if (next === "battle") dissolve.cancel();
    screen = next;
    document.body.dataset.screen = next;
    sound.setScene(
      musicScene(next, api.game()),
      next === "loading" || (next === "battle" && api.paused()),
    );
    $("shell-content").hidden = ["setup", "battle"].includes(next);
    $("shell-back").hidden = next === "home";
    $("shell-title").textContent =
      {
        home: "CHOOSE YOUR NEXT FORM",
        play: "PLAY",
        "team-battles": "MULTIPLAYER",
        "solo-battles": "SOLO",
        lobbies: "MULTIPLAYER LOBBIES",
        elements: "ELEMENTS & FUSIONS",
        practice: "PRACTICE",
        tutorial: "TUTORIAL",
        settings: "SETTINGS",
        account: "MY ACCOUNT",
        leaderboard: "LEADERBOARD",
        setup: "BATTLE SETUP",
      }[next] || "THE ARENA";
  }
  const dissolve = createMenuDissolve();
  function show(next) {
    if (lobby && next !== "battle") leaveLobby();
    return dissolve(
      () => renderScreen(next),
      !["loading", "battle"].includes(screen) &&
        next !== "battle" &&
        next !== screen,
    );
  }
  function renderScreen(next) {
    request++;
    if (next !== "battle" && api.started()) {
      api.pause();
      api.exitImmersive();
    }
    setScreen(next);
    const c = $("shell-content");
    if (next === "home")
      c.innerHTML = `<section class="home-hero"><h1 class="fusion-logo"><svg viewBox="0 0 470 232" aria-hidden="true"><defs><clipPath id="menu-logo-frame"><rect width="470" height="232" /></clipPath></defs><image href="menu/fusion-throwdown-hd.webp" width="1280" height="720" clip-path="url(#menu-logo-frame)" /></svg><span>Fusion Throwdown</span></h1><p>Choose your arena. Find your next form.</p></section><section class="home-showcase" aria-label="Elemental champions and their fusion possibilities"><div class="showcase-caption"><span class="eyebrow">SIX ORIGINS. ENDLESS POSSIBILITIES.</span><div class="home-elements" aria-label="Light, Dark, Water, Air, Earth and Fire">${Object.keys(
        ELEMENTS,
      )
        .map(
          (e) =>
            `<span style="color:${ELEMENTS[e].color}" title="${nameOf(e)}">${icon(e)}</span>`,
        )
        .join(
          "",
        )}</div></div></section><nav class="home-menu" aria-label="Main menu">${[
        ["play", "Play", "strike"],
        ["practice", "Practice", "practice"],
        ["leaderboard", "Leaderboard", "trophy"],
        ["account", "My Account", "account"],
        ["settings", "Settings", "settings"],
      ]
        .map(
          ([target, label, symbol]) =>
            `<button data-screen="${target}"><span class="menu-icon">${icon(symbol)}</span><span class="menu-copy"><strong>${label}</strong></span><span class="menu-chevron" aria-hidden="true">›</span></button>`,
        )
        .join("")}</nav><p class="shell-note">MCV</p>`;
    else if (next === "play") {
      category = "play";
      c.innerHTML = `<div class="screen-intro"><h1>Choose your battles.</h1><p>Find your team. Face the arena alone. Or let Quick Match decide.</p></div><nav class="battle-categories"><button data-screen="team-battles"><strong>Multiplayer</strong><span>Join a lobby and face the arena together →</span></button><button data-screen="solo-battles"><strong>Solo</strong><span>Dungeon and Solo Waves →</span></button><button id="quick-match"><strong>Quick Match</strong><span>Join an open multiplayer lobby →</span></button></nav>`;
      $("quick-match").onclick = () => enterMode("random");
    } else if (["team-battles", "solo-battles", "practice"].includes(next)) {
      category = next;
      renderModes();
    } else if (next === "tutorial")
      c.innerHTML = `<div class="screen-intro"><h1>Learn the arena.</h1><p>Swipe through a lesson, then try it in Practice. No stats are saved.</p></div><div class="tutorial-menu"><button id="tutorial-controls">Controls <span>Movement, attacks, skills and touch gestures →</span></button><button id="tutorial-elements">Elements & fusions <span>Every form, its powers, and how to use them →</span></button><button id="tutorial-play">Try the controls <span>Start a practice duel against adaptive AI →</span></button></div>`;
    else if (next === "elements") renderElements();
    else if (next === "settings") renderSettings();
    else if (next === "account") renderAccount();
    else if (next === "leaderboard") renderLeaderboard();
    const menuSymbols = {
      "team-battles": "team",
      "solo-battles": "strike",
      play: "strike",
      practice: "practice",
      leaderboard: "trophy",
      account: "account",
      settings: "settings",
      tutorial: "book",
      elements: "fusion",
    };
    c.querySelectorAll(
      ".battle-categories button,.mode-card > button:first-child,.tutorial-menu > button",
    ).forEach((button) => {
      const symbol =
        menuSymbols[button.dataset.screen] ||
        (button.id === "quick-match"
          ? "random"
          : next === "tutorial"
            ? "book"
            : "strike");
      button.classList.add("illustrated-menu-button");
      button.insertAdjacentHTML(
        "afterbegin",
        `<i class="menu-icon">${icon(symbol)}</i>`,
      );
    });
    const intro = c.querySelector(".screen-intro");
    if (intro)
      intro.insertAdjacentHTML(
        "afterbegin",
        `<div class="intro-emblem" aria-hidden="true">${icon(menuSymbols[next] || "fusion")}</div>`,
      );
    c.querySelectorAll("[data-screen]").forEach(
      (b) =>
        (b.onclick = () => {
          show(b.dataset.screen);
        }),
    );
    if (next === "tutorial") {
      $("tutorial-controls").onclick = () =>
        openSlides(CONTROL_SLIDES, "CONTROLS");
      $("tutorial-elements").onclick = () => show("elements");
      $("tutorial-play").onclick = () => chooseMode("duel");
    }
  }
  function renderModes() {
    const practice = category === "practice";
    const list = practice
      ? ["tutorial", ...PRACTICE_LIST]
      : category === "team-battles"
        ? MULTIPLAYER_MODES
        : SOLO_MODES;
    $("shell-content").innerHTML =
      `<div class="screen-intro"><h1>${practice ? "Make every move count." : category === "team-battles" ? "Multiplayer" : "Solo"}</h1><p>${practice ? "Tutorials and adaptive AI practice. No stats are saved." : "Choose a mode. Scroll to explore every battle."}</p></div><div class="mode-menu mode-scroll" tabindex="0" aria-label="${practice ? "Practice modes" : category === "team-battles" ? "Team battle modes" : "Solo battle modes"}">${list.map((id) => `<article class="mode-card"><button data-launch="${id}"><strong>${MODES[id]?.name || "Tutorial"}</strong></button><button data-help="${id}" aria-label="How to play ${MODES[id]?.name || id}">How to play</button></article>`).join("")}</div>`;
    enableOrientedScroll(document.querySelector(".mode-scroll"));
    $("shell-content")
      .querySelectorAll("[data-launch]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            b.dataset.launch === "tutorial"
              ? show("tutorial")
              : enterMode(b.dataset.launch)),
      );
    $("shell-content")
      .querySelectorAll("[data-help]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            b.dataset.help === "tutorial"
              ? openSlides(CONTROL_SLIDES, "CONTROLS")
              : modeGuide(b.dataset.help)),
      );
  }
  function renderElements() {
    const forms = [...Object.keys(ELEMENTS), ...Object.values(COMBOS)];
    $("shell-content").innerHTML =
      `<div class="screen-intro"><h1>Choose an elemental.</h1><p>Open its chapter to explore its abilities and fusion recipe.</p><button id="library-mastery">Elemental Mastery →</button></div><div class="element-library" tabindex="0" aria-label="Elemental chapters">${[
        1, 2, 3,
      ]
        .map(
          (tier) =>
            `<section><h2>${["", "Origins · Level I", "Fusions · Level II", "Fusions · Level III"][tier]}</h2><div class="chapter-grid">${forms
              .filter((id) => recipe(id).length === tier)
              .map(
                (id) =>
                  `<button data-chapter="${id}">${portraitMarkup(id)}<strong>${nameOf(id)}</strong></button>`,
              )
              .join("")}</div></section>`,
        )
        .join("")}</div>`;
    $("library-mastery").onclick = () => openProgress("mastery");
    enableOrientedScroll(document.querySelector(".element-library"));
    $("shell-content")
      .querySelectorAll("[data-chapter]")
      .forEach((b) => (b.onclick = () => elementSlides(b.dataset.chapter)));
    paintPortraits();
  }
  function chooseMode(id) {
    return dissolve(
      () => configureMode(id),
      !["loading", "battle", "setup"].includes(screen),
    );
  }
  function configureMode(id) {
    if (id === "random")
      id = PLAY_MODES[Math.floor(Math.random() * PLAY_MODES.length)];
    if (!MODES[id]) id = "duel";
    category = PRACTICE_LIST.includes(id)
      ? "practice"
      : MULTIPLAYER_MODES.includes(id)
        ? "team-battles"
        : "solo-battles";
    api.chooseMode(id);
    api.selectElement(defaultElement(account.user));
    setScreen("setup");
    sound.prepareBattle(id);
    $("setup-mode-title").textContent = MODES[id].name;
    enableOrientedScroll(document.querySelector(".setup-content"));
    $("setup-how").onclick = () => modeGuide(id);
    $("setup-element-guide").onclick = () => elementSlides(api.selected());
    $("resume-btn").hidden = true;
    history.replaceState(
      null,
      "",
      `${location.pathname}?mode=${encodeURIComponent(id)}`,
    );
  }
  function modeGuide(id) {
    openSlides(
      MODES[id].slides.map((s) => (s[3] ? s : [...s, `guides/${id}.png`])),
      MODES[id].name.toUpperCase(),
    );
  }
  function openSlides(items, label) {
    api.pause();
    slides = items.map((s) => (s[3] ? s : [...s, "guides/controls.png"]));
    slide = 0;
    $("slides-label").textContent = label;
    renderSlide();
    if (!dialog.open) dialog.showModal();
  }
  function renderSlide() {
    const [title, body, art, screenshot] = slides[slide];
    $("slide-screenshot").src = `${import.meta.env.BASE_URL}${screenshot}`;
    $("slide-screenshot").alt = `${title} — in-game example`;
    $("slide-title").textContent = title;
    $("slide-body").textContent = body;
    $("slide-art").textContent = art || "◇";
    $("slide-count").textContent = `${slide + 1} / ${slides.length}`;
    $("slide-prev").disabled = slide === 0;
    $("slide-next").disabled = slide === slides.length - 1;
  }
  function elementSlides(only) {
    if (!only) {
      show("elements");
      return;
    }
    const forms = only
      ? [only]
      : [...Object.keys(ELEMENTS), ...Object.values(COMBOS)];
    const items = [];
    for (const id of forms) {
      const p = api.profile(id),
        parts = recipe(id);
      items.push([
        nameOf(id),
        `${parts.length > 1 ? `Fusion: ${parts.map(nameOf).join(" + ")}. ` : ""}${p.desc} Passive: ${p.passive}.`,
        "ⅠⅡⅢ"[parts.length - 1],
        `guides/${id}.png`,
      ]);
      for (const name of [
        ...new Set(
          [...skillsFor(id), ...extraSkillsFor(id).map((s) => s.name)].filter(
            Boolean,
          ),
        ),
      ])
        items.push([
          `${nameOf(id)} · ${name}`,
          SKILL_HELP[name] ||
            "Use the matching skill button in battle. Inherited skills are also available in the top tabs.",
          "✦",
          `guides/${id}.png`,
        ]);
      if (["ice", "abyssal"].includes(id))
        items.push([
          `${nameOf(id)} · Drain`,
          SKILL_HELP.Drain,
          "✦",
          `guides/${id}.png`,
        ]);
      if (id === "phoenix")
        items.push([
          "Phoenix · Rebirth",
          "Passive: once per match, being felled instantly restores 50% health. Your fusion stays intact and no token drops on this first fall. Further deaths use the normal mode rules.",
          "✦",
          "guides/phoenix.png",
        ]);
      if (id === "sanctuary")
        items.push([
          "Sanctuary · Aurora",
          "While a living Sanctuary is in the arena, its entire team shines and gains immunity to venom, contact burn, Heatwave, Vog, Flash, Sabotage, Blindness, Gravity x2, Flood and Death demotion. Direct attacks, Lightning, Magma, Chasm and Stone Prison are not blocked.",
          "✦",
          "guides/sanctuary.png",
        ]);
      if (id === "multi-dimensional")
        items.push([
          "Multi-Dimensional · Teleport",
          "Tap an arena destination to teleport up to 180 units after a 0.2-second vulnerable preparation. No cooldown. Portal taps take priority.",
          "⌖",
          "guides/control-teleport.png",
        ]);
    }
    openSlides(items, `${nameOf(only).toUpperCase()} · ELEMENTAL GUIDE`);
  }
  $("slides-close").onclick = () => dialog.close();
  $("slide-prev").onclick = () => {
    if (slide > 0) {
      slide--;
      renderSlide();
    }
  };
  $("slide-next").onclick = () => {
    if (slide < slides.length - 1) {
      slide++;
      renderSlide();
    }
  };
  let swipe = null;
  dialog.addEventListener("pointerdown", (e) => {
    swipe = orientationPoint(dialog, e.clientX, e.clientY);
  });
  dialog.addEventListener("pointerup", (e) => {
    const point = orientationPoint(dialog, e.clientX, e.clientY);
    if (
      swipe &&
      Math.abs(point.x - swipe.x) > 45 &&
      Math.abs(point.y - swipe.y) < 80
    ) {
      const delta = point.x - swipe.x < 0 ? 1 : -1;
      slide = Math.max(0, Math.min(slides.length - 1, slide + delta));
      renderSlide();
    }
    swipe = null;
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") $("slide-next").click();
    if (e.key === "ArrowLeft") $("slide-prev").click();
  });
  const battleSettings = document.createElement("dialog");
  battleSettings.id = "battle-settings-dialog";
  battleSettings.setAttribute("aria-label", "Battle settings");
  battleSettings.innerHTML =
    '<button data-close aria-label="Close settings">×</button><div data-settings-content></div><button data-resume>Back to battle</button>';
  document.getElementById("orientation-root").append(battleSettings);
  let resumeAfterSettings = false;
  function closeSettings() {
    battleSettings.close();
  }
  battleSettings.querySelector("[data-close]").onclick = closeSettings;
  battleSettings.querySelector("[data-resume]").onclick = closeSettings;
  battleSettings.addEventListener("close", () => {
    api.releaseInput();
    if (resumeAfterSettings && screen === "battle") api.resume();
    resumeAfterSettings = false;
  });
  function openSettings() {
    if (battleSettings.open) return closeSettings();
    sound.menuClick();
    api.releaseInput();
    // Online play never paused; resuming it would also change lobby fullscreen layout.
    resumeAfterSettings = !api.game().networked && !api.paused();
    api.pause();
    renderSettings(battleSettings.querySelector("[data-settings-content]"));
    if (api.game().networked) {
      const notice = document.createElement("p");
      notice.textContent = "Online play continues while Settings is open.";
      battleSettings.querySelector("[data-settings-content]").prepend(notice);
    }
    battleSettings.showModal();
    enableOrientedScroll(battleSettings);
  }
  function renderSettings(container = $("shell-content")) {
    const prefix = container === $("shell-content") ? "" : "battle-";
    const control = (id) => container.querySelector(`#${prefix}${id}`);
    container.innerHTML = `<div class="screen-intro"><h1>Make it yours.</h1><p>Settings are saved on this device.</p></div><div class="settings-panel"><label for="sfx-volume">SFX volume <output id="sfx-value">${Math.round(settings.sfx * 100)}%</output></label><input id="sfx-volume" type="range" min="0" max="100" value="${settings.sfx * 100}"><label for="music-volume">Music volume <output id="music-value">${Math.round(settings.music * 100)}%</output></label><input id="music-volume" type="range" min="0" max="100" value="${settings.music * 100}"><label for="orientation-setting">Play orientation</label><select id="orientation-setting"><option value="auto">Auto-Rotation</option><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select><label for="charging-setting">Ability Charging</label><select id="charging-setting"><option value="hold">Hold &amp; Release</option><option value="tap">Tap to Charge</option></select><label for="ability-layout-setting">Ability Layout</label><select id="ability-layout-setting"><option value="standard">Standard</option><option value="cluster">Strike Cluster</option></select><p>Orientation applies everywhere. Rock shield is always held; instant skills remain a single tap.</p></div>`;
    if (prefix) {
      container
        .querySelectorAll("[id]")
        .forEach((node) => (node.id = prefix + node.id));
      container
        .querySelectorAll("label[for]")
        .forEach((node) => (node.htmlFor = prefix + node.htmlFor));
    }
    control("ability-layout-setting").value = settings.abilityLayout;
    control("ability-layout-setting").onchange = (e) => {
      settings.abilityLayout = e.target.value;
      document.body.dataset.abilityLayout = settings.abilityLayout;
      api.releaseInput();
      saveSettings();
    };
    control("orientation-setting").value = settings.orientation;
    control("charging-setting").value = settings.charging;
    control("charging-setting").onchange = (e) => {
      settings.charging = e.target.value;
      api.releaseInput();
      saveSettings();
    };
    for (const kind of ["sfx", "music"])
      control(`${kind}-volume`).oninput = (e) => {
        sound.volume(kind, Number(e.target.value) / 100);
        control(`${kind}-value`).textContent = `${e.target.value}%`;
        saveSettings();
      };
    control("orientation-setting").onchange = (e) => {
      settings.orientation = e.target.value;
      applyOrientation();
      saveSettings();
    };
  }
  function saveSettings() {
    try {
      localStorage.setItem("elemental-settings", JSON.stringify(settings));
    } catch {}
  }
  function applyOrientation() {
    document.body.dataset.abilityLayout = settings.abilityLayout;
    api.orientationChanged?.(settings.orientation);
  }
  function renderAccount() {
    request++;
    if (account.recovery) return renderAuth("password");
    if (!account.user) return renderAuth();
    enableOrientedScroll($("shell-content"));
    accountView = mountProgression($("shell-content"), progressionStore(), {
      section: accountSection,
      friends,
      user: account.user,
      onDefault: showDefaultPicker,
      onSignOut: async () => {
        await account.signOut();
        show("home");
      },
      onSwitchAccount: async () => {
        // Switching this browser must not sign the account out on other devices.
        await account.signOut({ scope: "local" });
        show("account");
        const status = $("account-message");
        if (status) status.textContent = "Sign in to another account.";
      },
      onTab: (tab) => {
        accountSection = tab;
      },
      onAuth: () => renderAuth(),
      onSync: () => syncProgress(),
      onEquip: () => {
        if (account.user) syncProgress();
      },
    });
  }
  function renderAuth(form = "signin") {
    request++;
    const c = $("shell-content");
    if (account.user && !account.recovery) {
      c.innerHTML =
        '<div class="screen-intro"><h1>Manage Account</h1><p id="account-name"></p></div><div id="manage-account-forms"><form id="change-email-form" class="account-form"><h2>Change email</h2><label>New email<input name="email" type="email" autocomplete="email" required maxlength="254"></label><button type="submit">Update email</button><p role="status"></p></form><form id="change-password-form" class="account-form"><h2>Change password</h2><label>New password<input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="128"></label><label>Confirm new password<input name="confirmation" type="password" autocomplete="new-password" required minlength="8" maxlength="128"></label><button type="submit">Update password</button><p role="status"></p></form></div><div id="account-stats" class="stats-grid"></div><p id="account-message" role="status"></p><button id="account-signout">Sign out</button><button id="account-delete" class="danger-button">Delete Account</button><div id="account-delete-confirm" hidden><h2>Are you Sure?</h2><p>This permanently deletes your account, account progress and public stats. Guest saves are kept.</p><button id="account-delete-cancel">Cancel</button><button id="account-delete-yes" class="danger-button">Yes, Delete Account</button></div>';
      $("account-name").textContent =
        account.user.user_metadata?.username || "Player";
      $("change-email-form").elements.email.value = account.user.email || "";
      for (const kind of ["email", "password"]) {
        const form = $(`change-${kind}-form`);
        form.onsubmit = async (event) => {
          event.preventDefault();
          const button = form.querySelector("button"),
            status = form.querySelector("[role=status]");
          button.disabled = true;
          status.textContent = "Saving…";
          try {
            if (kind === "email") {
              await account.newEmail(form.elements.email.value.trim());
              status.textContent =
                "Check your email for confirmation instructions. Your address changes after confirmation.";
            } else {
              if (
                form.elements.password.value !==
                form.elements.confirmation.value
              )
                throw new Error("Passwords do not match.");
              await account.newPassword(form.elements.password.value);
              status.textContent = "Password updated.";
            }
          } catch (error) {
            status.textContent = error.message;
          } finally {
            if (kind === "password") form.reset();
            button.disabled = false;
          }
        };
      }
      $("account-signout").onclick = async () => {
        try {
          await account.signOut();
          show("account");
        } catch (e) {
          $("account-message").textContent = e.message;
        }
      };
      $("account-delete").onclick = () => {
        $("account-delete-confirm").hidden = false;
        $("account-delete-cancel").focus();
      };
      $("account-delete-cancel").onclick = () => {
        $("account-delete-confirm").hidden = true;
        $("account-delete").focus();
      };
      $("account-delete-yes").onclick = async () => {
        $("account-delete-yes").disabled = true;
        const id = account.user?.id;
        try {
          await account.deleteAccount();
          const deletedStore = progressionStores.get(id);
          if (deletedStore) deletedStore.discarded = true;
          progressionStores.delete(id);
          if (matchTicket?.userId === id) matchTicket = null;
          show("account");
        } catch (e) {
          $("account-message").textContent = e.message;
          $("account-delete-yes").disabled = false;
        }
      };
      loadStats();
      addProfileBack();
      return;
    }
    if (account.recovery) form = "password";
    c.innerHTML = `<div class="screen-intro"><h1>${{ signin: "Welcome back.", signup: "Join the colosseum.", reset: "Reset your password.", password: "Choose a new password." }[form]}</h1><p>${account.client ? "Sign in to save your stats, mastery and rewards." : "Accounts are not connected yet. Guest matches do not save stats."}</p></div><form id="account-form" class="account-form">${form === "password" ? "" : '<label>Email<input name="email" type="email" autocomplete="email" required maxlength="254"></label>'}${form === "signup" ? '<label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+"></label>' : ""}${form === "reset" ? "" : `<label>Password<input name="password" type="password" autocomplete="${form === "signin" ? "current-password" : "new-password"}" required minlength="8" maxlength="128"></label>`}<button type="submit" ${!account.client ? "disabled" : ""}>${{ signin: "Sign in", signup: "Create account", reset: "Send recovery email", password: "Update password" }[form]}</button><p id="account-message" role="status"></p></form><div class="account-links"><button id="account-to-signin">Sign in</button><button id="account-to-signup">Create account</button><button id="account-to-reset">Forgot password?</button></div>`;
    for (const key of ["signin", "signup", "reset"])
      $(`account-to-${key}`).onclick = () => renderAuth(key);
    addProfileBack();
    $("account-form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        values = new FormData(f),
        button = f.querySelector("[type=submit]");
      button.disabled = true;
      const status = $("account-message");
      try {
        if (form === "signin") {
          await account.signIn(values.get("email"), values.get("password"));
          renderAccount();
        } else if (form === "signup") {
          await account.signUp(
            values.get("email"),
            values.get("username"),
            values.get("password"),
          );
          status.textContent =
            "Check your email to confirm your account, then sign in.";
        } else if (form === "reset") {
          await account.reset(values.get("email"));
          status.textContent =
            "If that address has an account, a recovery email is on its way.";
        } else {
          await account.newPassword(values.get("password"));
          renderAccount();
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        const password = f.querySelector("[name=password]");
        if (password) password.value = "";
        values.delete("password");
        button.disabled = false;
      }
    };
  }
  function addProfileBack() {
    if (!account.user || account.recovery) return;
    const back = document.createElement("button");
    back.textContent = "← My Account";
    back.onclick = () => renderAccount();
    $("shell-content").prepend(back);
  }
  function statRows(data) {
    return [
      ["K/D ratio", data?.kd_ratio ?? 0],
      ["Kills", data?.kills ?? 0],
      ["Deaths", data?.deaths ?? 0],
      ["Games won", data?.wins ?? 0],
      ["Games lost", data?.losses ?? 0],
    ];
  }
  async function loadStats() {
    const revision = request;
    try {
      const data = await account.stats();
      if (screen !== "account" || revision !== request || !$("account-stats"))
        return;
      $("account-stats").replaceChildren(
        ...statRows(data).map(([label, value]) => {
          const card = document.createElement("div");
          const title = document.createElement("span"),
            n = document.createElement("strong");
          title.textContent = label;
          n.textContent = value;
          card.append(title, n);
          return card;
        }),
      );
      $("account-message").textContent =
        "Public leaderboard totals from signed-in Play matches. Guest matches do not save stats.";
    } catch (e) {
      if ($("account-message")) $("account-message").textContent = e.message;
    }
  }
  function renderSelfStats() {
    request++;
    $("shell-content").innerHTML =
      '<div class="screen-intro"><h1>Leaderboard</h1></div><nav class="leader-sections"><button id="public-stats-btn">Public Leaderboard</button><button aria-current="page" id="self-stats-btn">My Stats</button></nav><section id="self-stats-panel" class="progress-content"></section>';
    $("public-stats-btn").onclick = renderLeaderboard;
    $("self-stats-btn").onclick = renderSelfStats;
    mountPersonalStats($("self-stats-panel"), progressionStore().state);
    enableOrientedScroll($("self-stats-panel"));
  }
  async function renderLeaderboard() {
    const revision = ++request;
    $("shell-content").innerHTML =
      `<div class="screen-intro"><h1>Leaderboard</h1><p>Online results · legacy totals retained</p></div><nav class="leader-sections"><button aria-current="page">Public Leaderboard</button><button id="self-stats-btn">My Stats</button></nav><label class="leader-filter">Rank by <select id="leader-metric"><option value="kd_ratio">KD Ratio</option><option value="kills">Kills</option><option value="deaths">Deaths</option><option value="wins">Games won</option><option value="losses">Games lost</option><option value="touchdowns">Gridiron touchdowns</option><option value="fastest_lap">Fastest completed lap</option><option value="zombie_survival">Zombies survival</option></select></label><div id="leader-table"></div><p id="leader-message" role="status">${account.client ? "Loading…" : "Leaderboards are not connected yet. Guest and Practice matches do not save stats."}</p><div class="menu-pagination"><button id="leader-prev" ${leaderPage ? "" : "disabled"}>← Previous</button><span>Page ${leaderPage + 1}</span><button id="leader-next" disabled>Next →</button></div>`;
    $("self-stats-btn").onclick = renderSelfStats;
    $("leader-metric").value = metric;
    $("leader-metric").onchange = (e) => {
      metric = e.target.value;
      leaderPage = 0;
      renderLeaderboard();
    };
    $("leader-prev").onclick = () => {
      leaderPage--;
      renderLeaderboard();
    };
    $("leader-next").onclick = () => {
      leaderPage++;
      renderLeaderboard();
    };
    if (!account.client) return;
    try {
      const rows = await account.leaderboard(metric, leaderPage);
      if (screen !== "leaderboard" || revision !== request) return;
      const table = document.createElement("table");
      const header = table.insertRow();
      for (const title of [
        "Rank",
        "Player",
        $("leader-metric").selectedOptions[0].textContent,
      ]) {
        const th = document.createElement("th");
        th.textContent = title;
        header.append(th);
      }
      rows.forEach((row, i) => {
        const tr = table.insertRow();
        for (const v of [
          leaderPage * 5 + i + 1,
          row.username,
          ["fastest_lap", "zombie_survival"].includes(metric)
            ? `${Number(row[metric]).toFixed(2)}s`
            : row[metric],
        ])
          tr.insertCell().textContent = v;
      });
      $("leader-table").replaceChildren(table);
      $("leader-message").textContent = rows.length
        ? ""
        : "No completed matches yet.";
      $("leader-next").disabled = rows.length < 5;
    } catch (e) {
      if (screen === "leaderboard") $("leader-message").textContent = e.message;
    }
  }
  account.listeners.add(() => {
    queueMicrotask(() => {
      friends.connect().catch(() => {});
      if (account.user) syncProgress();
    });
    $("shell-account").textContent =
      account.user?.user_metadata?.username || "Guest";
    if (account.recovery) show("account");
    else if (
      screen === "account" &&
      !(account.user && $("manage-account-forms"))
    )
      renderAccount();
    else if (screen === "leaderboard" && $("self-stats-panel"))
      renderSelfStats();
  });
  window.addEventListener("online", () => {
    if (account.user) syncProgress();
  });
  $("shell-account").onclick = () => show("account");
  $("shell-back").onclick = () => {
    history.replaceState(null, "", location.pathname);
    show(
      screen === "setup"
        ? category
        : screen === "elements"
          ? "tutorial"
          : screen === "tutorial"
            ? "practice"
            : screen === "lobbies"
              ? "team-battles"
              : ["team-battles", "solo-battles"].includes(screen)
                ? "play"
                : "home",
    );
  };
  $("resume-btn").onclick = () => {
    setScreen("battle");
    api.resume();
  };
  document.addEventListener("pointerdown", () => sound.unlock(), {
    passive: true,
  });
  document.addEventListener("keydown", () => sound.unlock());
  document.addEventListener(
    "click",
    (event) => {
      const control = event.target.closest?.("button, a, input, select");
      if (!control || control.disabled || control.id === "pause-btn") return;
      // Results Next/Back own their click sound through onNext, exactly once.
      if (
        control.closest(".report-actions") &&
        control.matches("[data-next], [data-previous]")
      )
        return;
      if (isCancelControl(control)) {
        sound.menuClick("cancel");
        return;
      }
      if (
        screen === "loading" ||
        (screen === "battle" && lobby?.state?.phase !== "lobby") ||
        control.closest("#last-results-panel .report-actions") ||
        !control.closest(
          "#app-shell, #app, #slides-dialog, .lobby-element-dialog",
        )
      )
        return;
      sound.menuClick();
    },
    true,
  );
  function start() {
    if (!lobby) sound.setScene(musicScene("battle", api.game()), false, true);
    setScreen("battle");
    sound.unlock();
    matchTicket = account.startMatch(api.game().mode, category === "practice");
    const roomMember = lobby?.state?.members.find((m) => m.id === lobby.userId);
    if (roomMember?.guest) matchTicket.userId = null;
    matchTicket.store = progressionStore(matchTicket.userId);
    matchTicket.displayName =
      roomMember?.name ||
      account.user?.user_metadata?.username ||
      (matchTicket.userId ? "Player" : "Guest");
    api.game().player.displayName = matchTicket.displayName;
    api.game().player.cosmetics = { ...matchTicket.store.state.equipped };
    const auraId = matchTicket.store.state.equipped.aura;
    api.game().cosmeticAura = auraTones.get(auraId) || null;
    $("game-overlay").classList.remove("results-report");
    $("game-overlay").dataset.reportStage = "";
    $("overlay-play").hidden = false;
    $("match-report")?.remove();
    $("results-done-btn")?.remove();
    $("save-status").textContent = "";
  }
  function battleExit() {
    if (lobby) {
      show("team-battles");
      return;
    }
    show("setup");
    $("resume-btn").hidden = api.game().finished || !api.started();
  }
  let lastReward = null;
  function completeProgress(g) {
    if (
      g.spectating ||
      !g.finished ||
      !matchTicket ||
      matchTicket.progressProcessed
    )
      return;
    matchTicket.progressProcessed = true;
    if (matchTicket.practice) return;
    const snapshot = completedSnapshot(g, matchTicket);
    const store = matchTicket.store;
    const signedIn =
      !!matchTicket.userId && matchTicket.userId === account.user?.id;
    const report = signedIn && store.complete(snapshot);
    g.progressReport = report || {
      match: snapshot,
      rewardReason: signedIn
        ? store.status
        : "Sign in to save stats and earn mastery XP.",
    };
    g.progressState = signedIn ? store.state : emptyProgress();
    if (lobby)
      lastSession = structuredClone({
        report: g.progressReport,
        state: g.progressState,
        username: matchTicket.displayName,
      });
    $("save-status").textContent = signedIn
      ? store.status
      : "Guest match · stats are not saved.";
    if (signedIn) syncProgress(store);
  }
  function showResults(g) {
    if (g.spectating) return;
    if (matchTicket?.practice) {
      $("game-overlay").hidden = true;
      $("match-report")?.remove();
      api.exitImmersive();
      show("setup");
      return;
    }
    completeProgress(g);
    if (!g.progressReport?.match) return;
    $("game-overlay").classList.add("results-report");
    let report = $("match-report");
    if (!report) {
      report = document.createElement("div");
      report.id = "match-report";
      $("overlay-play").before(report);
      enableOrientedScroll($("game-overlay"));
    }
    if (report.dataset.matchId === matchTicket.id) return;
    report.dataset.matchId = matchTicket.id;
    resultControls = renderMatchReport(
      report,
      g.progressReport,
      g.progressState,
      {
        username: matchTicket.displayName,
        onNext: (kind) => sound.menuClick(kind),
        onStage: (stage) => {
          $("game-overlay").dataset.reportStage = String(stage);
          $("overlay-play").hidden = stage !== 2;
          $("game-overlay").scrollTop = 0;
        },
        onRecords: () => {
          api.exitImmersive();
          Promise.resolve(show("leaderboard")).then(renderSelfStats);
        },
        onChangeMode: () => {
          api.exitImmersive();
          show(category);
        },
      },
    );
    $("game-overlay").scrollTop = 0;
  }
  let returnRequest = null,
    returnError = "";
  function returnToLobby() {
    if (!lobby || lobby.state?.phase !== "results" || api.game().lobby)
      return false;
    if (!lobby.lobbyFeatures) return true;
    if (returnRequest && performance.now() - returnRequest.at < 3000)
      return true;
    sound.menuClick();
    completeProgress(api.game());
    returnError = "";
    if (lobby.send({ kind: "resultsDone" }))
      returnRequest = { round: lobby.state.roundId, at: performance.now() };
    else
      returnError =
        "Connection unavailable. Reconnect to this lobby to return.";
    return true;
  }
  function tick(g) {
    completeProgress(g);
    sound.combat(g, screen === "battle" && !api.paused());
    sound.matchEnding?.tick(g, screen === "battle");
    if (lobby) {
      api.positionLobbyTeams?.(lobbyTeams);
      const state = lobby.state,
        remaining = lobby.remaining();
      const hideClock = state?.phase !== "countdown";
      if (lobbyClock.hidden !== hideClock) lobbyClock.hidden = hideClock;
      if (!lobbyClock.hidden) {
        const count = String(Math.max(1, Math.ceil(remaining)));
        if (lobbyClock.dataset.count !== count) {
          lobbyClock.dataset.count = count;
          lobbyClock.innerHTML = `<span>Starting together</span><strong>${count}</strong>`;
        }
      }
      if (state?.phase === "results" && !g.lobby && !g.spectating) {
        let timer = $("results-sync");
        if (!timer) {
          timer = document.createElement("p");
          timer.id = "results-sync";
          $("game-overlay").append(timer);
        }
        if (
          returnRequest &&
          (returnRequest.round !== state.roundId ||
            performance.now() - returnRequest.at > 3000)
        ) {
          returnRequest = null;
          returnError =
            "Return not acknowledged. Tap Return to Lobby to retry.";
        }
        timer.textContent =
          returnError ||
          (returnRequest
            ? "Requesting return to lobby…"
            : "Review results or return early. You’ll return automatically when the timer ends.");
        $("overlay-play").textContent =
          `Return to Lobby · ${Math.ceil(remaining)}s`;
        $("overlay-play").disabled = !lobby.lobbyFeatures;
      } else {
        $("results-sync")?.remove();
        returnRequest = null;
        returnError = "";
      }
    }
    sound.setScene(
      api.game().lobby && lobby?.state?.phase !== "countdown"
        ? "menu"
        : lobby?.state?.phase === "countdown"
          ? musicScene("battle", {
              mode: lobby.state.mode,
              mapId: lobby.state.nextMapId,
            })
          : musicScene(screen, g),
      screen === "loading" || (screen === "battle" && api.paused()),
    );
    if ((g.intermission || g.dungeon?.reward) && screen === "battle") {
      if (reward.hidden) reward.hidden = false;
      const rewardKey = g.dungeon?.reward?.boss || g.wave;
      if (lastReward !== rewardKey) {
        api.releaseInput();
        lastReward = rewardKey;
        reward.querySelector(".eyebrow").textContent = g.dungeon?.reward
          ? "MINI-BOSS DEFEATED"
          : "WAVE CLEARED";
        reward.querySelector("h2").textContent = g.dungeon?.reward
          ? "Choose your elemental token."
          : "Choose your next advantage.";
        $("wave-reward-caption").textContent = g.dungeon?.reward
          ? `${nameOf(g.dungeon.reward.boss)} defeated · Choose a token`
          : `Wave ${g.wave} complete${g.player.parts.length >= 3 ? " · Final boss next" : ""}`;
        $("reward-options").replaceChildren(
          ...g.rewardChoices().map((choice) => {
            const b = document.createElement("button");
            const title = document.createElement("strong"),
              detail = document.createElement("span");
            title.textContent = choice.title;
            detail.textContent = choice.description;
            b.append(title, detail);
            b.dataset.reward = choice.id;
            b.setAttribute("aria-pressed", "false");
            b.disabled = !!lobby && lobby.state.captain !== lobby.userId;
            b.onclick = () => g.chooseReward(choice.id);
            return b;
          }),
        );
      }
      if (lobby && lobby.state.captain !== lobby.userId)
        $("wave-reward-caption").textContent =
          "Waiting for the captain to choose the team’s advantage.";
      const selected = g
        .rewardChoices()
        .find((r) => r.id === g.rewardSelection);
      const message = g.dungeon?.reward
        ? "Choose your token, then collect it where the mini-boss fell."
        : `${Math.ceil(g.rewardRemaining)}s · ${selected ? `${selected.title} selected — you can change it` : "Choose an advantage; the first option is automatic if you wait"}`;
      if ($("wave-reward-timer").textContent !== message)
        $("wave-reward-timer").textContent = message;
      for (const b of $("reward-options").children)
        b.setAttribute(
          "aria-pressed",
          String(b.dataset.reward === g.rewardSelection),
        );
    } else {
      if (!reward.hidden) reward.hidden = true;
      if (!g.intermission && !g.dungeon?.reward) lastReward = null;
    }
    if (g.finished && matchTicket && !matchTicket.saved) {
      // Private progression is already finalized idempotently above. Public
      // ranks are submitted by the room server, never from browser state.
      $("save-status").textContent = matchTicket.practice
        ? "Practice · no stats saved."
        : !matchTicket.userId
          ? "Guest match · stats are not saved."
          : matchTicket.store.status +
            (lobby
              ? " Online rankings are processed by the match server."
              : " Public rankings require an online match.");
      matchTicket.saved = true;
    }
  }
  async function initialize() {
    applyOrientation();
    setScreen("loading");
    $("shell-content").innerHTML =
      '<div class="home-hero"><span class="shell-wordmark">◇ FUSION THROWDOWN</span><p>Opening the colosseum…</p></div>';
    let config = {};
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}app-config.json`,
        { cache: "no-store", signal: AbortSignal.timeout(4000) },
      );
      if (response.ok) config = await response.json();
    } catch {}
    lobbyUrl = config.multiplayerUrl || "";
    accountInitialization = account
      .initialize(config)
      .then(() => friends.connect())
      .catch((e) => console.warn("Account service unavailable:", e.message));
    const deepLink = new URLSearchParams(location.search).get("mode");
    if (deepLink && MODES[deepLink]) {
      chooseMode(deepLink);
      return;
    }
    if (account.recovery) return;
    if (config.introVideo && screen === "loading") {
      $("intro-screen").hidden = false;
      const video = $("logo-video");
      video.src = new URL(
        config.introVideo,
        new URL(import.meta.env.BASE_URL, location.href),
      ).href;
      const end = () => {
        video.pause();
        $("intro-screen").hidden = true;
        show("home");
      };
      video.onended = end;
      video.onerror = end;
      $("intro-skip").onclick = end;
      const play = () =>
        video
          .play()
          .then(() => {
            $("intro-play").hidden = true;
          })
          .catch(() => {
            $("intro-play").hidden = false;
          });
      $("intro-play").onclick = play;
      play();
    } else if (screen === "loading") show("home");
  }
  initialize();
  return {
    show,
    openSettings,
    get settingsOpen() {
      return battleSettings.open;
    },
    openProgress,
    showResults,
    progressionStore,
    returnToLobby,
    chooseMode,
    openLobby,
    get reviewingResults() {
      return !lastResultsPanel.hidden;
    },
    get lobbyActive() {
      return !!lobby;
    },
    get lobby() {
      return lobby;
    },
    modeGuide,
    elementSlides,
    openSlides,
    start,
    battleExit,
    tick,
    account,
    settings,
    sound,
    get screen() {
      return screen;
    },
    get slidesOpen() {
      return dialog.open;
    },
  };
}
