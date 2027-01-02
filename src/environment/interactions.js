import {
  ELEMENTAL_COLORS,
  colorSlot,
  regionSlots,
} from "../elemental-colors.js";
import { FIRE_COSMETICS } from "../fire-cosmetics.js";

const dyes = new Map(
  [...ELEMENTAL_COLORS, ...FIRE_COSMETICS].map((item) => [item.id, item.color]),
);
// Base light, motes, and the equipped material that tints both.
export const accents = {
  light: ["#ffdd76", "glint", "trim"],
  dark: ["#281348", "wisp", "garb"],
  water: ["#5bdaff", "drop", "skin"],
  air: ["#dbffff", "wind", "jewels"],
  earth: ["#eab477", "stone", "skin"],
  fire: ["#ff7838", "ember", "outfit"],
  ice: ["#adf4ff", "crystal", "frost"],
  mud: ["#946044", "mud", "skin"],
  spirit: ["#c6ffef", "wisp", "power"],
  mirror: ["#fffbea", "glint", "armor"],
  sun: ["#ffda65", "ember", "radiance"],
  blaze: ["#ff7026", "ember", "heat"],
  cloud: ["#f1faff", "wisp", "skin"],
  smoke: ["#635e73", "wisp", "darkness"],
  gravity: ["#b789ee", "stone", "crystal"],
  apparition: ["#83ffed", "wisp", "armor"],
  abyssal: ["#32d7ff", "glint", "power"],
  demonic: ["#fc334d", "ember", "heat"],
  divine: ["#ffde96", "glint", "radiance"],
  "multi-dimensional": ["#c77aff", "wind", "power"],
  lightning: ["#fff894", "arc", "power"],
  invincible: ["#ffde96", "stone", "armor"],
  phoenix: ["#ff9c48", "feather", "heat"],
  terraformer: ["#93f195", "stone", "aura"],
  sanctuary: ["#77ffbd", "drop", "skin"],
};
const slots = Object.fromEntries(
  Object.entries(accents).map(([key, [, , region]]) => [
    key,
    key === "fire" ? region : colorSlot(key, region),
  ]),
);
// Cache by equipped dye IDs, not by the lifetime of the snapshot object.
// A form can use up to four materials. No per-frame palette arrays.
const dyeSlots = Object.fromEntries(
  Object.keys(accents).map((element) => [
    element,
    element === "fire" ? ["outfit", "skin"] : regionSlots(element),
  ]),
);
export function paletteChanged(slot, a) {
  const keys = dyeSlots[a.element];
  if (!keys) return true;
  let changed = false;
  for (let i = 0; i < keys.length; i++) {
    const id = a.cosmetics?.[keys[i]];
    if (id !== slot.dyes[i]) {
      slot.dyes[i] = id;
      changed = true;
    }
  }
  return changed;
}
export function lightColor(a) {
  return dyes.get(a.cosmetics?.[slots[a.element]]) || accents[a.element]?.[0];
}
// Analytic, actor-relative particles stop immediately when the actor is concealed.
// No retained position history across teleports, deaths, respawns or network IDs.
export function interaction(env, c, a, time, speed, y, wet) {
  const profile = accents[a.element];
  if (!profile || a.monsterKind) return;
  const color = lightColor(a),
    kind = profile[1];
  const moving = speed > 20;
  const t = time + (a.id?.length || 0) * 0.37;
  c.save();
  c.translate(a.x, a.y + y);
  if (env.options.dynamicLighting) {
    const width = wet ? 116 : 92;
    c.globalAlpha = env.level === 0 ? 0.12 : wet ? 0.43 : 0.31;
    c.drawImage(env.stamp(color), -width / 2, -22, width, 43);
  }
  if (!env.options.particles || !env.level || env.reduced) {
    c.restore();
    return;
  }
  c.fillStyle = color;
  c.strokeStyle = color;
  if (kind === "drop" && !wet) env.ripple(c, 0, 0, t * 0.94, speed);
  if (
    moving &&
    !wet &&
    (kind === "mud" ||
      kind === "crystal" ||
      env.kind === "garden" ||
      env.kind === "evergreen")
  ) {
    c.fillStyle = kind === "mud" || kind === "crystal" ? color : "#caec78";
    for (let j = 0; j < 3; j++) {
      const p = (t * 2 + j / 3) % 1;
      c.globalAlpha = 0.45 * (1 - p);
      c.fillRect(
        (-a.vx / speed) * p * 33 + (j % 2 ? 6 : -6),
        (-a.vy / speed) * p * 33,
        kind === "mud" ? 7 : 3,
        2.4,
      );
    }
    c.fillStyle = color;
  }
  if (
    kind === "stone" &&
    a.element !== "gravity" &&
    !moving &&
    !a.spawnFlash &&
    !a.teleportArrival
  ) {
    c.restore();
    return;
  }
  const count = env.level === 2 ? 5 : 2;
  for (let i = 0; i < count; i++) {
    const p = (t * (kind === "ember" ? 1.38 : 0.85) + i / count) % 1;
    const x =
      Math.cos(t * 1.35 + 2.4 * i) * (16 + p * 12) -
      (moving ? (a.vx / speed) * p * 11 : 0);
    const h = kind === "stone" && a.element !== "gravity" ? 10 : 35;
    const dy =
      kind === "drop" || h === 10 ? -h * 0.55 * Math.sin(p * Math.PI) : -p * h;
    c.globalAlpha = Math.sin(p * Math.PI) * 0.8;
    switch (kind) {
      case "wind":
        c.lineWidth = 1.1;
        c.beginPath();
        c.ellipse(0, dy, 26, 6, 0, p * 6, p * 6 + 1.6);
        c.stroke();
        break;
      case "wisp":
        c.globalAlpha *= 0.28;
        c.drawImage(env.stamp(color), x - 9, dy - 8, 23, 16);
        break;
      case "glint":
      case "crystal":
        c.fillRect(x - 3, dy, 7, 1);
        c.fillRect(x, dy - 3, 1, 7);
        break;
      case "arc":
        if (p < 0.46) {
          c.beginPath();
          c.moveTo(x, dy);
          c.lineTo(x + 4, dy - 5);
          c.lineTo(x, dy - 6);
          c.lineTo(x + 7, dy - 11);
          c.stroke();
        }
        break;
      case "feather":
        c.beginPath();
        c.ellipse(x, dy, 1.5, 5, p * 3, 0, Math.PI * 2);
        c.fill();
        break;
      default:
        c.fillRect(x, dy, 2.2, kind === "ember" ? 3.6 : 2.1);
    }
  }
  c.restore();
}
