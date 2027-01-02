import { advanceSimulation } from "./simulation-clock.js";
import { applyPortraitCosmetics } from "./characters.js";
import { updatePrisonControls } from "./prison-controls.js";
import { canPracticeForm, lockedFormMarkup } from "./fusion-discovery.js";
import { endingActive, endingScene, celebrationDelta } from "./match-ending.js";
import { cameraSpectating } from "./camera.js";
import { installAbilityLayout } from "./ability-layout.js";
import { renderSetupProfile } from "./setup-profile.js";
import { installNetworkDebug } from "./network-debug-panel.js";
import { positionLobbyTeams } from "./lobby-teams.js";
import { drawNetwork } from "./network-presentation.js";
import {
  pullZombieGate,
  zombieGateAt,
  zombieGateHint,
} from "./zombie-gates.js";
import { zombieAbility, useZombieAbility } from "./zombies.js";
import {
  raceItemName,
  useRaceItem,
  passGridiron,
  passTargets,
} from "./event-modes.js";
import { dungeonObjective } from "./dungeon.js";
import {
  orientationPoint,
  setOrientation,
  enableOrientedScroll,
} from "./orientation.js";
import { createApp } from "./app-shell.js";
import { MODES } from "./mode-catalog.js";
import { icon } from "./icons.js";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "./style.css";
import "./environment/settings.css";
import "./app-shell.css";
import "./menu-theme.css";
import "./progression.css";
import "./interface-update.css";
import "./setup-screen.css";
import "./battle-layout.css";
import {
  Combat,
  ELEMENTS,
  COMBOS,
  EDGES,
  LEVEL_TWO,
  LEVEL_THREE,
  nameOf,
  recipe,
  activeForm,
  skillsFor,
  extraSkillsFor,
  hasPassive,
  canUseSkill,
  isIcicleForm,
  ICICLE_DPS,
  inWorld,
} from "./combat.js";
import { Renderer, fighterColor } from "./render.js";
import {
  CHARACTERS,
  charactersReady,
  paintPortraits,
  portraitMarkup,
} from "./characters.js";
const $ = (id) => document.getElementById(id);
let selected = "fire",
  mode = "duel",
  teamSize = 2,
  ffaSize = 4,
  started = false,
  paused = false,
  round = 0,
  sound = false,
  audio,
  frameTime = 0,
  shownResult = false,
  immersive = false;
let app;
let game = new Combat();
const renderer = new Renderer($("game"));
const keys = new Set();
const resetActionPointers = [];
const stick = { x: 0, y: 0, pointer: null };
let heldStrike = false,
  formSignature = "";
const descriptions = {
  ice: [
    "Frost & hunger",
    "Water + Dark. Hold Icicle Burst to fire continuously in your facing direction. Drain steals health while touching another fighter.",
    "Drain · burn immunity",
  ],
  abyssal: [
    "Depths & stone",
    "Ice + Earth or Mud + Dark. Hold Void Mantle for a breakable dark-water and stone shield that damages nearby fighters. Icicle Burst and Drain remain available.",
    "Drain · hard skin · venomous contact · quicksand immunity",
  ],
  phoenix: [
    "Flame & renewal",
    "Fire, Air and Light. Laser beam and Speed burst are available together. Rebirth restores half health once per match.",
    "Rebirth · flight · contact burn · Angel guard",
  ],
  terraformer: [
    "Rifts & confinement",
    "Tap the arena to open a Chasm after one second. Trap the nearest enemy in a 65-HP Stone Prison, or hold Rock shield.",
    "Flight · hard skin · gravity immunity",
  ],
  sanctuary: [
    "Restoration & protection",
    "Create one permanent Life spring per match. Aurora protects living teammates from harmful status effects while you are alive.",
    "Aurora · hard skin · Reflect · venomous contact",
  ],
  mud: [
    "Control & attrition",
    "Quicksand controls the floor. Venom on contact is automatic.",
    "Venomous contact · quicksand immunity",
  ],
  spirit: [
    "Guardians & gateways",
    "Revive the nearest fallen ally. Place two portals and protect allies even after you fall.",
    "Angel guard · flight · Light affinity",
  ],
  mirror: [
    "Defense & reflection",
    "Reflect is always active. Hold Rock shield or charge Healing directly from Mirror.",
    "Reflect · hard skin · Light affinity",
  ],
  sun: [
    "Radiance & pressure",
    "A fast beam cuts through the arena. Use Heatwave for pressure and Healing to restore an ally.",
    "Contact burn · burn immunity",
  ],
  blaze: [
    "Momentum & heat",
    "Dash through fighters with a trail of flames. No cooldown; burn only hurts while touching you.",
    "Flight · contact burn",
  ],
  cloud: [
    "Weather & control",
    "Send out a tornado or flood the arena.",
    "Flight · burn immunity",
  ],
  smoke: [
    "Obscurity & pressure",
    "Use Vog and Flamethrower for pressure, and Shadow step to dodge a strike.",
    "Contact burn · burn immunity",
  ],
  gravity: [
    "Force & control",
    "Swipe an enemy to move them, or tap Telekinesis to push the nearest rival away. Reach: 400. Hold Rock shield to defend.",
    "Hard skin",
  ],
  apparition: [
    "Evasion & echoes",
    "Summon a double that pursues enemies, or send out a sonic boom.",
    "Flight · gravity immunity",
  ],
  "multi-dimensional": [
    "Space without limits",
    "Tap to prepare a teleport up to 180 units away. A visible destination and vulnerable 0.2-second delay give rivals a chance to react. No cooldown.",
    "Tap-to-teleport · Reflect · hard skin",
  ],
  divine: [
    "Protection & radiance",
    "Invisible at rest; allies can still see your health bar. Tap any player’s portal to close it. Actions reveal a 30% silhouette; continuous movement briefly reveals 10% each second. Damage gives a brief 10% glimpse.",
    "Invisibility · Angel guard · Reflect · immunity",
  ],
  lightning: [
    "Instant strikes & contact control",
    "Strike instantly, heal an ally, or give the whole team Tailwind. Shock stops movement while fighters touch you.",
    "Contact shock · flight · burn immunity",
  ],
  invincible: [
    "Strength & endurance",
    "Melee strikes deal double damage. Movement is 15% slower. Abilities and contact burn keep their normal damage. Choose Earth, Fire or Light skills.",
    "2× melee strength · Reflect · hard skin · contact burn",
  ],
  demonic: [
    "Minions & heat",
    "Summon burning minions or place a Death sigil once per match to lower any entrant by one tier. Speed burst and Sonic boom remain available.",
    "Flight · contact burn",
  ],
};
function profile(e) {
  if (ELEMENTS[e]) return ELEMENTS[e];
  const [role, desc, passive] = descriptions[e] || [
    "Fusion",
    "A fusion of elemental abilities.",
    "Inherited passives",
  ];
  return {
    name: nameOf(e),
    color: fighterColor({ parts: recipe(e) }),
    role,
    desc,
    passive,
  };
}
function beep(frequency = 180) {
  app?.sound.tone(frequency);
}
function chip(e) {
  return `<span class="element-chip" style="--element:${profile(e).color}"><i>${icon(e)}</i>${nameOf(e)}</span>`;
}
function practiceAllowed(id) {
  return canPracticeForm(app?.progressionStore().state, mode, id);
}
function setProfile() {
  $("begin-btn").disabled = !practiceAllowed(selected);
  const guide = $("setup-element-guide");
  if (guide) guide.disabled = !practiceAllowed(selected);
  if (!practiceAllowed(selected)) {
    document.querySelector(".element-profile").innerHTML =
      "<h2>???</h2><p>Discover a fusion by creating it in a completed Play match.</p>";
    for (const id of ["matchup-desc", "strong-against", "weak-against"])
      $(id).textContent = "";
    return;
  }
  const e = profile(selected);
  renderSetupProfile(
    document.querySelector(".element-profile"),
    selected,
    e,
    mode,
  );
  applyPortraitCosmetics(
    document.querySelector(".element-profile"),
    app?.progressionStore().state.equipped,
  );
  paintPortraits();
  $("matchup-desc").textContent = e.desc;
  $("strong-against").innerHTML =
    EDGES.filter(([a]) => a === selected)
      .map(([, b]) => chip(b))
      .join("") || '<span class="subtle">Win with timing & positioning</span>';
  $("weak-against").innerHTML =
    EDGES.filter(([, b]) => b === selected)
      .map(([a]) => chip(a))
      .join("") || '<span class="subtle">Mind your timing</span>';
  document.querySelectorAll("[data-element]").forEach((b) => {
    b.classList.toggle("selected", b.dataset.element === selected);
    b.setAttribute("aria-pressed", b.dataset.element === selected);
  });
}
for (const [id, direction] of [
  ["element-prev", -1],
  ["element-next", 1],
]) {
  $(id).onclick = () => {
    const buttons = [...$("element-grid").querySelectorAll("[data-element]")];
    const index = buttons.findIndex((b) => b.dataset.element === selected);
    const button =
      buttons[(index + direction + buttons.length) % buttons.length];
    button?.click();
    if (button)
      $("element-grid").scrollLeft =
        button.offsetLeft -
        ($("element-grid").clientWidth - button.clientWidth) / 2;
  };
}
function renderSelection() {
  enableOrientedScroll($("element-grid"), "x");
  const pool =
    mode === "zombies"
      ? ["ice"]
      : mode === "turnpike"
        ? ["air"]
        : mode === "gridiron"
          ? ["earth"]
          : mode === "corruption"
            ? ["light"]
            : mode === "fused"
              ? LEVEL_TWO
              : mode === "fused3"
                ? LEVEL_THREE
                : Object.keys(ELEMENTS);
  if (!pool.includes(selected) || !practiceAllowed(selected))
    selected = pool.find(practiceAllowed) || pool[0];
  $("element-grid").innerHTML = pool
    .map((id) =>
      !practiceAllowed(id)
        ? lockedFormMarkup(CHARACTERS.indexOf(id))
        : `<button class="element-option ${id === selected ? "selected" : ""}" data-element="${id}" style="--element:${profile(id).color}" aria-pressed="${id === selected}"><span class="symbol">${CHARACTERS.includes(id) ? portraitMarkup(id) : icon(id)}</span>${nameOf(id)}</button>`,
    )
    .join("");
  document.querySelector(".setup-panel .subtle").textContent =
    mode === "zombies"
      ? "2–8 Ice survivors · collect up to 3 extra abilities"
      : mode === "turnpike"
        ? "8 Air racers · collect abilities on the circuit"
        : mode === "gridiron"
          ? "All Earth · a trailing team earns one Gravity evolution"
          : mode === "fused"
            ? `${LEVEL_TWO.length} level-II fusions`
            : mode === "fused3"
              ? `${LEVEL_THREE.length} level-III fusions`
              : mode === "corruption"
                ? "Everyone starts as Light"
                : mode === "boss"
                  ? "Choose your origin · boss selected randomly"
                  : "6 origins";
  $("element-grid").onclick = (e) => {
    const b = e.target.closest("[data-element]");
    if (!b || !practiceAllowed(b.dataset.element)) return;
    selected = b.dataset.element;
    setProfile();
    if (!started) {
      game = new Combat({
        element: selected,
        mode,
        size: teamSize,
        players: ffaSize,
      });
      formSignature = "";
      updateHUD();
    }
  };
  setProfile();
  const grid = $("element-grid"),
    card = grid.querySelector(".selected");
  if (card)
    grid.scrollLeft =
      card.offsetLeft - (grid.clientWidth - card.clientWidth) / 2;
}
function newGame() {
  if (app?.lobbyActive || !practiceAllowed(selected)) return;
  releaseInput();
  game = new Combat({
    element: selected,
    mode,
    size: teamSize,
    players: ffaSize,
    countdown: true,
  });
  started = true;
  paused = false;
  shownResult = false;
  round++;
  formSignature = "";
  $("game-overlay").hidden = true;
  $("pause-btn").textContent = "Settings";
  $("begin-btn").innerHTML = "Restart Battle <span>→</span>";
  $("game").focus({ preventScroll: true });
  app?.start();
  enterImmersive();
  updateHUD();
}
function releaseInput() {
  game.networkCommand?.({ kind: "neutral" });
  arenaPointer = null;
  keys.clear();
  resetActionPointers.forEach((reset) => reset());
  heldStrike = false;
  const capturedStick = stick.pointer;
  stick.x = stick.y = 0;
  stick.pointer = null;
  try {
    if (
      capturedStick !== null &&
      $("joystick").hasPointerCapture(capturedStick)
    )
      $("joystick").releasePointerCapture(capturedStick);
  } catch {}
  $("stick-thumb").style.transform = "translate(0,0)";
  game.player.charging = false;
  game.utility(game.player, false);
  document
    .querySelectorAll(".pressed")
    .forEach((b) => b.classList.remove("pressed"));
}
function pause(force) {
  if (game.networked) {
    releaseInput();
    return;
  }
  if (!started || game.finished) return;
  paused = typeof force === "boolean" ? force : !paused;
  releaseInput();
  $("pause-btn").textContent = "Settings";
  $("game-overlay").hidden = !paused;
  if (paused) {
    $("overlay-kicker").textContent = "TAKE A BREATH";
    $("overlay-title").textContent = "Battle paused.";
    $("overlay-text").textContent = "Your next opening can wait.";
    $("overlay-play").innerHTML = "Resume battle <span>→</span>";
  } else $("game").focus({ preventScroll: true });
}
function chargeAction(p, form, down) {
  if (app?.settings.charging === "tap" && !isIcicleForm(form)) {
    if (!down) return;
    if (p.charging && p.chargeForm === form) game.releaseCharge(p);
    else game.startCharge(p, form);
  } else if (down) game.startCharge(p, form);
  else if (p.chargeForm === form) game.releaseCharge(p);
}
function action(key, down = true) {
  if (
    !started ||
    paused ||
    game.finished ||
    game.intermission ||
    game.waveTravel ||
    game.countingDown ||
    app?.screen !== "battle" ||
    app?.slidesOpen ||
    app?.settingsOpen
  )
    return;
  const p = game.player;
  if (game.networked) {
    if (key === "j") heldStrike = down;
    game.networkCommand({
      kind: "key",
      args: [key, down, app?.settings.charging === "tap"],
    });
    return;
  }
  if (key === "e" && down && game.mode === "zombies") pullZombieGate(game, p);
  if (key === "j") {
    heldStrike = down;
    if (down) game.strike(p);
  }
  if (key === "k") {
    if (game.mode === "turnpike") {
      if (down) useRaceItem(game, p);
    } else chargeAction(p, activeForm(p), down);
  }
  if (key === "p" && down && game.mode === "gridiron") passGridiron(game, p);
  if (game.mode === "zombies" && ["l", "u", "i"].includes(key)) {
    const id = p.zombieSkills[["l", "u", "i"].indexOf(key)];
    if (id) useZombieAbility(game, p, id, down);
    return;
  }
  if (key === "l") game.utility(p, down);
  if (key === "u" || key === "i") {
    const skill = extraSkillsFor(activeForm(p))[key === "u" ? 0 : 1];
    if (!skill) return;
    if (skill.kind === "utility") game.utility(p, down, skill.form);
    else chargeAction(p, skill.form, down);
  }
  if (key === "tab" && down) {
    game.switchForm(p);
    formSignature = "";
  }
}
window.addEventListener("keydown", (e) => {
  if (
    $("info-dialog").open ||
    document.querySelector(".lobby-element-dialog[open]") ||
    app?.slidesOpen ||
    app?.settingsOpen ||
    app?.screen !== "battle" ||
    e.target.closest("input,select,textarea")
  )
    return;
  const k = e.key.toLowerCase();
  if (
    [
      "w",
      "a",
      "s",
      "d",
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
    ].includes(k)
  )
    app?.lobby?.diagnostics?.inputEvent();
  if (
    ![
      "w",
      "a",
      "s",
      "d",
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
      "j",
      "e",
      "k",
      "l",
      "u",
      "i",
      "p",
      "r",
      "tab",
      "escape",
      " ",
    ].includes(k)
  )
    return;
  if (k === "tab" && !started) return;
  if (
    (e.target.closest("button") || e.target.closest("a")) &&
    [" ", "tab"].includes(k) &&
    !immersive
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === "escape") app?.openSettings();
  else if (k === "r") newGame();
  else if (k === " " && !started) newGame();
  else action(k);
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  action(k, false);
});
window.addEventListener("blur", () => {
  if (started && !paused && !game.finished) pause(true);
  else releaseInput();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !paused) pause(true);
});
// Each thumb/button owns its pointer so movement and skills work simultaneously.
for (const [id, key] of [
  ["attack-btn", "j"],
  ["charge-btn", "k"],
  ["utility-btn", "l"],
  ["extra-skill-0", "u"],
  ["extra-skill-1", "i"],
  ["pass-btn", "p"],
]) {
  const b = $(id);
  let pointer = null;
  resetActionPointers.push(() => {
    if (pointer !== null && b.hasPointerCapture(pointer))
      b.releasePointerCapture(pointer);
    pointer = null;
  });
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (pointer !== null) return;
    pointer = e.pointerId;
    b.setPointerCapture(pointer);
    b.classList.add("pressed");
    action(key);
  });
  const end = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    b.classList.remove("pressed");
    action(key, false);
  };
  b.addEventListener("pointerup", end);
  b.addEventListener("pointercancel", end);
  b.addEventListener("lostpointercapture", end);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  b.addEventListener("keydown", (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) action(key);
    }
  });
  b.addEventListener("keyup", (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      action(key, false);
    }
  });
}
function localPoint(el, clientX, clientY) {
  return orientationPoint(el, clientX, clientY);
}
function updateStick(e) {
  app?.lobby?.diagnostics?.inputEvent();
  const el = $("joystick"),
    p = localPoint(el, e.clientX, e.clientY),
    radius = el.clientWidth * 0.34;
  // orientationPoint is border-box local; normalize around the content center.
  let x = p.x - el.clientLeft - el.clientWidth / 2,
    y = p.y - el.clientTop - el.clientHeight / 2,
    d = Math.hypot(x, y);
  if (d > radius) {
    x = (x / d) * radius;
    y = (y / d) * radius;
  }
  stick.x = x / radius;
  stick.y = y / radius;
  if (Math.hypot(stick.x, stick.y) < 0.1) stick.x = stick.y = 0;
  $("stick-thumb").style.transform = `translate(${x}px,${y}px)`;
}
$("joystick").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (stick.pointer !== null) return;
  stick.pointer = e.pointerId;
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {}
  updateStick(e);
});
$("joystick").addEventListener("pointermove", (e) => {
  if (e.pointerId === stick.pointer) {
    if (e.buttons === 0) return endStick(e);
    e.preventDefault();
    updateStick(e);
  }
});
const endStick = (e) => {
  if (e.pointerId !== stick.pointer) return;
  stick.pointer = null;
  stick.x = stick.y = 0;
  $("stick-thumb").style.transform = "translate(0,0)";
};
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  $("joystick").addEventListener(type, endStick);
for (const type of ["pointerup", "pointercancel"])
  window.addEventListener(type, endStick, true);
window.addEventListener("pagehide", releaseInput);
window.addEventListener("pageshow", releaseInput);
document.addEventListener("visibilitychange", () => {
  frameTime = performance.now();
  if (document.hidden) releaseInput();
});
let arenaPointer = null;
$("game").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (arenaPointer !== null) return;
  const local = localPoint($("game"), e.clientX, e.clientY);
  const start = renderer.worldPoint(local.x, local.y);
  const target = game
    .enemies(game.player)
    .filter(
      (b) =>
        Math.abs(start.x - b.x) <= 30 &&
        start.y >= b.y - 70 &&
        start.y <= b.y + 10,
    )
    .sort(
      (b, c) =>
        Math.hypot(start.x - b.x, start.y - b.y + 30) -
        Math.hypot(start.x - c.x, start.y - c.y + 30),
    )[0];
  arenaPointer = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    start,
    target: target?.id,
    form: activeForm(game.player),
  };
  $("game").setPointerCapture(e.pointerId);
});
$("game").addEventListener("pointerup", (e) => {
  if (arenaPointer?.id !== e.pointerId) return;
  const click =
    Math.hypot(e.clientX - arenaPointer.x, e.clientY - arenaPointer.y) < 15;
  const gesture = arenaPointer;
  arenaPointer = null;
  if (
    !started ||
    paused ||
    game.finished ||
    game.intermission ||
    game.waveTravel ||
    game.countingDown ||
    app?.screen !== "battle" ||
    app?.slidesOpen ||
    app?.settingsOpen
  )
    return;
  const local = localPoint($("game"), e.clientX, e.clientY),
    p = renderer.worldPoint(local.x, local.y),
    a = game.player;
  if (game.networked) {
    game.networkCommand({
      kind: "gesture",
      args: [
        {
          click,
          x: p.x,
          y: p.y,
          target: gesture.target,
          dx: local.x - localPoint($("game"), gesture.x, gesture.y).x,
          dy: local.y - localPoint($("game"), gesture.x, gesture.y).y,
        },
      ],
    });
    return;
  }
  if (!click) {
    if (
      (["gravity", "terraformer"].includes(gesture.form) ||
        (game.mode === "zombies" && a.zombieSkills.includes("telekinesis"))) &&
      activeForm(a) === gesture.form &&
      !game.portals.placing
    ) {
      const target = game.fighters.find((b) => b.id === gesture.target);
      // Camera panning must not add an unintended component to the finger's swipe.
      const from = localPoint($("game"), gesture.x, gesture.y);
      if (game.mode === "zombies") {
        useZombieAbility(game, a, "telekinesis", true, {
          target,
          dx: local.x - from.x,
          dy: local.y - from.y,
        });
      } else game.telekinesis(a, target, local.x - from.x, local.y - from.y);
    }
    return;
  }
  const gate = zombieGateAt(game, p);
  if (gate) {
    pullZombieGate(game, a, gate);
    return;
  }
  if (game.mode === "gridiron" && game.ball.carrier === a.id) {
    const teammate = passTargets(game, a)
      .filter(
        (b) => Math.abs(p.x - b.x) <= 38 && p.y >= b.y - 80 && p.y <= b.y + 15,
      )
      .sort(
        (b, c) =>
          Math.hypot(p.x - b.x, p.y - b.y + 30) -
          Math.hypot(p.x - c.x, p.y - c.y + 30),
      )[0];
    if (teammate && passGridiron(game, a, teammate)) return;
  }
  if (game.portals.closeAt(a, p.x, p.y)) return;
  if (game.portals.placing === a.id) {
    game.portals.place(a, p.x, p.y);
    return;
  }
  if (game.mode === "zombies" && (a.chasmReady || a.zombieTeleportReady)) {
    useZombieAbility(game, a, a.chasmReady ? "chasm" : "teleport", true, p);
    return;
  }
  if (activeForm(a) === "terraformer" || a.chasmReady) {
    game.placeChasm(a, p.x, p.y);
    return;
  }
  game.teleport(a, p.x, p.y);
});
$("game").addEventListener("pointercancel", () => (arenaPointer = null));
$("game").addEventListener("lostpointercapture", () => (arenaPointer = null));
$("cancel-portal").onclick = () => {
  game.portals.placing = null;
  game.player.chasmReady = false;
  game.player.zombieTeleportReady = false;
};
$("skill-switcher").onclick = (e) => {
  const b = e.target.closest("[data-form]");
  if (b && !game.finished && game.player.alive) {
    game.switchForm(game.player, b.dataset.form);
    formSignature = "";
    updateHUD();
  }
};
function setImmersive(value) {
  immersive = value;
  document.body.classList.toggle("immersive-play", value);
  $("arena-panel").classList.toggle("immersive", value);
  releaseInput();
}
async function enterImmersive() {
  setImmersive(true);
  try {
    if (
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    )
      await document.documentElement.requestFullscreen();
  } catch {
    /* iOS versions without element fullscreen still get the viewport-filling layout. */
  }
  try {
    if (app?.settings.orientation === "auto") screen.orientation?.unlock?.();
    else
      await screen.orientation?.lock?.(
        app?.settings.orientation || "landscape",
      );
  } catch {
    /* The portrait fallback rotates the complete game and its input coordinates. */
  }
}
async function exitImmersive() {
  setImmersive(false);
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    screen.orientation?.unlock?.();
  } catch {}
}
$("leave-btn").onclick = async () => {
  pause(true);
  await exitImmersive();
  app?.battleExit();
};
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && immersive && document.fullscreenEnabled)
    setImmersive(false);
});
window.addEventListener("resize", releaseInput);
window.addEventListener("appviewportchange", releaseInput);
$("begin-btn").onclick = newGame;
$("teleport-info-btn").onclick = () => {
  if (started && !paused && game.player.alive)
    game.cue("portal", game.player, "#d4bef3");
};
$("overlay-play").onclick = () => {
  if (app?.returnToLobby()) return;
  paused ? pause(false) : newGame();
};
$("pause-btn").onclick = () => app?.openSettings();
$("arena-nav").onclick = () => {
  $("game-wrap").scrollIntoView({ behavior: "smooth", block: "center" });
};
document.querySelectorAll("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.mode;
      document
        .querySelectorAll("[data-mode]")
        .forEach((x) => x.classList.toggle("selected", x === b));
      $("team-sizes").hidden = ![
        "team",
        "ctf",
        "tdm",
        "war",
        "rush",
        "gauntlet-team",
      ].includes(mode);
      $("ffa-settings").hidden = ![
        "zombies",
        "ctf",
        "gridiron",
        "turnpike",
        "ffa",
        "corruption",
        "roulette",
        "boss",
      ].includes(mode);
      for (const option of $("ffa-count").options)
        option.hidden = option.disabled =
          (mode === "boss" && Number(option.value) < 4) ||
          (["corruption", "ctf", "gridiron", "turnpike"].includes(mode) &&
            Number(option.value) !== 8);
      if (["corruption", "ctf", "gridiron", "turnpike"].includes(mode))
        ffaSize = 8;
      if (["ctf", "gridiron", "turnpike"].includes(mode)) {
        teamSize = 4;
        $("team-sizes").hidden = true;
      }
      if (mode === "boss") ffaSize = Math.max(4, ffaSize);
      $("ffa-count").value = ffaSize;
      $("friendly-fire-state").textContent = [
        "boss",
        "corruption",
        "dungeon",
        "zombies",
      ].includes(mode)
        ? "OFF"
        : "ON";
      if (["rush", "war"].includes(mode) && teamSize < 3) teamSize = 3;
      if (mode !== "war" && teamSize > 4) teamSize = 4;
      document.querySelector('[data-size="2"]').hidden = [
        "rush",
        "war",
      ].includes(mode);
      document.querySelector('[data-size="5"]').hidden = mode !== "war";
      document.querySelectorAll("[data-size]").forEach((x) => {
        x.classList.toggle("selected", Number(x.dataset.size) === teamSize);
        x.textContent =
          mode === "gauntlet-team"
            ? `${x.dataset.size} allies`
            : `${x.dataset.size} vs ${x.dataset.size}`;
      });
      const titles = {
        corruption: "Stay in the Light.",
        boss: "One titan. One team.",
        ctf: "Steal. Return. Defend.",
        zombies: "Survive the rising Fire horde.",
        gridiron: "Carry. Protect. Touchdown.",
        turnpike: "Three laps above the clouds.",
        tdm: "Every life counts.",
        war: "One element. One army.",
        ffa: "Every elemental for themselves.",
        duel: "One on one",
        team: "Fight together. Strike carefully.",
        fused: "One on one · level II",
        fused3: "One on one · level III",
      };
      const desc = {
        zombies:
          "2–8 Ice teammates in the Drowned Vault. Survive together: Fire enemies take five hits and use melee only. Five-second batches grow with each kill, capped at 100; at 50 they spawn around the whole dungeon. Collect up to three unique room abilities. Revival and Rebirth can save teammates; the run ends when everyone is felled.",
        gridiron:
          "8 players · All Earth. A trailing team’s most-felled player becomes Gravity for the rest of the match. At a three-point deficit, its lowest-kill player becomes Invincible; tied counts choose randomly. Carry the ball into the opposing end zone. Shield up to protect it; hits cause fumbles. Five-second respawns. After a score, the other team’s top killer gets the ball. Three minutes, then sudden death if tied.",
        turnpike:
          "8 Air racers · first to 3 laps or farthest at 3 minutes. Collect single-use abilities, catch-up Fire tokens and health. Off-course flight is slow; fallen racers become guardian angels for five seconds.",
        corruption:
          "8 fighters · 2 minutes in the Umbral Labyrinth. Last 3 Lights gain Rebirth; the last evolves into Spirit and can rescue the oldest Dark. Three conversions evolve Dark into Smoke. No portals, friendly fire or token fusion.",
        boss: "Invincible against 3–7 origins. Boss HP equals the entire opposing team. The boss hunts healers first. Last team standing. No friendly fire or fusion.",
        ctf: "8 players in the Evergreen Labyrinth. First to 3 captures or most at 3 minutes; tied time goes to next capture. Your flag must be home. Any hit detonates a carrier and drops the flag. No fusions; 10-second respawns.",
        tdm: "3 minutes. 10-second respawns. Most kills wins; a full team wipe ends the match.",
        war: "3v3 to 5v5 with matching elemental armies. Base healing every 7 seconds except Light. Water vs Fire: Ember Caldera. Light vs Dark: Moonveil Temple. Air vs Earth or Fire: Skybreak Keep, where grounded fighters can fall through chasms. Most kills after 3 minutes; 10-second respawns.",
        ffa: "2–8 fighters. 10-second respawns. Last standing wins early; otherwise most kills at 3 minutes wins. Collect compatible rival tokens.",
        duel: "A new random rival every battle.",
        team: "Allies are vulnerable to your attacks.",
        fused: "Choose any level-II elemental above.",
        fused3: "Test all eight level-III elementals.",
      };
      $("mode-description").innerHTML =
        `<span>⚔</span><div><strong>${titles[mode] || MODES[mode]?.name}</strong><p>${desc[mode] || MODES[mode]?.tag}</p></div>`;
      renderSelection();
      if (!started) {
        game = new Combat({
          element: selected,
          mode,
          size: teamSize,
          players: ffaSize,
        });
        formSignature = "";
        updateHUD();
      }
    }),
);
document.querySelectorAll("[data-size]").forEach(
  (b) =>
    (b.onclick = () => {
      teamSize = Number(b.dataset.size);
      document
        .querySelectorAll("[data-size]")
        .forEach((x) => x.classList.toggle("selected", x === b));
      if (!started)
        game = new Combat({
          element: selected,
          mode,
          size: teamSize,
          players: ffaSize,
        });
    }),
);
$("ffa-count").onchange = () => {
  ffaSize = ["corruption", "ctf", "gridiron", "turnpike"].includes(mode)
    ? 8
    : Number($("ffa-count").value);
  if (!started) {
    game = new Combat({
      element: selected,
      mode,
      size: teamSize,
      players: ffaSize,
    });
    updateHUD();
  }
};
$("sound-btn").onclick = () => {
  sound = !sound;
  $("sound-btn").textContent = sound ? "♫ Sound on" : "♫ Sound off";
  $("sound-btn").setAttribute("aria-pressed", sound);
  beep(400);
};
const guide = `<span class="eyebrow">TOUCH COMBAT / v0.66.0</span><h2>Your thumbs. Your timing.</h2><p>Battles open in an expanded view automatically, using your selected orientation. If Safari cannot hide its browser bars, use Share → Add to Home Screen for a standalone view.</p><table><tr><td>Bottom-left stick / WASD</td><td>Move in any direction. Drag farther for full speed.</td></tr><tr><td>Bottom-right Strike / J</td><td>Strike locks automatically onto the nearest rival within melee range.</td></tr><tr><td>Bottom-middle skills / K, L</td><td>Hold your main skill to charge, then release to cast. Hold Rock shield until you release it or it breaks.</td></tr><tr><td>Top ability-set tabs / Tab</td><td>Choose origin or fused skills. Your elemental identity and accumulated passives remain active.</td></tr><tr><td>Touch an ally token</td><td>Compatible fusion happens automatically and blows nearby and distant fighters away. Enemy tokens are hidden in team modes. Free for All allows rival tokens; Capture the Flag disables fusion.</td></tr></table><h3>Ice and Abyssal</h3><p>Water + Dark creates Ice. Ice + Earth or Mud + Dark creates Abyssal. Hold Icicle Burst for an endless directional stream dealing ${ICICLE_DPS} base HP per second; release to stop, even with tap charging enabled. Abyssal can hold Void Mantle for a 65-HP dark-water and stone shield that reaches twice as far and deals 10 base damage per second. Drain passively steals up to 3 HP per second on contact: the drainer glows, and the drained fighter darkens. Defenses and friendly-fire rules apply; only actual health taken is restored.</p><h3>Battle modes</h3><p>Capture the Flag: eight fighters in the Evergreen Labyrinth; first to 3 captures or most captures at three minutes, with next capture winning a timed tie. Respawns take 10 seconds; fusion is off. A hit that gets through Rock Shield or Shadow Step detonates a flag carrier and drops their flag. Fully blocked hits and successful dodges preserve possession. Take the enemy flag home while your own flag is at base. Touch a dropped friendly flag to return it. Team Deathmatch: most enemy kills in 3 minutes wins; ties draw. Respawns take 10 seconds, but your team loses immediately if everyone is down together. A teammate respawning keeps your fusion intact; your own respawn resets you to your starting element. Unclaimed tokens disappear when their owner respawns. Free for All: 2–8 independent fighters, ten-second respawns. The last standing fighter wins early; otherwise most kills at three minutes wins. All rival tokens are visible and compatible tokens fuse on touch.</p><h3>Zombies</h3><p>Choose 2–8 Ice teammates and survive as long as possible in the fully open Drowned Vault. Five hits defeat each Fire enemy, which uses melee only. Every five seconds a batch spawns, starting at one and increasing by one per defeat up to 100. At 50 per batch, spawns spread from the boss room to exposed edges across the dungeon. Fire may leave a healing drop, capped at 20 on the map; unclaimed drops disappear after 15 seconds. Seventeen unique ability runes are spread among the other rooms, excluding the starting and boss rooms. Each teammate can collect three extra abilities alongside Icicle Burst and Drain; use their buttons beside Icicle Burst while remaining Ice. Rebirth and Invisibility are passive. Rock shield is held; Teleport and Chasm need destination taps; Portals needs two placements. No automatic respawns: use Revival or Rebirth. Each room has a reusable electric switch: stand near its lever and tap it or press E. It prevents room spawns for 60 seconds, then kills all Fire across the entire map and pauses all Fire spawns for 7 seconds. The used switch overheats for 60 seconds after the blast before it can be pulled again. Existing enemies can still enter and all exits stay open. The run ends when all teammates are felled, and survival time is the score.</p><h3>Gridiron and Turnpike Racing</h3><p>Gridiron: eight fighters, all starting as Earth. A trailing team’s most-felled player becomes Gravity for the rest of the match. At a three-point deficit, its lowest-kill player becomes Invincible; tied counts choose randomly. Carry the midfield ball into the opposing end zone. Friendly fire is on; attacks cause fumbles unless an intact Rock shield protects the carrier. Shielded fighters cannot pick up the ball. Respawn at your starting position after five seconds. Tap any teammate to pass forward, sideways or backward, or tap Pass / P for the furthest eligible teammate. AI teammates seek open forward routes, and defenders cover receivers and intercept passes. Passes can be intercepted; shielded teammates cannot catch. After a touchdown, the team that conceded starts with the ball, carried by its player with the most kills. Most touchdowns in three minutes wins; a tie goes to sudden death.</p><p>Turnpike Racing: eight Air racers fly the Cloudway Circuit. Finish three laps or lead at three minutes. Leave the course to fly very slowly; follow the glowing checkpoints in order. Fallen racers become slower guardian angels and revive where they are after five seconds. Pick up one ability at a time and tap to use it. Fire tokens ahead of last place grant Blaze for seven seconds; health appears ahead of the lowest-health racer.</p><h3>Survive the Night and Boss</h3><p>Survive the Night: exactly eight fighters start as Light in the Umbral Labyrinth. Walls block movement and attacks; portals are disabled. At five seconds one random fighter becomes Dark. Two Dark strikes convert Light. The last three survivors gain one-use Rebirth; the last survivor becomes Spirit and can revive the oldest eligible Dark as Light. Smoke cannot be revived. Three conversions evolve Dark into Smoke with its normal skills. Dark and Smoke respawn after ten seconds. Light survivors at two minutes win survival; hunters with the most conversions share the Dark win. Recoveries choose clear maze floor. Boss: choose an origin; one of 4–8 fighters becomes Invincible at random. Boss health equals their combined health; last team standing wins. The AI boss relentlessly pursues healers first, nearest healer first, then the nearest remaining opponent. Both modes disable friendly fire and fusion.</p><h3>Spirit: portals, revival and angel guard</h3><p>Tap Portals, then tap two clear arena positions. Each portal warns for 0.5 seconds before opening and cannot be placed under a fighter. Fighters, ghosts, attacks, tokens and lingering effects can travel through either portal. Tap your portal to close it; Divine can also close other players’ portals. Closing a portal during a crossing kills the traveller; simply standing nearby is safe. A lone portal holds entrants off-screen: reverse your entry direction with the stick to retreat, or open a second exit. Closing the lone portal permanently loses anyone still inside and their token.</p><p>Revival brings back the closest recoverable fallen ally. It never heals you instead. If their token has already been fused, their contribution is removed from its bearer when they revive in elimination modes. Deathmatch revival preserves other fighters’ fusions and resets the revived fighter to their starting element. In elimination modes, a felled Spirit becomes a controllable ghost while allies remain: stand between an enemy and an ally to block melee attacks.</p><h3>Always-active abilities</h3><p>Reflect, hard skin, burn, flight, venomous contact, Angel guard and Divine immunity do not have buttons. Multi-Dimensional gains repeatable tap-to-teleport up to 180 units away, with a visible destination and 0.2-second vulnerable preparation; placement and portal-closing taps take priority. Passives stay active across ability sets.</p><h3>New tactics</h3><p>Fused II and Fused III offer separate duels for each fusion tier. Healing picks the living teammate with the lowest current health, including you. Blaze has only Speed burst: a short dash, a flame trail, impact damage and contact-only burn unless immune. It has no recharge; another dash can start as soon as the current dash ends. Smoke has Vog, Shadow step and Flamethrower. A Fire-bearing fighter entering Vog halves its remaining duration once per field; casting around a fighter already inside does not trigger this. Gravity is purple.</p><p>Allied Divine health bars remain fully visible even while their bodies are invisible. Minimap allies appear green and visible enemies orange. Divine is fully invisible to enemies while still; its controller sees only a luminous outline while hidden and the full character whenever revealed. Enemies see attacks and abilities at 30% opacity. Continuous movement gives a brief 10% glimpse once per second, and damage gives a 150ms glimpse at 10% opacity. Concealed fighters cannot be target-locked, but physical attacks can still hit them. In modes with friendly fire, AI fighters avoid attacking through allies; they help endangered teammates, and dodge hazards. Fire closes in for contact burn; Light favors healing and Flash, retreats while supporting, and still strikes nearby rivals. When idle, AI searches random spots around a Divine’s last seen location. Burn stops when contact ends; Mud venom lasts five seconds after contact.</p><h3>Lightning and Invincible</h3><p>Both are available in Fused III. Cloud + Light or Spirit + Water creates Lightning: tap Lightning strikes to hit the nearest visible rival within 450 units instantly, with no charge and a 3-second cooldown. Shock prevents movement while touching Lightning; Divine is immune. Sun + Earth or Mirror + Fire creates Invincible: 2× melee damage is always active. Tap Explosion for fusion-style knockback and 5 base damage to other fighters within Gravity’s radius. Abilities and contact burn have normal strength. Lightning strikes bypass its Reflect and hard skin and deal 25% extra damage. Active Flood makes Lightning strikes hit everyone, including allies and the caster. Multi-Dimensional has no Rift; its Teleport reminder button explains arena taps and does not activate or limit teleportation.</p><h3>Balance update</h3><p>Reflect returns 40% of direct incoming ability damage and lets 60% through before defenses. Quicksand, Gravity x2, Flood, Heatwave, Magma, Sabotage, Speed burst, Vog, Telekinesis, contact burn and venom never trigger Reflect. Elemental advantages grant 20% extra damage. Charging raises Demonic minion health from 8 to 40 HP and Apparition copy health from 1 to 33 HP. Flood hits Fire-bearing fighters once per cast for 25% of their maximum health as base damage, with normal defenses applied, instead of instantly killing them. Water-bearing fighters move 25% faster inside Flood without its slowing effect; other grounded fighters still slow. Teleport has no recharge: you remain vulnerable at the departure point for 0.2 seconds, and a distant tap is limited to 180 units. Damage can kill you during preparation; knockback, Shock and portal travel cancel it.</p><h3>Movement and battle effects</h3><p>Every elemental has its own directional design. Earth and Mud run on all fours; other grounded fighters run with alternating strides; Air-based fusions hover. Level-II fusions shine and level-III fusions glow. In the Gravity or Terraformer skill tab, swipe directly on an enemy to move them in that direction; tap Telekinesis to push the nearest visible rival away. It has 400 range, twice the pushing distance and a 4.5-second cooldown. Gravity x2 distorts and tints its area purple. Flood covers grounded fighters to the waist; quicksand flows inward and covers their feet. Earth-bearing fighters, including Mud, are immune to quicksand. Reflection creates an orbiting translucent shield, and contested melee attacks enter a paired weapon clash.</p><h3>Fused shortcuts</h3><p>Added skills appear beside fused abilities, with U and I shortcuts on a keyboard. Charge abilities share the existing main-skill cooldown, and utilities share the utility cooldown; Speed burst still has no recharge. Spirit can heal directly. Divine can revive allies and place portals. Once Spirit or Divine has two portals open, tapping Portals closes the oldest; the next tap closes the remaining portal. Radiance heals every living teammate, including its caster. Earth uses Rock shield without Rock burst. Doppelgängers prioritize pursuing enemies. Combat messages use body flashes, shining tokens and visual cues instead of floating text; idle and running fighters recoil visibly when hit. Spirit and Divine AI travel through planned portal pairs, and Multi-Dimensional AI teleports to approach or escape.</p><h3>Death and adaptive tactics</h3><p>Demonic can place one permanent Death sigil per match, even across respawns. Its dark opening takes half a second before it can demote anyone. It is the size of Magma and affects flying fighters too. Each entry lowers a fighter by one tier; staying inside does not repeat it. Level III keeps its alphabetically first compatible level-II form, and level II keeps its alphabetically first origin. Fallen teammates stay felled. Invincible moves 15% slower. AI changes tactics after three repeated actions or a stalled fight and seeks compatible tokens. Corrupted fighters and the AI boss instead maintain relentless attacks.</p><h3>Combat rules</h3><p>Friendly fire is off in Survive the Night, Boss, Dungeon and Zombies. Flash reaches 85% of Vog’s radius, with one second of full white followed by a two-second fade. It follows friendly-fire rules and respects Divine/Aurora immunity. Mutual strikes within 100ms clash for quarter damage. Hits pause charging for 270ms without deleting stored power. Same-element abilities deal half damage. Fire now takes 30% less Water ability damage than in v0.1. Sonic boom is a spreading fan; the Sun laser is a fast, piercing beam.</p>`;
function openDialog(content) {
  if (started && !paused && !game.finished) pause(true);
  $("dialog-content").innerHTML = content;
  $("info-dialog").showModal();
}
$("guide-btn").onclick = () => openDialog(guide);
$("fusion-guide").onclick = () =>
  openDialog(
    `<span class="eyebrow">ELEMENT CODEX / FUSION</span><h2>Touch. Fuse. Rise.</h2><p>Only allied tokens are visible. Touch a compatible token to fuse automatically. Fusion sends fighters in every direction. Use the top tabs to choose abilities; all passives remain active.</p><table>${Object.entries(
      COMBOS,
    )
      .map(
        ([k, v]) =>
          `<tr><td>${k.split("+").map(nameOf).join(" + ")}</td><td>${nameOf(v)}</td></tr>`,
      )
      .join("")}</table>`,
  );
$("codex-btn").onclick = () =>
  openDialog(
    `<span class="eyebrow">ORIGINS & FUSIONS</span><h2>The element codex.</h2><div class="codex-grid">${[...Object.keys(ELEMENTS), ...Object.values(COMBOS)].map((id) => `<article><h3>${chip(id)}</h3><p>${profile(id).desc}</p><p>${[...skillsFor(id), ...extraSkillsFor(id).map((s) => s.name)].filter(Boolean).join(" · ") || "No active skills. Choose an inherited ability set."}</p><p>Passive: ${profile(id).passive}</p></article>`).join("")}</div>`,
  );
$("close-dialog").onclick = () => $("info-dialog").close();
const countdownDisplay = document.createElement("div");
countdownDisplay.id = "battle-countdown";
countdownDisplay.setAttribute("role", "status");
countdownDisplay.setAttribute("aria-live", "polite");
document.getElementById("orientation-root").append(countdownDisplay);
const whiteoutDisplay = document.createElement("div");
whiteoutDisplay.id = "flash-whiteout";
whiteoutDisplay.setAttribute("aria-hidden", "true");
// Flash covers the field, while sibling HUD/controls remain above it.
document.getElementById("game-wrap").append(whiteoutDisplay);
// Writes to unchanged controls still trigger mutations and layout observers.
const hudIcons = new WeakMap();
function setIcon(node, svg) {
  if (hudIcons.get(node) === svg) return;
  node.innerHTML = svg;
  hudIcons.set(node, svg);
}
function setText(node, value) {
  const text = String(value ?? "");
  if (node.textContent !== text) node.textContent = text;
}
function setLabel(node, text) {
  if (node.getAttribute("aria-label") !== text)
    node.setAttribute("aria-label", text);
}
function setDisabled(node, value) {
  if (node.disabled !== !!value) node.disabled = !!value;
}
function setHidden(node, value) {
  if (node.hidden !== !!value) node.hidden = !!value;
}
function updateHUD() {
  const battleVisible = app?.screen === "battle";
  setHidden(
    countdownDisplay,
    !battleVisible || paused || !game.countdownLabel || game.finished,
  );
  setText(countdownDisplay, game.countdownLabel);
  const death = game.fallenAnimations.find(
    (d) => d.fighter.id === game.player.id,
  );
  const whiteout = game.player.alive
    ? Math.min(1, game.player.whiteout / 2)
    : death
      ? Math.min(1, death.fighter.whiteout / 2) *
        Math.max(0, 1 - death.elapsed / 0.18)
      : 0;
  setHidden(
    whiteoutDisplay,
    !battleVisible || paused || !inWorld(game.player) || whiteout <= 0,
  );
  if (whiteout > 0)
    whiteoutDisplay.style.backgroundColor = app?.settings.graphics.reducedFlash
      ? "#283444" : "";
  whiteoutDisplay.style.opacity = whiteout;
  const a = game.player,
    e = profile(a.element),
    form = activeForm(a),
    skills = a.skillsDisabled ? [] : [...skillsFor(form)],
    extras = a.skillsDisabled
      ? []
      : extraSkillsFor(form).filter(
          (s) =>
            !(a.portalsDisabled && s.form === "spirit" && s.kind === "utility"),
        ),
    ready =
      a.alive &&
      inWorld(a) &&
      !paused &&
      !game.finished &&
      !game.lobby &&
      !game.gridCelebration &&
      !game.intermission &&
      !game.waveTravel &&
      !game.countingDown;
  const watching = cameraSpectating(game);
  const signature = a.forms.join("|") + ":" + form + ":" + watching;
  if (signature !== formSignature) {
    $("skill-switcher").innerHTML = watching
      ? '<strong class="spectating-indicator" role="status">SPECTATING</strong>'
      : a.forms
          .map(
            (f) =>
              `<button data-form="${f}" class="form-button ${f === form ? "selected" : ""}" aria-pressed="${f === form}" style="--element:${profile(f).color}">${icon(f)}<span>${nameOf(f)}</span></button>`,
          )
          .join("");
    formSignature = signature;
    document.body.dataset.cameraSpectating = String(watching);
  }
  if (
    (a.selfHealOnly && form === "light") ||
    (a.portalsDisabled && form === "spirit")
  )
    skills[1] = null;
  if (a.element === "lightning" && form === "air") skills[1] = "Tailwind";
  setHidden($("skill-switcher"), !watching && game.mode === "turnpike");
  if (game.mode === "turnpike") {
    skills[0] = a.raceItem ? raceItemName(a.raceItem) : "Ability pickup";
    skills[1] =
      a.element === "air"
        ? "Tailwind"
        : a.element === "blaze"
          ? "Speed burst"
          : null;
    extras.length = 0;
  }
  if (game.mode === "zombies") {
    skills[1] = null;
    extras.length = 0;
  }
  setText($("leave-btn"), "Leave →");
  $("leave-btn").classList.toggle("match-leave", true);
  setText($("hud-name"), game.spectating ? "SPECTATOR" : e.name.toUpperCase());
  setIcon($("hud-symbol"), game.spectating ? "" : icon(a.element));
  $("hud-symbol").style.color = e.color;
  $("health-fill").style.width = `${(a.hp / a.maxHp) * 100}%`;
  setText(
    $("health-label"),
    game.spectating
      ? "CAMERA ONLY"
      : !a.alive &&
          ["boss", "gauntlet-team", "zombies"].includes(game.mode) &&
          !game.finished
        ? "FELLED · MOVE TO LOOK"
        : !a.alive && a.respawnAt !== undefined && !game.finished
          ? `RESPAWN ${Math.max(0, Math.ceil(a.respawnAt - game.time))}s`
          : a.ghost
            ? "ANGEL GUARD"
            : a.dimension
              ? "BETWEEN WORLDS"
              : `${Math.ceil(a.hp)} / ${a.maxHp} ${game.mode === "corruption" ? "HITS" : "HP"}`,
  );
  $("health-fill").style.background = (
    game.mode === "corruption" ? a.hp / a.maxHp < 1 / 3 : a.hp < 40
  )
    ? "#e78c6c"
    : "#b2c797";
  const clock = game.timeLimit
    ? Math.max(0, Math.ceil(game.timeLimit - game.time))
    : Math.floor(game.time);
  setText(
    $("timer"),
    `${Math.floor(clock / 60)
      .toString()
      .padStart(2, "0")}:${Math.floor(clock % 60)
      .toString()
      .padStart(2, "0")}`,
  );
  setText(
    $("enemy-count"),
    game.fighters
      .filter((b) => b.team !== a.team && b.alive && !b.echo)
      .length.toString()
      .padStart(2, "0"),
  );
  const modeNames = {
    duel: "DUEL",
    team: "TEAM BRAWL",
    fused: "FUSED II",
    fused3: "FUSED III",
    ctf: "CAPTURE THE FLAG",
    zombies: "ZOMBIES",
    gridiron: "GRIDIRON",
    turnpike: "TURNPIKE RACING",
    tdm: "TEAM DEATHMATCH",
    war: "WAR",
    ffa: "FREE FOR ALL",
    corruption: "SURVIVE THE NIGHT",
    boss: "BOSS",
    dungeon: "DUNGEON",
    rush: "FUSION RUSH",
    roulette: "ROULETTE",
    gauntlet: "SOLO WAVES",
    "gauntlet-team": "TEAM WAVES",
  };
  setText(
    $("arena-title"),
    game.map ? game.map.name.toUpperCase() : "THE SUNKEN COLOSSEUM",
  );
  setText(
    $("round-mode"),
    `${modeNames[game.mode]} · ${Math.max(1, round).toString().padStart(2, "0")}`,
  );
  setHidden(
    $("objective-score"),
    ![
      "zombies",
      "gridiron",
      "turnpike",
      "dungeon",
      "ctf",
      "tdm",
      "war",
      "ffa",
      "corruption",
      "boss",
      "rush",
      "roulette",
      "gauntlet",
      "gauntlet-team",
    ].includes(game.mode),
  );
  setText(
    $("objective-score"),
    game.mode === "zombies"
      ? `${game.fighters.filter((b) => b.team === 0 && b.alive).length} SURVIVORS · ${game.zombies.kills} KILLS · ${game.zombies.rate}/5s`
      : game.mode === "ctf"
        ? `${game.scores[0]} – ${game.scores[1]} FLAGS · ${game.suddenDeath ? "SUDDEN DEATH" : "FIRST TO 3"}`
        : game.mode === "gridiron"
          ? `${game.scores[0]} – ${game.scores[1]} TOUCHDOWNS${game.gridCelebration ? ` · CELEBRATE ${Math.ceil(game.gridCelebration.remaining)}s` : ""}${game.suddenDeath ? " · SUDDEN DEATH" : ""}`
          : game.mode === "turnpike"
            ? `LAP ${Math.min(3, (a.raceLaps || 0) + 1)}/3 · PLACE ${1 + game.fighters.filter((b) => b.raceProgress > a.raceProgress).length}/8`
            : game.mode === "dungeon"
              ? dungeonObjective(game)
              : game.mode === "war"
                ? `${game.scores[0]} – ${game.scores[1]} KILLS · ${game.warElements.map(nameOf).join(" vs ")}${game.mapId === "volcano" ? " · WATER −1 HP/s" : ""} · LOSS STREAK ${game.warDeathStreaks[a.id] || 0}`
                : game.mode === "rush"
                  ? `${game.scores[0]} – ${game.scores[1]} POINTS · ${game.tokens.filter((t) => t.shard).length} SHARDS`
                  : game.mode === "roulette"
                    ? game.nextForms?.[a.id]
                      ? `NEXT: ${nameOf(game.nextForms[a.id])} · ${Math.max(0, Math.ceil(game.nextShuffleAt - game.time))}s`
                      : `${a.kills || 0} KILLS · SHUFFLE IN ${Math.max(0, Math.ceil(game.nextShuffleAt - game.time))}s`
                    : game.mode.startsWith("gauntlet")
                      ? game.waveTravel
                        ? `FOLLOW THE CORRIDOR ${game.waveDirection > 0 ? "→" : "←"} CHAMBER ${game.nextWaveRoom + 1} · ALLIES FOLLOW YOU`
                        : game.finalWave
                          ? "FINAL BOSS"
                          : `WAVE ${game.wave}`
                      : game.mode === "corruption"
                        ? `${game.fighters.filter((b) => b.team === 0 && b.alive).length} LIGHT · ${game.corruptionStarted ? `YOUR INFECTIONS ${a.infections || 0}` : `DARK IN ${Math.max(0, Math.ceil(5 - game.time))}s`}`
                        : game.mode === "boss"
                          ? `BOSS ${Math.ceil(game.fighters.find((b) => b.element === "invincible")?.hp || 0)} HP · ${game.fighters.filter((b) => b.element !== "invincible" && b.alive).length} CHALLENGERS`
                          : game.mode === "ffa"
                            ? `${game.fighters.filter((b) => b.alive && !b.echo).length} STANDING · ${a.kills || 0} KILLS`
                            : `${game.scores[0]} – ${game.scores[1]} ${game.mode === "ctf" ? "FLAGS · FIRST TO 3" : "KILLS"}`,
  );
  setHidden($("charge-btn"), !skills[0]);
  if (game.mode !== "zombies") setHidden($("utility-btn"), !skills[1]);
  setHidden($("teleport-info-btn"), form !== "multi-dimensional");
  setDisabled($("teleport-info-btn"), !ready);
  if (game.mode !== "turnpike" && game.mode !== "zombies") {
    setHidden(
      $("passive-note"),
      game.mode !== "corruption" &&
        (!!skills[0] ||
          !!skills[1] ||
          extras.length > 0 ||
          form === "multi-dimensional"),
    );
    setText(
      $("passive-note"),
      a.skillsDisabled
        ? `Strike Light twice to corrupt them. ${a.infections || 0}/3 conversions to Smoke.`
        : game.mode === "corruption"
          ? a.team === 1
            ? "SMOKE · Immune to Spirit rescue · All Smoke skills unlocked."
            : `${a.element === "spirit" ? "REVIVAL · Restores the oldest Dark to Light. No portals. · " : ""}${a.nightRebirth ? (game.rebirthUsed.has(a.id) ? "REBIRTH SPENT" : "REBIRTH READY · One automatic second chance") : "Last 3 Lights gain Rebirth."}`
          : form === "invincible"
            ? "2× strength applies to melee. Choose Earth, Fire or Light skills above."
            : "Reflect is always active. Choose Earth or Light skills above.",
    );
  }
  setText($("ability-name"), skills[0] || "");
  setIcon($("ability-symbol"), icon(form));
  if (game.mode !== "zombies") setText($("utility-name"), skills[1] || "");
  if (game.mode !== "turnpike" && !isIcicleForm(form))
    setText(
      $("ability-status"),
      form === "sanctuary" && game.springUsed.has(a.id)
        ? "Spent this match"
        : form === "terraformer" && a.abilityCd <= 0
          ? "Tap arena · opens in 1s"
          : form === "sanctuary" && a.abilityCd <= 0
            ? "Tap · once per match"
            : a.abilityCd > 0
              ? `${a.abilityCd.toFixed(1)}s`
              : a.charging && a.chargeForm === form
                ? app?.settings.charging === "tap"
                  ? "Tap to release"
                  : "Release to cast"
                : form === "gravity"
                  ? "Tap push · or swipe enemy"
                  : ["lightning", "smoke", "blindness", "invincible"].includes(
                        form,
                      )
                    ? form === "lightning"
                      ? "Tap · instant strike"
                      : "Tap to activate"
                    : form === "spirit"
                      ? game.mode === "corruption"
                        ? "Oldest Dark → Light"
                        : "Nearest fallen ally"
                      : app?.settings.charging === "tap"
                        ? "Tap to charge"
                        : "Hold to charge",
    );
  $("ability-cooldown").style.width =
    `${(a.abilityCd / (form === "lightning" ? 3 : form === "smoke" ? 7 : form === "terraformer" ? 8 : 4.5)) * 100}%`;
  if (game.mode !== "zombies")
    setText(
      $("utility-status"),
      form === "demonic"
        ? game.deathUsed.has(a.id)
          ? "Spent this match"
          : "Place floor · once per match"
        : form === "spirit"
          ? game.portals.willClose(a)
            ? "Tap to close oldest"
            : "Tap, then place"
          : form === "blaze"
            ? a.burst > 0
              ? "Dashing"
              : "0s cooldown"
            : a.utilityCd > 0
              ? `${a.utilityCd.toFixed(1)}s`
              : ["earth", "abyssal"].includes(form)
                ? `Hold · ${Math.ceil(a.shieldHp)} HP`
                : "Tap to use",
    );
  if (game.mode !== "turnpike")
    setDisabled(
      $("charge-btn"),
      !ready ||
        a.abilityCd > 0 ||
        (form === "sanctuary" && game.springUsed.has(a.id)),
    );
  setLabel(
    $("charge-btn"),
    form === "gravity"
      ? "Telekinesis: tap to push the nearest enemy away, or swipe an enemy in any direction"
      : skills[0] || "Ability",
  );
  if (game.mode !== "zombies") {
    setDisabled(
      $("utility-btn"),
      !ready ||
        (form === "demonic" && game.deathUsed.has(a.id)) ||
        (!["spirit", "blaze"].includes(form) && a.utilityCd > 0),
    );
    for (let i = 0; i < 2; i++) {
      const button = $("extra-skill-" + i),
        skill = extras[i];
      setHidden(button, !skill);
      if (!skill) continue;
      const ability = skill.kind === "ability";
      const cd = ability ? a.abilityCd : a.utilityCd;
      setDisabled(
        button,
        !ready || (!["blaze", "spirit"].includes(skill.form) && cd > 0),
      );
      setText(button.querySelector("strong"), skill.name);
      setIcon(button.querySelector(".ability-icon"), icon(skill.form));
      setText(
        button.querySelector("small"),
        skill.form === "blaze"
          ? a.burst > 0
            ? "Dashing"
            : "0s cooldown"
          : skill.form === "spirit" && skill.kind === "utility"
            ? game.portals.willClose(a)
              ? "Tap to close oldest"
              : "Tap, then place"
            : cd > 0
              ? `${cd.toFixed(1)}s`
              : skill.form === "gravity" && ability
                ? "Tap or swipe enemy"
                : skill.form === "blindness"
                  ? "Tap to blind"
                  : ability
                    ? a.charging && a.chargeForm === skill.form
                      ? app?.settings.charging === "tap"
                        ? "Tap to release"
                        : "Release to cast"
                      : app?.settings.charging === "tap"
                        ? "Tap to charge"
                        : "Hold to charge"
                    : skill.form === "earth"
                      ? `Hold · ${Math.ceil(a.shieldHp)} HP`
                      : "Tap to use",
      );
      setLabel(button, skill.name);
    }
    document
      .querySelector(".skill-controls")
      .classList.toggle("expanded-skills", extras.length > 0);
  }
  setDisabled($("attack-btn"), !ready);
  if (isIcicleForm(form))
    setText(
      $("ability-status"),
      a.charging
        ? "Firing · release to stop"
        : `Hold to fire · ${ICICLE_DPS} HP/s`,
    );
  setHidden($("charge-meter"), !a.charging || isIcicleForm(a.chargeForm));
  setText($("charge-percent"), `${Math.round((a.charge / 1.8) * 100)}%`);
  $("charge-fill").style.width = `${(a.charge / 1.8) * 100}%`;
  setHidden($("dimension-notice"), !a.dimension);
  if (game.mode === "turnpike") {
    setDisabled(
      $("charge-btn"),
      !ready || !a.raceItem || game.time < (a.raceItemReadyAt || 0),
    );
    setText(
      $("ability-status"),
      a.raceTeleportReady
        ? "Tap the arena to teleport"
        : a.raceItem
          ? "Tap to use · one charge"
          : "Touch a ? pickup",
    );
    setHidden($("passive-note"), false);
    setText(
      $("passive-note"),
      a.ghost
        ? "GUARDIAN ANGEL · Keep flying until respawn"
        : a.raceBoostUntil > game.time
          ? `BLAZE · ${Math.ceil(a.raceBoostUntil - game.time)}s remaining`
          : game.map.onTrack(a)
            ? "Follow the glowing checkpoints"
            : "OFF COURSE · Return to the circuit",
    );
  }
  if (game.mode !== "zombies") {
    setHidden(
      $("portal-notice"),
      game.portals.placing !== a.id && !a.chasmReady,
    );
  }
  if (!a.zombieTeleportReady)
    setText(
      $("portal-instruction"),
      a.chasmReady
        ? "Tap the arena within 400 range to open a Chasm."
        : game.portals.owned(a).length
          ? "Tap the arena to place the exit portal."
          : "Tap the arena to place the first portal.",
    );
  if (game.mode === "zombies") {
    for (let i = 0; i < 3; i++) {
      const button = $(["utility-btn", "extra-skill-0", "extra-skill-1"][i]),
        id = a.zombieSkills[i],
        skill = zombieAbility(id);
      setHidden(button, !skill);
      if (!skill) continue;
      const cd = Math.max(0, (a.zombieCooldowns[id] || 0) - game.time),
        passive = id === "rebirth" || id === "invisibility";
      setText(button.querySelector("strong"), skill.name);
      setIcon(button.querySelector(".ability-icon"), icon("ice"));
      setLabel(button, skill.name);
      setDisabled(
        button,
        !ready ||
          passive ||
          cd > 0 ||
          (id === "spring" && game.springUsed.has(a.id)),
      );
      setText(
        button.querySelector("small"),
        passive
          ? id === "rebirth"
            ? game.rebirthUsed.has(a.id)
              ? "Rebirth used"
              : "Passive · second chance"
            : "Passive · concealment"
          : cd > 0
            ? `${cd.toFixed(1)}s`
            : id === "shield"
              ? `Hold · ${Math.ceil(a.shieldHp)} HP`
              : id === "teleport"
                ? "Tap, then choose destination"
                : id === "chasm"
                  ? "Tap, then choose ground"
                  : id === "portals"
                    ? game.portals.willClose(a)
                      ? "Tap to close oldest"
                      : "Tap, then place two"
                    : id === "spring" && game.springUsed.has(a.id)
                      ? "Placed · once per run"
                      : "Tap to use",
      );
    }
    document
      .querySelector(".skill-controls")
      .classList.toggle("expanded-skills", a.zombieSkills.length > 1);
    setHidden(
      $("portal-notice"),
      game.portals.placing !== a.id && !a.chasmReady && !a.zombieTeleportReady,
    );
    if (a.zombieTeleportReady)
      setText($("portal-instruction"), "Tap the arena to teleport.");
    setHidden($("passive-note"), true);
  }
  const sabotaged =
    battleVisible &&
    !game.lobby &&
    !watching &&
    a.alive &&
    a.sabotaged &&
    !game.auroraProtected(a);
  for (const id of [
    "charge-btn",
    "utility-btn",
    "extra-skill-0",
    "extra-skill-1",
    "teleport-info-btn",
  ]) {
    const button = $(id);
    const covered = sabotaged && !button.hidden;
    if (
      covered &&
      !button.lastElementChild?.classList.contains("sabotage-cover")
    ) {
      const cover = document.createElement("span");
      cover.className = "sabotage-cover";
      cover.textContent = "SABOTAGED";
      button.append(cover);
      button.setAttribute(
        "aria-description",
        "Sabotaged. Next ability fails and starts its cooldown.",
      );
    } else if (
      !covered &&
      button.lastElementChild?.classList.contains("sabotage-cover")
    ) {
      button.lastElementChild.remove();
      button.removeAttribute("aria-description");
    }
  }
  updatePrisonControls(
    [
      [$("attack-btn"), "Strike"],
      [$("teleport-info-btn"), "Teleport"],
      ...["charge-btn", "utility-btn", "extra-skill-0", "extra-skill-1"].map(
        (id) => {
          const button = $(id);
          return [button, button.querySelector("strong")?.textContent || ""];
        },
      ),
    ],
    battleVisible && ready && !watching && a.prisonHp > 0,
  );
  setHidden($("pass-btn"), game.mode !== "gridiron");
  setDisabled(
    $("pass-btn"),
    game.mode !== "gridiron" ||
      !ready ||
      !passTargets(game, a).length ||
      a.prisonHp > 0 ||
      !!a.blink,
  );
  if (game.mode === "gridiron")
    setText(
      $("pass-btn").querySelector("small"),
      game.ball.carrier === a.id
        ? "Furthest teammate"
        : "Carry the ball to pass",
    );
  setText($("move-label"), game.spectatorFocus ? "LOOK" : "MOVE");
  setLabel(
    $("joystick"),
    game.spectatorFocus ? "Look around the battlefield" : "Movement joystick",
  );
  setText(
    $("arena-hint"),
    game.waveTravel
      ? "Follow the corridor. The next wave waits for you and your allies."
      : game.spectating
        ? "SPECTATING · Use Move to look around. You’ll join when a lobby seat opens."
        : game.spectatorFocus
          ? game.mode === "zombies"
            ? "FELLED · Move to watch your team. A teammate with Revival can bring you back."
            : !Number.isFinite(a.respawnAt)
              ? "FELLED · Move to watch your team."
              : `Respawn in ${Math.max(0, Math.ceil(a.respawnAt - game.time))}s · Move stick to look around. Camera returns on respawn.`
          : a.prisonHp > 0
            ? `STONE PRISON · ${Math.ceil(a.prisonHp)} / 65 HP · ${hasPassive(a, "multi-dimensional") ? "Tap outside to teleport free, or strike." : canUseSkill(a, "blaze", "utility") ? "Use Speed burst or Strike to break free." : "Strike to break free."}`
            : activeForm(a) === "terraformer"
              ? "CHASM · Tap the arena · opens after 1 second · flyers are safe."
              : a.ghost
                ? "ANGEL GUARD · Move between an enemy and an ally to block melee."
                : !a.alive
                  ? game.respawnDelay
                    ? `Respawn in ${Math.max(0, Math.ceil(a.respawnAt - game.time))} seconds. ${game.mode === "corruption" ? `You return as ${nameOf(a.spawn.element)}.` : "Your next life starts unfused."}`
                    : game.mode === "ffa"
                      ? "You are down. Watch the remaining fighters battle."
                      : "You are down. Your allies can still win."
                  : a.dimension
                    ? "Pull the stick back against your entry direction to return."
                    : game.isShocked(a)
                      ? "SHOCK · Contact stops movement. You can still strike."
                      : form === "gravity"
                        ? "TELEKINESIS · Swipe an enemy or tap to push the nearest away · 400 range."
                        : hasPassive(a, "multi-dimensional")
                          ? a.blink
                            ? "TELEPORT PREPARING · You can still take damage."
                            : "TAP TO TELEPORT · 180 range · 0.2s preparation · No cooldown."
                          : game.mode === "zombies"
                            ? zombieGateHint(game, a)
                            : game.target(a)
                              ? "AUTO LOCK · Nearest rival in strike range."
                              : game.mode === "gridiron"
                                ? "Carry the ball to the opposite end zone. Shields protect possession; hits cause fumbles."
                                : game.mode === "turnpike"
                                  ? "Follow the circuit. Use your pickup before collecting another."
                                  : game.mode === "ctf"
                                    ? game.flags.some((f) => f.carrier === a.id)
                                      ? "FLAG CARRIED · Return home. Your flag must be at base to score."
                                      : "Steal the red flag. Defend the blue flag. First to 3 or most at 3 minutes · Tied time: next capture wins."
                                    : game.mode === "war"
                                      ? game.mapId === "skykeep"
                                        ? "ROOFTOP CHASMS · Flyers cross safely. Grounded elementals fall near the edges."
                                        : game.mapId === "temple"
                                          ? game.warElements[a.team] === "dark"
                                            ? "SPIKE TRAPS · You can see them, but they still hurt you."
                                            : "HIDDEN SPIKES · Trigger a trap to reveal it. Heal your teammates."
                                          : game.warElements[a.team] === "light"
                                            ? "LIGHT ARMY · No health drops. Every two deaths without a kill bring a base token."
                                            : "BASE SUPPLIES · Healing every 7s · Every two deaths without a kill bring a token."
                                      : game.mode === "ffa"
                                        ? "Every rival is an enemy. Touch compatible tokens to fuse."
                                        : game.mode === "corruption"
                                          ? a.team === 1
                                            ? `Two strikes corrupt Light. You can take ${Math.ceil(a.hp)} more Light strike${a.hp === 1 ? "" : "s"}.`
                                            : "Take two hits before corruption. Heal yourself to recover. Dark respawns in 10 seconds."
                                          : game.mode === "boss"
                                            ? "Last team standing wins. Friendly fire and fusion are off."
                                            : "Target lock and token fusion are automatic.",
  );
  if (
    !game.spectating &&
    game.finished &&
    !game.celebrationRemaining &&
    !endingActive(game) &&
    !shownResult
  ) {
    shownResult = true;
    releaseInput();
    $("game-overlay").hidden = false;
    $("overlay-kicker").textContent =
      game.result === "victory"
        ? "THE COLOSSEUM REMEMBERS"
        : game.result === "draw"
          ? "NO ONE YIELDS"
          : "ANOTHER LESSON LEARNED";
    $("overlay-title").textContent =
      game.result === "victory"
        ? "The arena is yours."
        : game.result === "draw"
          ? "A mutual reckoning."
          : "Rise and fight again.";
    $("overlay-text").textContent =
      `${game.finishReason || "Elimination"}${["ctf", "tdm", "war", "rush", "gridiron"].includes(game.mode) ? ` · ${Math.floor(game.scores[0])} – ${Math.floor(game.scores[1])}` : ""} · ${Math.floor(game.time)} seconds.`;
    $("overlay-play").innerHTML = "Fight again <span>→</span>";
    app?.showResults(game);
  }
}
let wasInBattle = false;
function frame(now) {
  const elapsed = Math.max(0, (now - frameTime) / 1000) || 0.016;
  const dt = Math.min(elapsed, 0.04);
  frameTime = now;
  if (
    started &&
    !paused &&
    (!game.finished || game.spectating) &&
    app?.screen === "battle" &&
    !app?.slidesOpen &&
    !document.querySelector(".lobby-element-dialog[open]") &&
    !app?.settingsOpen &&
    !app?.reviewingResults
  ) {
    let x =
        Number(keys.has("d") || keys.has("arrowright")) -
        Number(keys.has("a") || keys.has("arrowleft")),
      y =
        Number(keys.has("s") || keys.has("arrowdown")) -
        Number(keys.has("w") || keys.has("arrowup"));
    if (stick.pointer !== null) {
      x = stick.x;
      y = stick.y;
    }
    const input = { x, y };
    const step = (seconds) => {
      game.update(seconds, input);
      if (heldStrike || keys.has("j")) game.strike(game.player);
      return !game.finished && !game.intermission && !game.dungeon?.reward;
    };
    // Network updates sample input and advance the camera once per paint.
    if (game.networked || game.intermission || game.dungeon?.reward)
      step(game.networked || game.intermission ? elapsed : dt);
    else advanceSimulation(elapsed, 0.04, step);
  }
  if (game.finished && app?.screen === "battle" && !paused)
    game.advanceCelebration(celebrationDelta(game, elapsed));
  if (app?.screen === "battle") {
    const endingView = endingScene(game);
    renderer.graphics = app.settings.graphics;
    if (endingView) renderer.draw(endingView, false);
    else if (game.networked) {
      const renderStart = performance.now();
      drawNetwork(renderer, game);
      app?.lobby?.diagnostics?.frame(
        elapsed,
        performance.now() - renderStart,
        game.spectating
          ? "spectator"
          : !game.localPrediction?.enabled
            ? "disabled"
            : game.localPrediction.reason,
      );
    } else renderer.draw(game, !started);
  }
  const inBattle = app?.screen === "battle";
  if (inBattle || wasInBattle) updateHUD();
  if (wasInBattle && !inBattle) renderer.releaseMap();
  wasInBattle = inBattle;
  app?.tick(game);
  requestAnimationFrame(frame);
}
document.querySelector("#attack-btn .ability-icon").innerHTML = icon("strike");
for (const [name, element] of [
  ["fire", "fire"],
  ["air", "air"],
  ["blaze", "fusion"],
])
  document.querySelector(`.${name}-orb`).innerHTML = icon(element);
renderSelection();
charactersReady.then(() => paintPortraits());
updateHUD();
requestAnimationFrame(frame);
window.__arena = {
  get game() {
    return game;
  },
  get started() {
    return started;
  },
  get paused() {
    return paused;
  },
  get immersive() {
    return immersive;
  },
  get stick() {
    return { ...stick };
  },
  get renderer() {
    return renderer;
  },
};

app = createApp({
  positionLobbyTeams: (root) =>
    positionLobbyTeams(root, $("game"), renderer.view),
  game: () => game,
  selectElement: (element) => {
    selected = element;
    renderSelection();
  },
  receiveGame: (next, fresh) => {
    game = next;
    started = true;
    paused = false;
    if (fresh) {
      releaseInput();
      shownResult = false;
      formSignature = "";
      $("game-overlay").hidden = true;
    }
    updateHUD();
  },
  started: () => started,
  paused: () => paused,
  selected: () => selected,
  profile,
  pause: () => pause(true),
  releaseInput,
  exitImmersive,
  resume: () => {
    pause(false);
    enterImmersive();
  },
  chooseMode: (id) => {
    releaseInput();
    started = false;
    paused = false;
    shownResult = false;
    document.querySelector(`[data-mode="${id}"]`).click();
  },
  orientationChanged: (value) => {
    setOrientation(value);
    if (value === "auto") screen.orientation?.unlock?.();
    else if (document.fullscreenElement)
      screen.orientation?.lock?.(value)?.catch(() => {});
    releaseInput();
  },
});
installAbilityLayout(document.querySelector(".skill-controls"));
window.__app = app;
installNetworkDebug(() => app?.lobby);

// Let narrow landscape tab rows scroll in the app’s rotated coordinates too.
enableOrientedScroll($("skill-switcher"), "x");
