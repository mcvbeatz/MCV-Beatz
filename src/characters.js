import { materialFrame } from "./material-cosmetic-renderer.js";
import { cosmeticFrame, fireMasksReady } from "./fire-cosmetic-renderer.js";
import { recipe } from "./combat.js";
import {
  cosmeticTone,
  drawCosmeticAura,
  COSMETIC_COLORS,
} from "./cosmetic-effects.js";
import approvedLight from "./assets/light-approved.json" with { type: "json" };
import { approvedAnimationFrame } from "./approved-animation.js";
import approvedEarth from "./assets/earth-approved.json" with { type: "json" };
import approvedDark from "./assets/dark-approved.json" with { type: "json" };
import approvedWater from "./assets/water-approved.json" with { type: "json" };
import approvedFire from "./assets/fire-approved.json" with { type: "json" };
import approvedAir from "./assets/air-approved.json" with { type: "json" };
import approvedDivine from "./assets/divine-approved.json" with { type: "json" };
import approvedDemonic from "./assets/demonic-approved.json" with { type: "json" };
import approvedLightning from "./assets/lightning-approved.json" with { type: "json" };
import approvedInvincible from "./assets/invincible-approved.json" with { type: "json" };
import approvedDimensional from "./assets/multi-dimensional-approved.json" with { type: "json" };
import approvedPhoenix from "./assets/phoenix-approved.json" with { type: "json" };
import approvedSun from "./assets/sun-approved.json" with { type: "json" };
import approvedSpirit from "./assets/spirit-approved.json" with { type: "json" };
import approvedApparition from "./assets/apparition-approved.json" with { type: "json" };
import approvedSmoke from "./assets/smoke-approved.json" with { type: "json" };
import approvedGravity from "./assets/gravity-approved.json" with { type: "json" };
import approvedMud from "./assets/mud-approved.json" with { type: "json" };
import approvedCloud from "./assets/cloud-approved.json" with { type: "json" };
import approvedBlaze from "./assets/blaze-approved.json" with { type: "json" };
import approvedMirror from "./assets/mirror-approved.json" with { type: "json" };
import approvedTerraformer from "./assets/terraformer-approved.json" with { type: "json" };

import coldVictory from "./assets/ice-abyssal-victory.json" with { type: "json" };
import iceCore from "./assets/ice-core.json" with { type: "json" };
import abyssalCore from "./assets/abyssal-core.json" with { type: "json" };
import teleportSprites from "./assets/teleport-multi-dimensional.json" with { type: "json" };
import { teleportPose, drawTeleportOpening } from "./teleport-animation.js";
import { drawDungeonMonster, monstersReady } from "./dungeon-monsters.js";
import dimensionalCast from "./assets/cast-multi-dimensional.json" with { type: "json" };
import phoenixFlight from "./assets/flight-phoenix.json" with { type: "json" };
import sanctuaryRun from "./assets/run-repair-sanctuary.json" with { type: "json" };
import mirrorCore from "./assets/mirror-core.json" with { type: "json" };
import mirrorRun from "./assets/run-repair-mirror.json" with { type: "json" };
import runRepairA from "./assets/run-repair-a.json" with { type: "json" };
import mudCore from "./assets/mud-core.json" with { type: "json" };
import mudRun from "./assets/run-repair-mud.json" with { type: "json" };
import waterRunIdentity from "./assets/run-repair-water.json" with { type: "json" };
import fireRunIdentity from "./assets/run-repair-fire.json" with { type: "json" };
import dimensionalRunIdentity from "./assets/run-repair-multi-dimensional.json" with { type: "json" };
import lightningFlightIdentity from "./assets/flight-lightning.json" with { type: "json" };
import flightA from "./assets/flight-a.json" with { type: "json" };
import flightB from "./assets/flight-b.json" with { type: "json" };
import castOrigins from "./assets/cast-origins.json" with { type: "json" };
import castGrounded from "./assets/cast-grounded.json" with { type: "json" };
import castAirborne from "./assets/cast-airborne.json" with { type: "json" };
import castSpecial from "./assets/cast-special.json" with { type: "json" };
import runContactsOrigins from "./assets/run-contacts-origins.json" with { type: "json" };
import runContactsFusions from "./assets/run-contacts-fusions.json" with { type: "json" };
import runContactsOthers from "./assets/run-contacts-others.json" with { type: "json" };
import runInbetweensOrigins from "./assets/run-inbetweens-origins.json" with { type: "json" };
import runInbetweensFusions from "./assets/run-inbetweens-fusions.json" with { type: "json" };
import runInbetweensOthers from "./assets/run-inbetweens-others.json" with { type: "json" };
import speedBurst from "./assets/speed-burst.json" with { type: "json" };
import newFusions from "./assets/new-fusions.json" with { type: "json" };
import newMotion from "./assets/new-fusions-motion.json" with { type: "json" };
import newReactions from "./assets/new-fusions-reactions.json" with { type: "json" };
import victoryFrames from "./assets/victory.json" with { type: "json" };
import combatMud from "./assets/combat-mud.json" with { type: "json" };
import tuned from "./assets/tuned-identities.json" with { type: "json" };
import tunedRuns from "./assets/tuned-running.json" with { type: "json" };
import combatOrigins from "./assets/combat-origins.json" with { type: "json" };
import combatGrounded from "./assets/combat-grounded.json" with { type: "json" };
import combatAirborne from "./assets/combat-airborne.json" with { type: "json" };
import combatGravity from "./assets/combat-gravity.json" with { type: "json" };
import combatSun from "./assets/combat-sun.json" with { type: "json" };
import combatLightning from "./assets/combat-lightning.json" with { type: "json" };
import hurtOrigins from "./assets/hurt-origins.json" with { type: "json" };
import hurtGrounded from "./assets/hurt-grounded.json" with { type: "json" };
import hurtAirborne from "./assets/hurt-airborne.json" with { type: "json" };
import { canReactToHit } from "./combat.js";
import origins from "./assets/origins.json" with { type: "json" };
import grounded from "./assets/fusions-grounded.json" with { type: "json" };
import airborne from "./assets/fusions-airborne.json" with { type: "json" };
import originRuns from "./assets/running-origins.json" with { type: "json" };
import fusionRuns from "./assets/running-fusions.json" with { type: "json" };

import revised from "./assets/revised-characters.json" with { type: "json" };
import revisedRuns from "./assets/revised-running.json" with { type: "json" };

export const ORIGINS = ["water", "dark", "fire", "air", "earth", "light"];
const frames = {
  ice: {
    ...iceCore.ice,
    frames: [0, 8, 16, 6, 14, 22].map((i) => iceCore.ice.frames[i]),
  },
  abyssal: {
    ...abyssalCore.abyssal,
    frames: [0, 8, 16, 6, 14, 22].map((i) => abyssalCore.abyssal.frames[i]),
  },
  ...origins,
  ...grounded,
  ...airborne,
  ...revised,
  ...tuned,
  ...newFusions,
  mirror: {
    ...mirrorCore.mirror,
    frames: [0, 6, 12, 2, 8, 14].map((i) => mirrorCore.mirror.frames[i]),
  },
  mud: {
    ...mudCore.mud,
    frames: [0, 6, 12, 2, 8, 14].map((i) => mudCore.mud.frames[i]),
  },
};
export const CHARACTERS = Object.keys(frames);
export const ATTACK_NAMES = {
  ice: "Glacial blades",
  abyssal: "Abyssal claw",
  phoenix: "Solar talon",
  terraformer: "Rift gauntlet",
  sanctuary: "Spring lance",
  water: "Tidal palm",
  dark: "Twin dagger slash",
  fire: "Flame fist",
  air: "Wind chop",
  earth: "Stone claw",
  light: "Radiant spear",
  mud: "Mire smash",
  spirit: "Spirit lance",
  mirror: "Prismatic thrust",
  sun: "Solar spear",
  blaze: "Blazing palm",
  cloud: "Storm palm",
  smoke: "Ember blades",
  gravity: "Gravity fist",
  apparition: "Phantom blades",
  demonic: "Infernal slash",
  divine: "Celestial spear",
  "multi-dimensional": "Dimensional blades",
  lightning: "Thunder lance",
  invincible: "Titan fist",
};
let replacements;
function loadAtlas(spec, url) {
  // Keep legacy frame metadata for selectors, but don't fetch a sheet
  // whose every pose is superseded by an approved directional atlas.
  if (replacements && Object.keys(spec).every(key => replacements[key.split(":")[0]]))
    return { spec, image: null, loaded: false, ready: Promise.resolve(true) };
  const atlas = {
    spec,
    image: typeof Image === "undefined" ? null : new Image(),
    loaded: false,
  };
  atlas.ready = new Promise((resolve) => {
    if (!atlas.image) {
      resolve(false);
      return;
    }
    atlas.image.onload = () => {
      atlas.loaded = true;
      paintPortraits();
      resolve(true);
    };
    atlas.image.onerror = () => resolve(false);
    atlas.image.src = url;
  });
  return atlas;
}
const approvedLightAtlas = loadAtlas(
  { light: approvedLight.light },
  new URL("./assets/light-approved.webp", import.meta.url).href,
);
const approvedAtlases = {
  demonic: loadAtlas({ demonic: approvedDemonic.demonic }, new URL("./assets/demonic-approved.webp", import.meta.url).href),
  lightning: loadAtlas({ lightning: approvedLightning.lightning }, new URL("./assets/lightning-approved.webp", import.meta.url).href),
  blaze: loadAtlas({ blaze: approvedBlaze.blaze }, new URL("./assets/blaze-approved.webp", import.meta.url).href),
  cloud: loadAtlas({ cloud: approvedCloud.cloud }, new URL("./assets/cloud-approved.webp", import.meta.url).href),
  mud: loadAtlas({ mud: approvedMud.mud }, new URL("./assets/mud-approved.webp", import.meta.url).href),
  gravity: loadAtlas({ gravity: approvedGravity.gravity }, new URL("./assets/gravity-approved.webp", import.meta.url).href),
  smoke: loadAtlas({ smoke: approvedSmoke.smoke }, new URL("./assets/smoke-approved.webp", import.meta.url).href),
  apparition: loadAtlas({ apparition: approvedApparition.apparition }, new URL("./assets/apparition-approved.webp", import.meta.url).href),
  spirit: loadAtlas({ spirit: approvedSpirit.spirit }, new URL("./assets/spirit-approved.webp", import.meta.url).href),
  sun: loadAtlas({ sun: approvedSun.sun }, new URL("./assets/sun-approved.webp", import.meta.url).href),
  light: approvedLightAtlas,
  mirror: loadAtlas({ mirror: approvedMirror.mirror }, new URL("./assets/mirror-approved.webp", import.meta.url).href),
  terraformer: loadAtlas({ terraformer: approvedTerraformer.terraformer }, new URL("./assets/terraformer-approved.webp", import.meta.url).href),
  "divine": loadAtlas({ "divine": approvedDivine["divine"] }, new URL("./assets/divine-approved.webp", import.meta.url).href),
  "invincible": loadAtlas({ "invincible": approvedInvincible["invincible"] }, new URL("./assets/invincible-approved.webp", import.meta.url).href),
  "multi-dimensional": loadAtlas({ "multi-dimensional": approvedDimensional["multi-dimensional"] }, new URL("./assets/multi-dimensional-approved.webp", import.meta.url).href),
  "phoenix": loadAtlas({ "phoenix": approvedPhoenix["phoenix"] }, new URL("./assets/phoenix-approved.webp", import.meta.url).href),
  earth: loadAtlas({ earth: approvedEarth.earth }, new URL("./assets/earth-approved.webp", import.meta.url).href),
  dark: loadAtlas({ dark: approvedDark.dark }, new URL("./assets/dark-approved.webp", import.meta.url).href),
  water: loadAtlas({ water: approvedWater.water }, new URL("./assets/water-approved.webp", import.meta.url).href),
  fire: loadAtlas({ fire: approvedFire.fire }, new URL("./assets/fire-approved.webp", import.meta.url).href),
  air: loadAtlas({ air: approvedAir.air }, new URL("./assets/air-approved.webp", import.meta.url).href),
};
replacements = approvedAtlases;
export const hasApprovedAnimation = (element) => !!approvedAtlases[element];

const iceAtlas = loadAtlas(
  iceCore,
  new URL("./assets/ice-core.webp", import.meta.url).href,
);
const abyssalAtlas = loadAtlas(
  abyssalCore,
  new URL("./assets/abyssal-core.webp", import.meta.url).href,
);
const coldAtlases = { ice: iceAtlas, abyssal: abyssalAtlas };
const coldVictoryAtlas = loadAtlas(
  coldVictory,
  new URL("./assets/ice-abyssal-victory.webp", import.meta.url).href,
);
const teleportAtlas = loadAtlas(
  teleportSprites,
  new URL("./assets/teleport-multi-dimensional.webp", import.meta.url).href,
);
const victory = loadAtlas(
  victoryFrames,
  new URL("./assets/victory.png", import.meta.url).href,
);
const mudAtlas = loadAtlas(
  mudCore,
  new URL("./assets/mud-core.webp", import.meta.url).href,
);
const mirrorAtlas = loadAtlas(
  mirrorCore,
  new URL("./assets/mirror-core.webp", import.meta.url).href,
);
const coreAtlases = { mud: mudAtlas, mirror: mirrorAtlas };
const divineBodyAtlas = loadAtlas(
  { divine: tuned.divine },
  new URL("./assets/divine-body.webp", import.meta.url).href,
);
const fusionVictory = loadAtlas(
  newReactions,
  new URL("./assets/new-fusions-reactions.webp", import.meta.url).href,
);
const atlases = [
  iceAtlas,
  abyssalAtlas,
  loadAtlas(
    newFusions,
    new URL("./assets/new-fusions.webp", import.meta.url).href,
  ),
  loadAtlas(origins, new URL("./assets/origins.webp", import.meta.url).href),
  loadAtlas(
    grounded,
    new URL("./assets/fusions-grounded.webp", import.meta.url).href,
  ),
  loadAtlas(
    airborne,
    new URL("./assets/fusions-airborne.webp", import.meta.url).href,
  ),
];
atlases.push(
  loadAtlas(
    revised,
    new URL("./assets/revised-characters.webp", import.meta.url).href,
  ),
);
const runs = [
  loadAtlas(
    { sanctuary: newMotion.sanctuary },
    new URL("./assets/new-fusions-motion.webp", import.meta.url).href,
  ),
  loadAtlas(
    originRuns,
    new URL("./assets/running-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    fusionRuns,
    new URL("./assets/running-fusions.webp", import.meta.url).href,
  ),
];
runs.push(
  loadAtlas(
    revisedRuns,
    new URL("./assets/revised-running.webp", import.meta.url).href,
  ),
);
atlases.push(
  loadAtlas(
    tuned,
    new URL("./assets/tuned-identities.webp", import.meta.url).href,
  ),
);
runs.push(
  loadAtlas(
    tunedRuns,
    new URL("./assets/tuned-identities.webp", import.meta.url).href,
  ),
);
// Divine's revised atlas removes its reptile tail; other tuned identities stay intact.
atlases.push(
  loadAtlas(
    { divine: tuned.divine },
    new URL("./assets/divine-tailless.png", import.meta.url).href,
  ),
);
const actions = [
  loadAtlas(
    newMotion,
    new URL("./assets/new-fusions-motion.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatOrigins,
    new URL("./assets/combat-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatGrounded,
    new URL("./assets/combat-grounded.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatAirborne,
    new URL("./assets/combat-airborne.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatGravity,
    new URL("./assets/combat-gravity.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatSun,
    new URL("./assets/combat-sun.webp", import.meta.url).href,
  ),
  loadAtlas(
    combatLightning,
    new URL("./assets/combat-lightning.webp", import.meta.url).href,
  ),
];
actions.push(
  loadAtlas(
    combatMud,
    new URL("./assets/combat-mud.webp", import.meta.url).href,
  ),
);
const hurts = [
  fusionVictory,
  loadAtlas(
    hurtOrigins,
    new URL("./assets/hurt-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    hurtGrounded,
    new URL("./assets/hurt-grounded.webp", import.meta.url).href,
  ),
  loadAtlas(
    hurtAirborne,
    new URL("./assets/hurt-airborne.webp", import.meta.url).href,
  ),
];
const runInbetweens = [
  loadAtlas(
    runInbetweensOrigins,
    new URL("./assets/run-inbetweens-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    runInbetweensFusions,
    new URL("./assets/run-inbetweens-fusions.webp", import.meta.url).href,
  ),
  loadAtlas(
    runInbetweensOthers,
    new URL("./assets/run-inbetweens-others.webp", import.meta.url).href,
  ),
];
const inbetweenByElement = Object.fromEntries(
  runInbetweens.flatMap((atlas) =>
    Object.keys(atlas.spec).map((e) => [e, atlas]),
  ),
);
const runContacts = [
  loadAtlas(
    runContactsOrigins,
    new URL("./assets/run-contacts-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    runContactsFusions,
    new URL("./assets/run-contacts-fusions.webp", import.meta.url).href,
  ),
  loadAtlas(
    runContactsOthers,
    new URL("./assets/run-contacts-others.webp", import.meta.url).href,
  ),
];
const contactByElement = Object.fromEntries(
  runContacts.flatMap((atlas) =>
    Object.keys(atlas.spec).map((e) => [e, atlas]),
  ),
);
const repairs = [
  loadAtlas(
    sanctuaryRun,
    new URL("./assets/run-repair-sanctuary.webp", import.meta.url).href,
  ),
  loadAtlas(
    mirrorRun,
    new URL("./assets/run-repair-mirror.webp", import.meta.url).href,
  ),
  loadAtlas(
    mudRun,
    new URL("./assets/run-repair-mud.webp", import.meta.url).href,
  ),
  loadAtlas(
    runRepairA,
    new URL("./assets/run-repair-a.webp", import.meta.url).href,
  ),
  loadAtlas(
    waterRunIdentity,
    new URL("./assets/run-repair-water.webp", import.meta.url).href,
  ),
  loadAtlas(
    fireRunIdentity,
    new URL("./assets/run-repair-fire.webp", import.meta.url).href,
  ),
  loadAtlas(
    dimensionalRunIdentity,
    new URL("./assets/run-repair-multi-dimensional.webp", import.meta.url).href,
  ),
];
const repairsByElement = Object.fromEntries(
  repairs.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
const flights = [
  loadAtlas(flightA, new URL("./assets/flight-a.webp", import.meta.url).href),
  loadAtlas(flightB, new URL("./assets/flight-b.webp", import.meta.url).href),
  loadAtlas(
    phoenixFlight,
    new URL("./assets/flight-phoenix.webp", import.meta.url).href,
  ),
  loadAtlas(
    lightningFlightIdentity,
    new URL("./assets/flight-lightning.webp", import.meta.url).href,
  ),
];
const flightsByElement = Object.fromEntries(
  flights.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
const casts = [
  loadAtlas(
    castOrigins,
    new URL("./assets/cast-origins.webp", import.meta.url).href,
  ),
  loadAtlas(
    castGrounded,
    new URL("./assets/cast-grounded.webp", import.meta.url).href,
  ),
  loadAtlas(
    castAirborne,
    new URL("./assets/cast-airborne.webp", import.meta.url).href,
  ),
  loadAtlas(
    castSpecial,
    new URL("./assets/cast-special.webp", import.meta.url).href,
  ),
];
casts.push(
  loadAtlas(
    dimensionalCast,
    new URL("./assets/cast-multi-dimensional.webp", import.meta.url).href,
  ),
);
const castsByElement = Object.fromEntries(
  casts.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
const dashAtlas = loadAtlas(
  speedBurst,
  new URL("./assets/speed-burst.webp", import.meta.url).href,
);
const actionByElement = Object.fromEntries(
  actions.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
const hurtByElement = Object.fromEntries(
  hurts.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
const byElement = Object.fromEntries(
  atlases.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
for (const [element, atlas] of Object.entries(approvedAtlases)) {
  byElement[element] = atlas;
  frames[element] = {
    height: atlas.spec[element].height,
    frames: [0, 20, 40, 12, 32, 52].map(i => atlas.spec[element].frames[i]),
  };
}
const runByElement = Object.fromEntries(
  runs.flatMap((atlas) => Object.keys(atlas.spec).map((e) => [e, atlas])),
);
export const charactersReady = Promise.all(
  [
    victory,
    coldVictoryAtlas,
    ...Object.values(approvedAtlases),
    teleportAtlas,
    mudAtlas,
    mirrorAtlas,
    divineBodyAtlas,
    dashAtlas,
    ...runInbetweens,
    ...runContacts,
    ...repairs,
    ...flights,
    ...casts,
    ...atlases,
    ...runs,
    ...actions,
    ...hurts,
  ]
    .map((a) => a.ready)
    .concat(monstersReady),
).then((loaded) => loaded.every(Boolean));

export function isRunning(a) {
  return (
    a.alive &&
    !a.ghost &&
    !a.lock &&
    !a.parts.includes("air") &&
    !a.blink &&
    a.movingTime > 0 &&
    Math.hypot(a.vx, a.vy) > 3
  );
}

export function characterPose(a) {
  const dashing = a.alive && !a.ghost && !a.blink && a.burst > 0;
  const clashing = !dashing && a.clash > 0;
  const casting =
    a.alive &&
    !a.ghost &&
    !a.blink &&
    !dashing &&
    !clashing &&
    !(a.swing > 0) &&
    !(a.hitReact > 0) &&
    a.castTime > 0;
  // Blaze follows its travel vector even when target lock faces another way.
  const fx = dashing
      ? a.burstX
      : clashing
        ? a.clashFx
        : casting
          ? a.castFx
          : a.fx,
    fy = dashing ? a.burstY : clashing ? a.clashFy : casting ? a.castFy : a.fy;
  const side = Math.abs(fx) > Math.abs(fy);
  const facing = side ? 1 : fy < 0 ? 2 : 0;
  const progress =
    a.swing > 0 ? Math.max(0, Math.min(1, 1 - a.swing / 0.22)) : -1;
  // Match the existing 110ms strike windup. Recoil, contact, then recovery.
  const contact = progress >= 0.5 && progress < 0.92;
  const reacting = !dashing && a.hitReact > 0 && canReactToHit(a);
  const sidestepping =
    !casting &&
    !dashing &&
    !!a.lock &&
    a.alive &&
    !a.ghost &&
    !a.blink &&
    !a.charging &&
    !a.shield &&
    a.movingTime > 0 &&
    Math.hypot(a.vx, a.vy) > 3 &&
    progress < 0 &&
    !clashing &&
    !reacting;
  const running =
    !casting &&
    !dashing &&
    isRunning(a) &&
    progress < 0 &&
    !clashing &&
    !reacting;
  // Two planted steps per 75 world units. Integrating distance keeps footfall
  // phase stable when health, slow effects or joystick strength change speed.
  const traveled = a.gaitDistance ?? a.movingTime * Math.hypot(a.vx, a.vy);
  const gaitFrame = Math.floor((traveled / 75) * 8 + 1e-9) % 8;
  const groundedMoving = (running || sidestepping) && !a.parts.includes("air");
  const footContact = groundedMoving && [1, 2, 5, 6].includes(gaitFrame);
  const stride = gaitFrame < 4 ? 0 : 1;
  const flyingMoving =
    a.alive &&
    !a.ghost &&
    a.parts.includes("air") &&
    !a.blink &&
    !dashing &&
    !casting &&
    !clashing &&
    !reacting &&
    !a.charging &&
    !a.shield &&
    progress < 0 &&
    a.movingTime > 0 &&
    Math.hypot(a.vx, a.vy) > 3;
  return {
    casting,
    castFrame: casting ? facing : null,
    flyingMoving,
    flightFrame: flyingMoving
      ? // Wind glides sideways with steady arms; the renderer still supplies hover.
        facing * 2 +
        (a.element === "air" && side ? 0 : Math.floor(a.movingTime * 7) % 2)
      : null,
    dashing,
    dashFrame: dashing
      ? facing * 2 + (((Math.floor((0.3 - a.burst) * 24) % 2) + 2) % 2)
      : null,
    groundedMoving,
    gaitFrame,
    footContact,
    contactFrame: footContact ? facing * 2 + stride : null,
    runInbetween: groundedMoving && [3, 7].includes(gaitFrame),
    dashX: dashing ? fx : 0,
    dashY: dashing ? fy : 0,
    dashLean: dashing
      ? Math.min(1, (0.3 - a.burst) / 0.045, a.burst / 0.06)
      : 0,
    frame: facing + (!dashing && (contact || clashing) ? 3 : 0),
    flip: side && fx < 0,
    progress,
    running,
    reacting,
    facing,
    sidestepping,
    stepFrame: sidestepping ? facing * 2 + stride : null,
    hurtFrame: reacting ? facing : null,
    runFrame: running ? facing * 2 + stride : null,
    bob: groundedMoving ? [2, 0, 0, 1, 2, 0, 0, 1][gaitFrame] : 0,
  };
}

function paintFrame(
  c,
  element,
  frame,
  flip,
  height,
  running = false,
  flash = 0,
  cosmetics = {},
) {
  let atlas =
    running === "cold-victory"
      ? coldVictoryAtlas
      : running === "teleport"
        ? teleportAtlas
        : running === "outline"
          ? divineBodyAtlas
          : running === "dash"
            ? dashAtlas
            : running === "repair"
              ? repairsByElement[element]
              : running === "flight"
                ? flightsByElement[element]
                : running === "cast"
                  ? castsByElement[element]
                  : running === "contact"
                    ? contactByElement[element]
                    : running === "inbetween"
                      ? inbetweenByElement[element]
                      : running === "step"
                        ? actionByElement[element]
                        : running === "hurt"
                          ? element === "mud"
                            ? null
                            : hurtByElement[element]
                          : running
                            ? runByElement[element]
                            : byElement[element];
  if (!approvedAtlases[element] && coldAtlases[element]?.loaded && running !== "cold-victory") {
    atlas = coldAtlases[element];
    if (running !== "cold") {
      const facing =
        running === "hurt" || running === "cast" ? frame : frame % 3;
      frame =
        facing * 8 +
        (running === "hurt" ? 7 : running === "cast" ? 5 : frame >= 3 ? 6 : 0);
    }
  }
  if (!approvedAtlases[element] && coreAtlases[element]?.loaded && running !== "repair") {
    atlas = coreAtlases[element];
    const facing =
      running === "cast" || running === "hurt"
        ? frame
        : running === "step" || running === true
          ? Math.floor(frame / 2)
          : frame % 3;
    const action =
      running === "victory"
        ? 5
        : running === "cast"
          ? 4
          : running === "hurt"
            ? 3
            : running === "step" || running === true
              ? 1
              : frame >= 3
                ? 2
                : 0;
    frame = facing * 6 + action;
  }
  if (approvedAtlases[element]) {
    atlas = approvedAtlases[element];
    if (running !== "approved") {
      const facing =
        running === "hurt" || running === "cast" ? frame : frame % 3;
      frame =
        facing * 20 +
        (running === "hurt"
          ? 11
          : running === "cast"
            ? 16
            : frame >= 3
              ? 14
              : 0);
    }
  }
  if (running === "hurt" && !atlas?.loaded && !approvedAtlases[element]) {
    atlas = actionByElement[element];
    frame += 6;
  }
  if (!atlas?.loaded) return false;
  const spec = atlas.spec[element];
  const f = spec.frames[frame];
  const scale = height / (f.height || spec.height);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (!!flip !== !!f.mirror) c.scale(-1, 1);
  // Generated sheets use a tight per-sprite outline to prevent adjacent artwork bleeding into a frame.
  if (f.clip) {
    c.beginPath();
    f.clip.forEach(([x, y], i) => {
      const px = (x - f.anchorX) * scale,
        py = (y - f.anchorY) * scale;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    });
    c.closePath();
    c.clip();
  }
  // Running repair sheets use keys such as sanctuary:1 for directional poses.
  const owner = running === "repair" ? element.split(":")[0] : element;
  const recolored = cosmeticFrame(element, atlas.image, f, cosmetics) || materialFrame(owner, atlas.image, f, cosmetics);
  c.drawImage(
    recolored || atlas.image,
    recolored ? 0 : f.x,
    recolored ? 0 : f.y,
    f.w,
    f.h,
    -f.anchorX * scale,
    -f.anchorY * scale,
    f.w * scale,
    f.h * scale,
  );
  if (flash > 0) {
    // Flash only the requested pose. A full white atlas per fighter held
    // tens of megabytes per form after the first respawn.
    const tint = flashFrame(atlas.image, f);
    c.globalAlpha *= flash;
    c.drawImage(
      tint,
      0,
      0,
      f.w,
      f.h,
      -f.anchorX * scale,
      -f.anchorY * scale,
      f.w * scale,
      f.h * scale,
    );
  }
  c.restore();
  return true;
}

// Frames are immutable objects unique to each atlas. Limit retained canvas
// backing stores across respawns, transformations and repeated matches.
const flashes = new Map();
let flashBytes = 0;
function flashFrame(image, f) {
  if (flashes.has(f)) return flashes.get(f);
  const canvas = document.createElement("canvas");
  canvas.width = f.w;
  canvas.height = f.h;
  const c = canvas.getContext("2d");
  c.drawImage(image, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#fffbe5";
  c.fillRect(0, 0, f.w, f.h);
  flashes.set(f, canvas);
  flashBytes += f.w * f.h * 4;
  while (flashBytes > 4 * 1024 * 1024 && flashes.size > 1) {
    const key = flashes.keys().next().value;
    flashes.delete(key);
    flashBytes -= key.w * key.h * 4;
  }
  return canvas;
}

// Uniform visual scale: match level-III heads to Lightning without stretching
// bodies or changing combat radii. Portraits continue to fit their UI canvases.
const BODY_SCALE = {
  phoenix: 1.275,
  terraformer: 1.4,
  abyssal: 1.4,
  sanctuary: 1.3,
  invincible: 1.4,
  gravity: 1.1,
};
export function characterScale(element) {
  return BODY_SCALE[element] || 1;
}

// All coordinates are visual only: facing and hit timing come from Combat.
// The outline follows the same approved pose as the visible character.
export function drawDivineOutlineBody(c, a, time = 0) {
  const pose = characterPose(a);
  return paintFrame(c, "divine", approvedAnimationFrame(a, pose, time), !a.victory && pose.flip, 64, "approved");
}

export function drawCharacter(c, a, time) {
  c.save();
  const scale = characterScale(a.element);
  c.scale(scale, scale);
  try {
    return drawCharacterSprite(c, a, time);
  } finally {
    c.restore();
  }
}
function drawCharacterSprite(c, a, time) {
  if (a.monsterKind) return drawDungeonMonster(c, a, time);
  if (approvedAtlases[a.element]) {
    const teleport = teleportPose(a);
    if (teleport) {
      c.save();
      drawTeleportOpening(c, teleport);
      c.save();
      const step = teleport.entering ? teleport.progress : teleport.progress - 1;
      c.translate(teleport.fx * step * 6, teleport.fy * step * 3);
      c.globalAlpha *= teleport.entering ? 1 - .55 * teleport.progress : .45 + .55 * teleport.progress;
      const key = Math.min(3, Math.floor(teleport.progress * 4));
      const loaded = paintFrame(c, a.element, teleport.facing * 20 + 4 + key, teleport.flip, 64, "approved", 0, a.cosmetics);
      c.restore();
      drawTeleportOpening(c, teleport, true);
      c.restore();
      return loaded;
    }
    const pose = characterPose(a);
    return paintFrame(
      c,
      a.element,
      approvedAnimationFrame(a, pose, time),
      !a.victory && pose.flip,
      64,
      "approved",
      a.spawnFlash > 0
        ? 0.35 + Math.abs(Math.sin(a.spawnFlash * 22)) * 0.65
        : 0,
      a.cosmetics,
    );
  }
  if (a.victory && coldVictory[a.element] && coldVictoryAtlas.loaded) {
    const elapsed = a.victoryTime || 0;
    const frame =
      elapsed < 0.25
        ? 1
        : elapsed < 1
          ? 2
          : 2 + (Math.floor((elapsed - 1) / 0.7) % 2);
    return paintFrame(c, a.element, frame, false, 64, "cold-victory", 0, a.cosmetics);
  }
  if (a.victory && coreAtlases[a.element]?.loaded)
    return paintFrame(
      c,
      a.element,
      0,
      false,
      a.element === "mud" ? 76 : 64,
      "victory",
    );
  if (a.victory && newReactions[a.element] && fusionVictory.loaded) {
    const spec = newReactions[a.element],
      f = spec.frames[3];
    const scale = 76 / spec.height;
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    const variant = materialFrame(a.element, fusionVictory.image, f, a.cosmetics);
    c.drawImage(
      variant || fusionVictory.image,
      variant ? 0 : f.x,
      variant ? 0 : f.y,
      f.w,
      f.h,
      -f.anchorX * scale,
      8 - f.anchorY * scale,
      f.w * scale,
      f.h * scale,
    );
    c.restore();
    return true;
  }
  if (a.victory && victoryFrames[a.element] && victory.loaded) {
    const f = victoryFrames[a.element],
      scale = 76 / f.h;
    c.drawImage(
      victory.image,
      f.x,
      f.y,
      f.w,
      f.h,
      (-f.w * scale) / 2,
      8 - f.h * scale,
      f.w * scale,
      f.h * scale,
    );
    return true;
  }
  const teleport = teleportPose(a);
  if (teleport && teleportAtlas.loaded) {
    c.save();
    drawTeleportOpening(c, teleport);
    c.save();
    const step = teleport.entering ? teleport.progress : teleport.progress - 1;
    c.translate(teleport.fx * step * 6, teleport.fy * step * 3);
    c.globalAlpha *= teleport.entering
      ? 1 - 0.55 * teleport.progress
      : 0.45 + 0.55 * teleport.progress;
    paintFrame(c, a.element, teleport.frame, teleport.flip, 64, "teleport");
    c.restore();
    drawTeleportOpening(c, teleport, true);
    c.restore();
    return true;
  }
  if (!byElement[a.element]?.loaded) return false;
  const pose = characterPose(a);
  const p = pose.progress;
  const reach =
    p < 0
      ? 0
      : p < 0.5
        ? -3 * Math.sin(p * Math.PI * 2)
        : 6 * Math.sin((p - 0.5) * Math.PI * 2);
  c.save();
  c.translate(a.fx * reach, a.fy * reach);
  const dashSprite = pose.dashing && speedBurst[a.element] && dashAtlas.loaded;
  if (pose.dashing && !dashSprite) {
    // Keep the sprite rigid: lean around the feet without skewing or scaling.
    // Front/back dashes use their directional frame and a small forward shift.
    c.translate(0, pose.dashY * pose.dashLean * 8);
    c.rotate(pose.dashX * pose.dashLean * 0.35);
  }
  if (pose.reacting) {
    const recoil = Math.sin((1 - a.hitReact / 0.24) * Math.PI);
    c.translate(a.hitDx * recoil * 11, a.hitDy * recoil * 7 - recoil * 3);
    c.rotate(a.hitDx * recoil * 0.16);
  }
  if (a.clash > 0) {
    const brace = 3 + Math.sin((0.3 - a.clash) * 45) * 1.5;
    c.translate(a.clashFx * brace, a.clashFy * brace);
  }
  const contact = pose.footContact && contactByElement[a.element]?.loaded;
  const running =
    (pose.runFrame !== null || pose.groundedMoving) &&
    runByElement[a.element]?.loaded;
  const sidestepping = pose.sidestepping && actionByElement[a.element]?.loaded;
  const hurt =
    pose.reacting &&
    (hurtByElement[a.element]?.loaded || actionByElement[a.element]?.loaded);
  if (sidestepping) {
    // Grounded feet stay planted; airborne sidesteps retain their lateral sway.
    const shift = pose.groundedMoving ? 0 : Math.sin(a.movingTime * 12) * 2;
    c.translate(-a.fy * shift, a.fx * shift * 0.45);
  }
  let spriteElement = a.element,
    spriteFrame = pose.frame,
    spriteKind = false;
  const repairKey = `${a.element}:${pose.facing}`;
  if (coldAtlases[a.element]?.loaded) {
    spriteKind = "cold";
    spriteFrame =
      pose.facing * 8 +
      (pose.reacting
        ? 7
        : pose.frame >= 3
          ? 6
          : pose.casting || a.shield
            ? 5
            : pose.groundedMoving
              ? 1 + Math.floor(pose.gaitFrame / 2)
              : 0);
  } else if (dashSprite) {
    spriteKind = "dash";
    spriteFrame = pose.dashFrame;
  } else if (hurt) {
    spriteKind = "hurt";
    spriteFrame = pose.hurtFrame;
  } else if (pose.casting && castsByElement[a.element]?.loaded) {
    spriteKind = "cast";
    spriteFrame = pose.castFrame;
  } else if (pose.flyingMoving && flightsByElement[a.element]?.loaded) {
    spriteKind = "flight";
    spriteFrame = pose.flightFrame;
  } else if (pose.groundedMoving && repairsByElement[repairKey]?.loaded) {
    spriteKind = "repair";
    spriteElement = repairKey;
    spriteFrame = [0, 1, 1, 2, 3, 4, 4, 5][pose.gaitFrame];
  } else if (contact) {
    spriteKind = "contact";
    spriteFrame = pose.contactFrame;
  } else if (sidestepping || running) {
    spriteFrame = sidestepping ? pose.stepFrame : pose.runFrame;
    spriteKind =
      pose.runInbetween && inbetweenByElement[a.element]?.loaded
        ? "inbetween"
        : sidestepping && !running
          ? "step"
          : running;
  }
  paintFrame(
    c,
    spriteElement,
    spriteFrame,
    pose.flip,
    64,
    spriteKind,
    a.spawnFlash > 0 ? 0.35 + Math.abs(Math.sin(a.spawnFlash * 22)) * 0.65 : 0,
    a.cosmetics,
  );
  if (a.parts.length === 2) {
    // Keep the level-II shine with the new silhouettes (and inherited alpha).
    const glint = 0.35 + Math.max(0, Math.sin(time * 2.8)) * 0.65;
    c.globalAlpha *= glint;
    c.fillStyle = "#f7fcff";
    c.fillRect(-9, -54, 2, 8);
    c.fillRect(-12, -51, 8, 2);
  }
  c.restore();
  return true;
}

// Keep the directional hurt silhouette upright while it fades away.
export function deathPose(death) {
  const p = Math.max(0, Math.min(1, death.elapsed / death.duration));
  if (death.terrain?.kind === "chasm") {
    const pull = Math.min(1, p * 3);
    return {
      progress: p,
      opacity: p < 0.92 ? 1 : (1 - p) / 0.08,
      rotation: 0,
      scale: 1 - p * 0.9,
      x: (death.terrain.x - death.fighter.x) * pull,
      y: (death.terrain.y - death.fighter.y) * pull + 100 * p * p,
    };
  }
  if (death.terrain?.kind === "quicksand")
    return {
      progress: p,
      opacity: 1,
      rotation: 0,
      scale: 1,
      x: 0,
      y: 8 + 112 * p * p * characterScale(death.fighter.element),
    };
  return {
    progress: p,
    opacity: Math.min(1, (1 - p) / 0.6),
    rotation: 0,
    x: 0,
    y: death.fighter.parts.includes("air") ? -8 : 0,
  };
}
export function drawFallenCharacter(c, death, color = "#e1d8b5") {
  const a = death.fighter,
    pose = deathPose(death);
  if (pose.opacity <= 0) return false;
  if (death.terrain) return drawTerrainDeath(c, death, pose);
  const side = Math.abs(a.fx) > Math.abs(a.fy);
  const facing = side ? 1 : a.fy < 0 ? 2 : 0;
  c.save();
  c.globalAlpha *= pose.opacity;
  const scale = characterScale(a.element);
  c.scale(scale, scale);
  c.fillStyle = "#10172266";
  c.beginPath();
  c.ellipse(0, 7, 21, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(pose.x, pose.y);
  const drawn =
    (a.monsterKind && drawDungeonMonster(c, a, 0)) ||
    paintFrame(c, a.element, facing, side && a.fx < 0, 64, "hurt", 0, a.cosmetics) ||
    paintFrame(c, a.element, facing, side && a.fx < 0, 64, false, 0, a.cosmetics);
  c.restore();
  if (pose.progress > 0.45) {
    const disperse = (pose.progress - 0.45) / 0.55;
    c.fillStyle = color;
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4;
      const radius = 8 + disperse * (16 + (i % 4) * 6);
      c.beginPath();
      c.arc(
        pose.x * 2 + Math.cos(angle) * radius,
        2 + Math.sin(angle) * radius * 0.4 - disperse * 20,
        1.3 + (i % 3) * 0.5,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  c.restore();
  return drawn;
}

function drawTerrainDeath(c, death, pose) {
  const a = death.fighter,
    hole = death.terrain;
  const sand = hole.kind === "quicksand";
  const dx = sand ? 0 : hole.x - a.x,
    dy = sand ? 0 : hole.y - a.y;
  const radius = sand ? 31 * characterScale(a.element) : hole.r;
  c.save();
  // Keep a mouth beneath the body even if the original timed ability expires.
  c.fillStyle = sand ? "#80603e" : "#100f19";
  c.beginPath();
  c.ellipse(dx, dy, radius, radius * (sand ? 0.3 : 0.7), 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.rect(-400, -500, 800, 500 + dy + 5);
  c.clip();
  c.translate(pose.x, pose.y);
  const scale = characterScale(a.element) * pose.scale;
  c.scale(scale, scale);
  c.globalAlpha *= pose.opacity;
  const side = Math.abs(a.fx) > Math.abs(a.fy),
    facing = side ? 1 : a.fy < 0 ? 2 : 0;
  const drawn =
    (a.monsterKind && drawDungeonMonster(c, a, 0)) ||
    paintFrame(c, a.element, facing, side && a.fx < 0, 64, "hurt", 0, a.cosmetics) ||
    paintFrame(c, a.element, facing, side && a.fx < 0, 64, false, 0, a.cosmetics);
  c.restore();
  // The near lip passes in front of the sinking body, not a whole-body fade.
  c.strokeStyle = sand ? "#c4a16c" : "#83798a";
  c.lineWidth = sand ? 5 : 3;
  c.beginPath();
  c.ellipse(dx, dy + 3, radius, radius * (sand ? 0.3 : 0.7), 0, 0, Math.PI);
  c.stroke();
  if (sand) {
    c.fillStyle = "#98754b";
    c.beginPath();
    c.ellipse(0, 7, radius * 0.8, 6, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const r = radius * (0.3 + ((pose.progress * 1.7 + i / 3) % 1) * 0.7);
      c.strokeStyle = "#d0b17d88";
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, 7, r, r * 0.24, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
  return drawn;
}

function portraitEquipment(canvas) {
  try { const data=JSON.parse(canvas.dataset.materialColors || '{}');return data && typeof data==='object' && !Array.isArray(data)?data:{}; } catch { return {}; }
}
export function paintPortraits(root = document) {
  for (const canvas of root.querySelectorAll(
    "canvas[data-character],canvas[data-mystery]",
  )) {
    const c = canvas.getContext("2d");
    const mystery = canvas.hasAttribute("data-mystery");
    const element = mystery
      ? CHARACTERS[Number(canvas.dataset.mystery)]
      : canvas.dataset.character;
    if (!byElement[element]?.loaded) continue;
    const frame = Number(canvas.dataset.view || 0);
    const spec = frames[element];
    // Fire weapon previews use the actual attack key drawn by paintFrame,
    // including its wider magic and below-anchor extent.
    const f = element === "fire"
      ? approvedFire.fire.frames[[0, 20, 40, 14, 34, 54][frame]]
      : spec.frames[frame];
    const referenceHeight = f.height || spec.height;
    // Fit the shared world-space effect bounds as well as the sprite. Fixed
    // pixel padding clipped halos when the same preview grew to showcase size.
    const unit = referenceHeight / (64 * characterScale(element));
    // Match the renderer's resting body offset. Air-bearing forms hover;
    // their ground halo must not move up to their floating feet.
    const bodyOffset = recipe(element).includes("air") ? -8 : 6;
    const aura = !!canvas.dataset.aura || !!canvas.dataset.cosmeticPreview,
      attack = !!canvas.dataset.attack || !!canvas.dataset.cosmeticPreview;
    const left = Math.max(f.anchorX, aura ? 35 * unit : 0);
    const right = Math.max(
      f.w - f.anchorX,
      aura ? 35 * unit : 0,
      attack ? 70 * unit : 0,
    );
    const bottom = Math.max(
      element === "fire" ? f.h - f.anchorY : 0,
      aura ? (24 - bodyOffset) * unit : 0,
      attack ? (12 - bodyOffset) * unit : 0,
    );
    const top = Math.max(referenceHeight, attack ? 64 * unit : 0);
    const scale = Math.min(
      (canvas.height - 10) / (top + bottom),
      (canvas.width - 6) / (left + right),
    );
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(
      (canvas.width - (left + right) * scale) / 2 + left * scale,
      canvas.height - 5 - bottom * scale,
    );
    if (canvas.dataset.aura) {
      // Aura uses identical world geometry and scale to the character in battle.
      c.save();
      c.scale(scale * unit, scale * unit);
      drawCosmeticAura(c, canvas.dataset.aura, 0, -bodyOffset);
      c.restore();
    }
    paintFrame(c, element, frame, false, scale * referenceHeight, false, 0,
      {...Object.fromEntries(["outfit", "skin", "hair", "weapon"].map(slot => [slot, canvas.dataset[slot]])), ...portraitEquipment(canvas)});
    if (canvas.dataset.attack) {
      c.save();
      c.scale(scale * unit, scale * unit);
      c.translate(0, -bodyOffset);
      drawCharacterStrike(c, {
        element,
        fx: 1,
        fy: 0,
        swing: 0.06,
        cosmetics: { attack: canvas.dataset.attack },
      });
      c.restore();
    }
    c.restore();
    if (mystery) {
      c.save();
      c.globalCompositeOperation = "source-in";
      c.fillStyle = "#030c10";
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.restore();
    }
  }
}

export function applyPortraitCosmetics(root, equipped = {}) {
  for (const canvas of root.querySelectorAll(".setup-champion canvas")) {
    canvas.dataset.materialColors = JSON.stringify(equipped);
    for (const slot of ["outfit", "skin", "hair", "weapon"]) canvas.dataset[slot] = equipped[slot] || "";
    canvas.dataset.aura = cosmeticTone(equipped.aura) || "";
    canvas.dataset.attack = cosmeticTone(equipped.attack)
      ? equipped.attack
      : "";
  }
  paintPortraits(root);
}

export function portraitMarkup(element, view = 0) {
  return `<canvas class="character-portrait" data-character="${element}" data-view="${view}" width="96" height="96" aria-hidden="true"></canvas>`;
}

function drawCharacterStrikeBase(c, a) {
  if (a.monsterKind) return true;
  if (!CHARACTERS.includes(a.element)) return false;
  if (a.clash > 0) return true;
  const style = weaponStyle(a.element);
  if (a.swing <= 0 || a.swing > 0.11) return true;
  const p = Math.min(1, (0.11 - a.swing) / 0.11);
  const angle = Math.atan2(a.fy, a.fx);
  c.save();
  c.translate(0, -26);
  c.rotate(angle);
  c.globalAlpha *= 1 - p * 0.8;
  c.lineCap = "square";
  const arc = (color, width, radius, start, end) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, radius, start, end);
    c.stroke();
  };
  if (style === "water") {
    arc("#148cd5", 6, 38 + p * 12, -0.55, 0.65);
    arc("#9ffaff", 2, 42 + p * 12, -0.5, 0.55);
    c.fillStyle = "#c0ffff";
    for (let i = 0; i < 4; i++)
      c.fillRect(40 + p * 18 - i * 2, -17 + i * 10, 3, 3);
  } else if (style === "abyssal") {
    for (let i = -1; i <= 1; i++) {
      c.strokeStyle = i === 0 ? "#cbfaff" : "#51bcdd";
      c.lineWidth = i === 0 ? 2 : 3;
      c.beginPath();
      c.moveTo(25, i * 9 - 10);
      c.quadraticCurveTo(42 + p * 10, i * 9 - 4, 48 + p * 9, i * 9 + 8);
      c.stroke();
    }
  } else if (style === "dark" || style === "ice") {
    for (const sign of [-1, 1]) {
      c.strokeStyle =
        style === "ice"
          ? sign < 0
            ? "#77dfff"
            : "#e6fcff"
          : sign < 0
            ? "#9ca9cf"
            : "#f1f4ff";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(24, sign * 18);
      c.lineTo(52 + p * 5, -sign * 16);
      c.stroke();
    }
  } else if (style === "fire") {
    c.translate(p * 9, 0);
    c.fillStyle = "#f34b17";
    c.beginPath();
    for (const [i, point] of [
      [26, 4],
      [35, -4],
      [43, -11],
      [42, -3],
      [55, -1],
      [48, 5],
      [54, 10],
      [41, 9],
      [37, 14],
      [34, 8],
    ].entries()) {
      if (i === 0) c.moveTo(...point);
      else c.lineTo(...point);
    }
    c.closePath();
    c.fill();
    c.fillStyle = "#ffb92c";
    c.fillRect(34, -2, 10, 9);
    c.fillStyle = "#fff5ae";
    c.fillRect(40, 0, 5, 4);
    c.fillStyle = "#ffcf5e";
    for (let i = 0; i < 3; i++) c.fillRect(48 + p * 15, -14 + i * 13, 3, 3);
  } else if (style === "air") {
    arc("#5edbe5", 4, 34 + p * 17, -0.75, 0.7);
    arc("#f4ffff", 2, 40 + p * 15, -0.6, 0.55);
    arc("#a0faff", 1, 47 + p * 12, -0.3, 0.3);
  } else if (style === "earth") {
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "#b5a46a" : "#654b2e";
      const size = 7 - i;
      c.fillRect(33 + p * (14 + i * 3), (i - 2) * (5 + p * 5), size, size);
    }
    for (let i = -1; i <= 1; i++) {
      c.strokeStyle = "#f1e3b4";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(27, i * 7);
      c.lineTo(49 + p * 7, i * 7 + 3);
      c.stroke();
    }
  } else {
    c.strokeStyle = "#ffe6a0";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(19, 0);
    c.lineTo(57 + p * 3, 0);
    c.stroke();
    c.fillStyle = "#ffffff";
    c.fillRect(53 + p * 3, -6, 2, 13);
    c.fillRect(48 + p * 3, -1, 12, 2);
  }
  c.restore();
  return true;
}

export function weaponStyle(element) {
  return (
    {
      mud: "earth",
      spirit: "light",
      mirror: "light",
      sun: "light",
      blaze: "fire",
      cloud: "water",
      smoke: "dark",
      gravity: "earth",
      apparition: "dark",
      demonic: "dark",
      divine: "light",
      "multi-dimensional": "dark",
      lightning: "light",
      invincible: "earth",
      phoenix: "light",
      terraformer: "earth",
      sanctuary: "light",
    }[element] || element
  );
}

let trailBuffer;
export function drawCharacterStrike(c, a) {
  const tone = cosmeticTone(a.cosmetics?.attack);
  if (!tone || typeof document === "undefined")
    return drawCharacterStrikeBase(c, a);
  trailBuffer ||= document.createElement("canvas");
  if (trailBuffer.width !== 224) trailBuffer.width = trailBuffer.height = 224;
  const ctx = trailBuffer.getContext("2d");
  ctx.clearRect(0, 0, 224, 224);
  ctx.save();
  ctx.translate(112, 112);
  const drawn = drawCharacterStrikeBase(ctx, a);
  ctx.restore();
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = COSMETIC_COLORS[tone];
  ctx.fillRect(0, 0, 224, 224);
  ctx.globalCompositeOperation = "source-over";
  c.drawImage(trailBuffer, -112, -112);
  return drawn;
}

fireMasksReady.then(() => { if (typeof document !== "undefined") paintPortraits(); });

if (typeof document !== "undefined") document.addEventListener("fusion-materials-ready", () => paintPortraits());
