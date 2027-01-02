import { finishFloor } from "./environment/lighting.js";
import { Environment, visibleToViewer } from "./environment/scene.js";
import { graphicsSettings } from "./environment/quality.js";
import { loaded } from "./environment/materials.js";
import { drawFireball, drawWaterBurst } from "./projectile-effects.js";
import { drawSonicBoom, drawTornado } from "./wind-effects.js";
import { drawReflectBeam } from "./ability-effects.js";
import {
  drawContactBurn,
  drawFlameTrail,
  drawHeatwave,
} from "./heat-effects.js";
import { drawCosmeticAura } from "./cosmetic-effects.js";
import { approvedAnimationFrame } from "./approved-animation.js";
import { drawZombies } from "./zombies.js";
import { drawEventObjects } from "./event-render.js";
import { clearAllyHealth } from "./battle-awareness.js";
import {
  drawMantleImpact,
  drawVoidMantle,
  drawDrainGlow,
  drawIcicle,
} from "./ice-effects.js";
import { drawStoneShell, drawEmptyPrison } from "./stone-prison.js";
import { drawDungeon } from "./dungeon-render.js";
import { drawTempleTraps } from "./temple-map-render.js";
import { drawSkykeepChasms } from "./skykeep-map-render.js";
import { drawWaveGuidance } from "./wave-map-render.js";
import { drawWarSupplies } from "./war-render.js";
import {
  paintBattleMap,
  drawBattleAmbience,
  drawBattleMinimap,
  floorPath,
} from "./battle-maps-render.js";
import { paintCorruptionMap, drawMazeMap } from "./corruption-map-render.js";
import { cameraView } from "./camera.js";
import { inWorld, visibility, viewerVisibility } from "./combat.js";
import {
  hasApprovedAnimation,
  drawCharacter,
  drawDivineOutlineBody,
  drawFallenCharacter,
  drawCharacterStrike,
  characterPose,
  characterScale,
} from "./characters.js";
import {
  drawTerrain,
  immersionFor,
  drawWaterline,
  drawReflectShield,
  drawClashes,
  distortGravity,
  drawCue,
  drawPortal,
  drawSmoke,
  drawAurora,
} from "./battle-effects.js";
const PALETTE = {
  light: "#f5edcf",
  dark: "#25232e",
  water: "#367ac9",
  air: "#76d6d8",
  earth: "#92633f",
  fire: "#ca493a",
};
// Room for enlarged level-III wings, capes and recoil when compositing status tints.
const BODY_BUFFER = 224,
  BODY_CENTER = 112,
  BODY_BASELINE = 180;
export function fighterColor(a) {
  if (a.element === "ice") return "#89d8ee";
  if (a.element === "abyssal") return "#8e90d4";
  if (a.monsterKind)
    return { alligator: "#609e8a", snake: "#8a6bbe", wolf: "#9caeba" }[
      a.monsterKind
    ];
  if (["earth", "water", "light"].every((p) => a.parts.includes(p)))
    return "#66c989";
  if (["fire", "air", "light"].every((p) => a.parts.includes(p)))
    return "#ffbe69";
  if (["earth", "air", "dark"].every((p) => a.parts.includes(p)))
    return "#8d84ab";
  if (
    a.parts.length === 2 &&
    a.parts.includes("dark") &&
    a.parts.includes("earth")
  )
    return "#9254ce";
  const colors = a.parts.map((e) => PALETTE[e] || "#c4ab77");
  const channels = colors.map((c) =>
    [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)),
  );
  return (
    "#" +
    [0, 1, 2]
      .map((i) =>
        Math.round(channels.reduce((s, c) => s + c[i], 0) / channels.length)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function shade(hex, factor) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * factor))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
// Only the atlas-backed, non-transition poses can share an exact silhouette.
// A new frame, flip, form or equipped palette invalidates its small mirror.
function reflectionFrame(a, t) {
  if (
    !hasApprovedAnimation(a.element) ||
    a.blink ||
    a.teleportArrival > 0 ||
    a.spawnFlash > 0
  )
    return null;
  const pose = characterPose(a);
  return approvedAnimationFrame(a, pose, t) * 2 + Number(!!pose.flip);
}
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.visibilityStates = new WeakMap();
    this.ctx = canvas.getContext("2d");
    this.background = document.createElement("canvas");
    this.distortion = document.createElement("canvas");
    this.bodySprite = document.createElement("canvas");
    this.bodySprite.width = this.bodySprite.height = BODY_BUFFER;
    this.outlineSprite = document.createElement("canvas");
    this.outlineEdge = document.createElement("canvas");
    for (const c of [this.outlineSprite, this.outlineEdge]) {
      c.width = BODY_BUFFER * 2;
      c.height = BODY_BUFFER * 2;
    }
    this.environment = new Environment(reflectionFrame);
    this.graphics = graphicsSettings();
  }
  makeBackground() {
    this.background.width = 2048;
    this.background.height = 1360;
    const c = this.background.getContext("2d");
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = "#26332e";
    c.fillRect(0, 0, 1024, 680);
    let seed = 271;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    // Ancient grandstands, laid in three concentric tiers.
    c.fillStyle = "#182921";
    c.fillRect(45, 75, 934, 554);
    for (let tier = 0; tier < 4; tier++) {
      const x = 60 + tier * 17,
        y = 82 + tier * 19,
        w = 904 - tier * 34,
        h = 530 - tier * 38;
      c.fillStyle = ["#465344", "#5d6249", "#707151", "#747455"][tier];
      c.fillRect(x, y, w, h);
      c.fillStyle = "#25392e";
      c.fillRect(x + 8, y + 8, w - 16, h - 16);
      c.strokeStyle = "#172d25";
      c.lineWidth = 2;
      for (let k = x; k < x + w; k += 38) {
        c.beginPath();
        c.moveTo(k, y);
        c.lineTo(k, y + 8);
        c.moveTo(k, y + h - 8);
        c.lineTo(k, y + h);
        c.stroke();
      }
      for (let k = y; k < y + h; k += 32) {
        c.beginPath();
        c.moveTo(x, k);
        c.lineTo(x + 8, k);
        c.moveTo(x + w - 8, k);
        c.lineTo(x + w, k);
        c.stroke();
      }
    }
    c.fillStyle = "#8c8962";
    c.fillRect(129, 162, 766, 411);
    c.fillStyle = "#aaa175";
    c.fillRect(137, 170, 750, 395);
    for (let y = 171; y < 565; y += 35) {
      for (let x = 138; x < 885; x += 42) {
        c.fillStyle = ["#a19a70", "#a69e74", "#a9a077", "#a39c73", "#ada37a"][
          Math.floor(rand() * 5)
        ];
        c.fillRect(x, y, 40, 33);
        c.fillStyle = "#c3b88a44";
        c.fillRect(x, y, 40, 2);
        c.fillStyle = "#777d5a77";
        c.fillRect(x + 40, y, 2, 35);
        for (let j = 0; j < 6; j++) {
          c.fillStyle = rand() > 0.5 ? "#c8bd8c55" : "#757d5944";
          c.fillRect(x + rand() * 36, y + rand() * 30, 2, 2);
        }
      }
    }
    // Worn circular combat seal.
    c.save();
    c.translate(512, 365);
    c.strokeStyle = "#c4b88566";
    c.lineWidth = 3;
    for (const r of [106, 119, 146]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.strokeStyle = "#757c5d55";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      c.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
    }
    c.stroke();
    c.beginPath();
    c.moveTo(0, -82);
    c.lineTo(72, 42);
    c.lineTo(-72, 42);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(0, 82);
    c.lineTo(72, -42);
    c.lineTo(-72, -42);
    c.closePath();
    c.stroke();
    c.restore();
    // Recessed entrances.
    for (const x of [462]) {
      c.fillStyle = "#1f3029";
      c.fillRect(x, 80, 100, 91);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 ? "#59634b" : "#424f3c";
        c.fillRect(x, 95 + i * 14, 100, 6);
      }
      c.fillStyle = "#b1a471";
      c.fillRect(x - 8, 153, 116, 9);
      c.fillStyle = "#263a2c";
      c.fillRect(x, 572, 100, 55);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = "#657056";
        c.fillRect(x, 575 + i * 14, 100, 7);
      }
    }
    // Corner columns and hanging banners.
    for (const [x, y] of [
      [151, 195],
      [871, 195],
      [151, 548],
      [871, 548],
    ]) {
      c.fillStyle = "#182b2466";
      c.beginPath();
      c.ellipse(x + 8, y + 8, 28, 15, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#5a6347";
      c.fillRect(x - 20, y - 28, 40, 26);
      c.fillStyle = "#96936b";
      c.fillRect(x - 15, y - 57, 30, 36);
      c.fillStyle = "#b4aa7c";
      c.fillRect(x - 22, y - 62, 44, 12);
      c.fillStyle = "#6d7653";
      c.fillRect(x - 19, y - 48, 38, 6);
      c.fillStyle = "#c0b784";
      c.fillRect(x - 22, y - 64, 44, 4);
      c.fillStyle = "#747b56";
      c.fillRect(x - 20, y - 17, 40, 8);
      c.fillStyle = "#aaa478";
      c.fillRect(x - 24, y - 10, 48, 8);
    }
    for (const x of [274, 750]) {
      c.fillStyle = "#182d25";
      c.fillRect(x - 23, 89, 46, 60);
      c.fillStyle = "#56684b";
      c.fillRect(x - 19, 89, 38, 46);
      c.beginPath();
      c.moveTo(x - 19, 135);
      c.lineTo(x, 150);
      c.lineTo(x + 19, 135);
      c.fill();
      c.fillStyle = "#c0ae70";
      c.fillRect(x - 24, 86, 48, 4);
      c.strokeStyle = "#b3a16c";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 102);
      c.lineTo(x + 9, 119);
      c.lineTo(x, 133);
      c.lineTo(x - 9, 119);
      c.closePath();
      c.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const x = 65 + rand() * 900,
        y = rand() > 0.5 ? 80 + rand() * 48 : 590 + rand() * 35;
      c.fillStyle = rand() > 0.5 ? "#243d2b" : "#3f5639";
      c.fillRect(x, y, 4 + rand() * 7, 3 + rand() * 8);
    }
    for (let i = 0; i < 35; i++) {
      const x = rand() > 0.5 ? 92 : 926,
        y = 170 + rand() * 380;
      c.fillStyle = "#344f35";
      c.fillRect(x, y, 9, 4);
    }
    c.fillStyle = "#172b2377";
    c.fillRect(0, 0, 1024, 66);
    c.fillRect(0, 636, 1024, 44);
    finishFloor(c, null, floorPath);
  }
  characterBody(c, a, time) {
    if (!(a.blind > 0) && !(a.venomTint > 0) && !(a.drained > 0))
      return drawCharacter(c, a, time);
    // Canvas compositing works in iOS WebViews without Canvas.filter support.
    const sprite = this.bodySprite,
      sc = sprite.getContext("2d");
    sc.clearRect(0, 0, BODY_BUFFER, BODY_BUFFER);
    sc.save();
    sc.translate(BODY_CENTER, BODY_BASELINE);
    const drawn = drawCharacter(sc, a, time);
    sc.restore();
    sc.globalCompositeOperation = "source-atop";
    if (a.blind > 0) {
      sc.fillStyle = "rgba(0,0,0,0.65)";
      sc.fillRect(0, 0, BODY_BUFFER, BODY_BUFFER);
    }
    if (a.venomTint > 0) {
      sc.fillStyle = `rgba(142,65,201,${0.48 + Math.sin(time * 16) * 0.08})`;
      sc.fillRect(0, 0, BODY_BUFFER, BODY_BUFFER);
    }
    if (a.drained > 0) {
      sc.fillStyle = "rgba(15,9,35,0.6)";
      sc.fillRect(0, 0, BODY_BUFFER, BODY_BUFFER);
    }
    sc.globalCompositeOperation = "source-over";
    c.drawImage(sprite, -BODY_CENTER, -BODY_BASELINE);
    return drawn;
  }
  outline(c, a, time) {
    const sprite = this.outlineSprite,
      edge = this.outlineEdge,
      size = BODY_BUFFER * 2;
    const pose = characterPose(a);
    const key = [
      a.element,
      hasApprovedAnimation(a.element)
        ? approvedAnimationFrame(a, pose, time)
        : null,
      pose.facing,
      pose.flip,
      pose.flyingMoving,
      pose.flightFrame,
      pose.frame,
      pose.hurtFrame,
      pose.castFrame,
    ].join(":");
    if (this.outlineKey !== key) {
      const sc = sprite.getContext("2d", { willReadFrequently: true }),
        ec = edge.getContext("2d");
      sc.clearRect(0, 0, size, size);
      sc.save();
      sc.scale(2, 2);
      sc.translate(BODY_CENTER, BODY_BASELINE);
      const loaded =
        a.element === "divine"
          ? drawDivineOutlineBody(sc, a, time)
          : drawCharacter(sc, a, time);
      sc.restore();
      if (!loaded) return;
      this.outlineKey = key;
      const mask = sc.getImageData(0, 0, size, size);
      for (let i = 3; i < mask.data.length; i += 4)
        mask.data[i] = mask.data[i] > 150 ? 255 : 0;
      sc.putImageData(mask, 0, 0);
      ec.clearRect(0, 0, size, size);
      ec.globalCompositeOperation = "source-over";
      for (const [x, y] of [
        [-2, 0],
        [2, 0],
        [0, -2],
        [0, 2],
        [-1.4, -1.4],
        [1.4, -1.4],
        [-1.4, 1.4],
        [1.4, 1.4],
      ])
        ec.drawImage(sprite, x, y);
      ec.globalCompositeOperation = "destination-out";
      ec.drawImage(sprite, 0, 0);
      ec.globalCompositeOperation = "source-in";
      ec.fillStyle = "#eafff8";
      ec.fillRect(0, 0, size, size);
      ec.globalCompositeOperation = "source-over";
    }
    c.save();
    c.shadowColor = "#c9fff0aa";
    c.shadowBlur = 4;
    const bob = a.parts.includes("air")
      ? Math.sin(time * 3) * 2 - 8
      : a.element === "light"
        ? 6
        : 0;
    c.drawImage(
      edge,
      0,
      0,
      size,
      size,
      a.x - BODY_CENTER,
      a.y - BODY_BASELINE + bob,
      BODY_BUFFER,
      BODY_BUFFER,
    );
    c.restore();
  }
  avatar(
    c,
    a,
    time,
    immersion = 0,
    showHealth = true,
    viewer = { id: "player", team: 0 },
    groundedEffects = true,
  ) {
    const scale = 2.35;
    const flying = a.parts.includes("air");
    const pose = characterPose(a);
    const walking = pose.groundedMoving;
    const step = walking ? Math.sin(time * 12) * 2 : 0;
    // Grounded soles meet the shadow during contact; only airborne bodies hover.
    const bob = flying
      ? Math.sin(time * 3) * 2 - 8
      : pose.dashing
        ? 0
        : 6 - (walking && !hasApprovedAnimation(a.element) ? pose.bob : 0);
    const color = a.blind > 0 ? shade(fighterColor(a), 0.35) : fighterColor(a);
    c.save();
    c.translate(a.x, a.y);
    if (!immersion && groundedEffects)
      this.environment.shadow(
        c,
        characterScale(a.element),
        flying || this.environment.kind === "turnpike",
        a,
        time,
      );
    if (a.parts.length >= 3) {
      c.shadowColor = color;
      c.shadowBlur = 22;
      c.fillStyle = color + "45";
      c.beginPath();
      c.arc(0, -14, 28, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }
    if (a.id === viewer.id) {
      c.strokeStyle = "#e6d39699";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, 7, 24, 9, 0, 0, Math.PI * 2);
      c.stroke();
    }
    drawReflectShield(c, a, time, false);
    c.translate(0, bob);
    c.save();
    if (immersion) {
      c.beginPath();
      c.rect(-110, -160, 220, 160 - immersion - bob);
      c.clip();
    }
    // Directional exposure samples share the current pose and dyed atlas.
    // Keep the foreground sharp. Gust and team Tailwind both set boost.
    const exposureTime = Math.max(
      a.boost || 0,
      a.burst || 0,
      a.teleportArrival || 0,
    );
    if (
      groundedEffects &&
      this.environment.trails &&
      exposureTime > 0 &&
      a.alive &&
      !a.victory
    ) {
      const speed = Math.hypot(a.vx, a.vy);
      const dx = speed > 1 ? a.vx / speed : a.fx;
      const dy = speed > 1 ? a.vy / speed : a.fy;
      const exposure = Math.min(1, exposureTime * 5);
      const length = exposure * (5 + Math.min(16, speed * 0.055));
      const opacity = c.globalAlpha;
      for (let i = 3; i > 0; i--) {
        c.save();
        c.translate((-dx * length * i) / 3, (-dy * length * i) / 3);
        c.globalAlpha = opacity * exposure * (4 - i) * 0.075;
        this.characterBody(c, a, time);
        c.restore();
      }
    }
    if (!this.characterBody(c, a, time)) {
      c.scale(scale, scale);
      const px = (x, y, w, h, fill) => {
        c.fillStyle = fill;
        c.fillRect(Math.round(x), Math.round(y), w, h);
      };
      // Original, compact hooded knight silhouette: cape, tunic, boots, face and blade.
      px(-7, -20, 14, 16, "#25302b");
      px(-8, -16, 16, 13, shade(color, 0.6));
      px(-9, -9, 18, 7, shade(color, 0.68));
      px(-7, -17, 3, 13, color);
      px(4, -17, 3, 13, shade(color, 0.85));
      px(-6, -21, 12, 8, shade(color, 0.7));
      px(-5, -23, 10, 3, color);
      px(-6, -21, 12, 4, color);
      px(-4, -19, 8, 5, "#262c28");
      px(-3, -19, 6, 4, "#d2b383");
      px(a.fx < -0.3 ? -3 : 1, -18, 2, 1, "#242b27");
      px(-4, -14, 8, 10, color);
      px(-4, -14, 8, 2, shade(color, 1.24));
      px(-6, -13, 2, 7, shade(color, 0.9));
      px(4, -13, 2, 7, shade(color, 0.85));
      px(-4, -6, 8, 2, shade(color, 0.48));
      px(-1, -6, 2, 2, "#d8c38a");
      px(-4, -4, 3, 4 + Math.round(step / 2), "#31362d");
      px(1, -4, 3, 4 - Math.round(step / 2), "#31362d");
      px(-5, Math.round(step / 2), 4, 2, "#222d27");
      px(1, -Math.round(step / 2), 4, 2, "#222d27");
      if (a.fy < -0.6) {
        px(-5, -19, 10, 5, color);
        px(-4, -14, 8, 10, shade(color, 0.9));
        px(-1, -20, 2, 15, shade(color, 1.13));
      }
      const side = a.fx < 0 ? -1 : 1;
      px(side > 0 ? 7 : -8, -13, 2, 10, "#c8cbbb");
      px(side > 0 ? 5 : -10, -6, 6, 2, "#ba9d61");
      px(side > 0 ? 7 : -8, -4, 2, 3, "#4b4030");
      if (a.parts.length === 2) {
        px(-4, -22, 2, 1, "#fff5d4");
        px(-3, -23, 1, 3, "#fff5d4");
        px(3, -12, 1, 3, "#fff5d4");
      }
      if (a.flash > 0) {
        c.save();
        c.globalAlpha *= 0.65;
        px(-5, -22, 10, 20, "#fff3d1");
        c.restore();
      }
    }
    c.restore();
    c.restore();
    c.save();
    c.translate(a.x, a.y);
    drawReflectShield(c, a, time, true);
    drawDrainGlow(c, a, time);
    if (a.shield || a.prisonHp > 0) {
      const rise = a.prisonHp > 0 ? 1 : Math.min(1, a.shieldTime / 0.16);
      if (a.shield && a.shieldKind === "void") drawVoidMantle(c, a, time);
      if (a.prisonHp > 0 || a.shieldKind !== "void") drawStoneShell(c, rise);
      c.fillStyle = "#24382b";
      c.fillRect(-29, 15, 58, 5);
      c.fillStyle = "#d4be8a";
      c.fillRect(
        -29,
        15,
        (58 * (a.prisonHp > 0 ? a.prisonHp : a.shieldHp)) / 65,
        5,
      );
    }
    if (a.dodge > 0) {
      c.strokeStyle = "#c3a3ed88";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, -12, 31, 36, 0, 0, Math.PI * 2);
      c.stroke();
    }
    if (a.charging) {
      const p = a.charge / 1.8;
      c.strokeStyle = "#efd48f";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -18, 31 + p * 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      c.stroke();
      for (let j = 0; j < 4; j++) {
        const angle = time * 4 + (j * Math.PI) / 2;
        c.fillStyle = "#f3dc9b";
        c.fillRect(
          Math.cos(angle) * (30 + p * 8),
          Math.sin(angle) * (30 + p * 8) - 18,
          3,
          3,
        );
      }
    }
    if (a.swing > 0 && !a.clash && !drawCharacterStrike(c, a)) {
      const angle = Math.atan2(a.fy, a.fx);
      c.strokeStyle = "#fff0bc";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -12, 49, angle - 0.7, angle + 0.7);
      c.stroke();
      c.strokeStyle = "#e9bc6877";
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, -12, 42, angle - 0.5, angle + 0.5);
      c.stroke();
    }
    if (a.burn > 0 || a.fireHitUntil > time) {
      if (!a.burn) c.globalAlpha *= Math.min(1, (a.fireHitUntil - time) / 0.22);
      drawContactBurn(
        c,
        time,
        characterScale(a.element),
        immersion ? -immersion : bob,
      );
    }
    c.restore();
    if (showHealth) this.healthIndicator(c, a, viewer);
  }
  healthIndicator(c, a, viewer = { id: "player", team: 0 }) {
    c.save();
    c.translate(a.x, a.y);
    // Leave room above the taller crowns and Air's floating silhouette.
    c.translate(0, -10 - 64 * (characterScale(a.element) - 1));
    // The approved victory spear rises above the normal head silhouette.
    if (a.element === "light" && a.victory) c.translate(0, -20);
    const label = !a.echo && a.displayName;
    if (a.id !== viewer.id || label) {
      c.fillStyle = "#23332b";
      c.fillRect(-22, -70, 44, 5);
      c.fillStyle = a.team === viewer.team ? "#9cd3bd" : "#d88b70";
      c.fillRect(-22, -70, (44 * a.hp) / a.maxHp, 5);
      c.fillStyle = a.team === viewer.team ? "#b5dec8" : "#e4ad8b";
      c.font = "8px monospace";
      c.textAlign = "center";
      // Small diamonds identify spirits and echoes without status labels.
      if ((a.ghost || a.echo) && !label) {
        c.beginPath();
        c.moveTo(0, -82);
        c.lineTo(4, -78);
        c.lineTo(0, -74);
        c.lineTo(-4, -78);
        c.closePath();
        c.fill();
      }
    } else {
      c.fillStyle = "#f5dc99";
      c.beginPath();
      c.moveTo(-4, -77);
      c.lineTo(4, -77);
      c.lineTo(0, -72);
      c.fill();
    }
    if (label) {
      c.font = `600 ${Math.min(24, Math.max(14, 11 / (this.view?.scale || 1)))}px sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.lineJoin = "round";
      c.lineWidth = 3;
      c.strokeStyle = "#071c18";
      c.fillStyle =
        a.id === viewer.id
          ? "#ffe5a2"
          : a.team === viewer.team
            ? "#c5f1dc"
            : "#ffd0b5";
      let name = String(label).slice(0, 24);
      while (name.length > 3 && c.measureText(name).width > 172)
        name = name.slice(0, -2) + "…";
      c.strokeText(name, 0, -80);
      c.fillText(name, 0, -80);
    }
    c.restore();
  }
  characterOpacity(a, viewer, now) {
    const owner = a.id === viewer?.id && a.element === "divine" && !a.ghost;
    const target = a.victory
      ? 1
      : owner
        ? visibility(a) > 0
          ? 1
          : 0
        : viewerVisibility(a, viewer);
    let state = this.visibilityStates.get(a);
    if (!state) {
      state = { from: target, target, since: now };
      this.visibilityStates.set(a, state);
    }
    const p = Math.min(1, Math.max(0, (now - state.since) / 0.12));
    const alpha =
      state.from + (state.target - state.from) * p * p * (3 - 2 * p);
    if (target !== state.target) {
      state.from = alpha;
      state.target = target;
      state.since = now;
    }
    return alpha;
  }
  worldPoint(x, y) {
    const v = this.view || { scale: 1, tx: 0, ty: 0 };
    return { x: (x - v.tx) / v.scale, y: (y - v.ty) / v.scale };
  }
  releaseMap(leavingBattle = true) {
    if (leavingBattle) {
      this.environment.clear();
      this.background.width = this.background.height = 0;
      this.classicLoaded = undefined;
    }
    this.mazeSource = null;
    this.mazeBackground = null;
    this.floorView = null;
  }
  // Cache only the static floor. Overscan by a
  // short pan in each direction. All dynamic layers keep their original world
  // transform and the minimap, touch mapping and HUD stay in CSS coordinates.
  drawFloor(c, image, width, height) {
    const w = this.canvas.width,
      h = this.canvas.height;
    const pad = Math.min(160, Math.ceil(Math.min(w, h) / 4));
    // On low-density surfaces a fractional pan filters already-downsampled
    // blades and engravings twice. Give these caches extra samples, with a
    // strict pixel cap. High-density phone buffers stay at native resolution.
    const sampling = (w + 2 * pad) * (h + 2 * pad) <= 512 * 1024 ? 1.5 : 1;
    const cw = Math.ceil((w + 2 * pad) * sampling),
      ch = Math.ceil((h + 2 * pad) * sampling);
    // On very large displays prefer the direct path to a second large buffer.
    if (cw * ch > 3 * 1024 * 1024) {
      this.floorView = null;
      c.drawImage(image, 0, 0, width, height);
      return;
    }
    const { a, d, e, f } = c.getTransform();
    const floor = (this.floorView ??= {
      canvas: document.createElement("canvas"),
    });
    const cache = floor.canvas;
    if (
      floor.image !== image ||
      cache.width !== cw ||
      cache.height !== ch ||
      floor.sampling !== sampling ||
      floor.a !== a ||
      floor.d !== d ||
      Math.abs(e - floor.e) >= pad ||
      Math.abs(f - floor.f) >= pad
    ) {
      if (cache.width !== cw) cache.width = cw;
      if (cache.height !== ch) cache.height = ch;
      Object.assign(floor, { image, a, d, e, f, sampling });
      const ctx = cache.getContext("2d");
      ctx.resetTransform();
      ctx.clearRect(0, 0, cw, ch);
      ctx.scale(sampling, sampling);
      ctx.transform(a, 0, 0, d, e + pad, f + pad);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, width, height);
    }
    c.save();
    c.resetTransform();
    c.drawImage(
      cache,
      e - floor.e - pad,
      f - floor.f - pad,
      cw / sampling,
      ch / sampling,
    );
    c.restore();
  }
  draw(game, idle = false) {
    const c = this.ctx,
      w = this.canvas.clientWidth || 1024,
      h = this.canvas.clientHeight || 680;
    // Keep camera and touch coordinates in CSS pixels; only the backing store
    // grows on high-density displays. Cap at 2x to bound mobile fill cost.
    const density = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const width = Math.round(w * density),
      height = Math.round(h * density);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.pixelRatio = { x: width / w, y: height / h };
    c.setTransform(this.pixelRatio.x, 0, 0, this.pixelRatio.y, 0, 0);
    c.fillStyle = "#1a2c25";
    c.fillRect(0, 0, w, h);
    const root = document.getElementById("orientation-root");
    const view = cameraView(w, h, {
      portrait: root?.dataset.orientation === "portrait" && !game.finished,
      screenWidth: root?.clientWidth || w,
      screenHeight: root?.clientHeight || h,
      focus: game.spectatorFocus || game.player,
      focusViewport:
        !game.lobby && !game.finished ? this.canvas.battleLayout?.focus : null,
      spectating: !!game.spectatorFocus,
      map: game.map,
      overview: game.finished && !game.spectating,
    });
    const env = this.environment;
    env.begin(game, this.graphics, performance.now());
    if (
      this.graphics.shake &&
      !env.reduced &&
      !this.graphics.reducedFlash &&
      game.player.hitReact > 0 &&
      !game.spectatorFocus
    ) {
      const amount = Math.min(1.5, game.player.hitReact * 7);
      view.tx += Math.sin(game.time * 83) * amount;
      view.ty += Math.cos(game.time * 97) * amount;
    }
    const { scale, tx, ty } = view;
    // World bounds include sprite overhangs, names, trails and blur kernels.
    // Rendering alone is clipped; global effects and targeting remain intact.
    const outside = (a, pad) =>
      a.x + pad < -tx / scale ||
      a.y + pad < -ty / scale ||
      a.x - pad > (w - tx) / scale ||
      a.y - pad > (h - ty) / scale;
    this.view = view;
    c.save();
    c.translate(tx, ty);
    c.scale(scale, scale);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    if (game.map) {
      // Dungeon and Zombies share one immutable set of rooms. Gate and stage
      // changes are independent overlays. Reuse the raster on round resets.
      if (game.map.kind === "dungeon" && this.mazeSource?.kind === "dungeon")
        this.mazeSource = game.map;
      if (this.mazeSource !== game.map || this.mapLoaded !== loaded) {
        this.mapLoaded = loaded;
        this.mazeSource = game.map;
        this.mazeBackground = document.createElement("canvas");
        const backgroundScale =
          game.map.kind === "dungeon"
            ? 1.25
            : game.map.kind === "turnpike"
              ? 1.5
              : 2;
        this.mazeBackground.width = Math.ceil(game.map.width * backgroundScale);
        this.mazeBackground.height = Math.ceil(
          game.map.height * backgroundScale,
        );
        const backgroundContext = this.mazeBackground.getContext("2d");
        backgroundContext.scale(backgroundScale, backgroundScale);
        (game.map.kind === "corruption" ? paintCorruptionMap : paintBattleMap)(
          backgroundContext,
          game.map,
        );
        finishFloor(backgroundContext, game.map, floorPath);
      }
      this.drawFloor(c, this.mazeBackground, game.map.width, game.map.height);
    } else {
      if (this.mazeSource) this.releaseMap(false);
      if (this.classicLoaded !== loaded) {
        this.makeBackground();
        this.classicLoaded = loaded;
        this.floorView = null;
      }
      this.drawFloor(c, this.background, 1024, 680);
    }
    const t = idle ? performance.now() / 1000 : (game.visualTime ?? game.time);
    // Refract only the floor, before drawing objectives and other hazards.
    for (const field of game.hazards)
      if (field.kind === "heatwave" && inWorld(field))
        drawHeatwave(
          c,
          field,
          t,
          this.mazeBackground ?? this.background,
          game.map,
        );
    if (game.map) drawBattleAmbience(c, game.map, t);
    drawWaveGuidance(c, game, t);
    drawTerrain(c, game, t, env);
    env.air(c, game, t, view, w, h);
    if (game.map?.kind === "skykeep") drawSkykeepChasms(c, game.map);
    drawDungeon(c, game, t);
    drawZombies(c, game, t, view, w, h);
    drawWarSupplies(c, game, t);
    drawTempleTraps(c, game);
    for (const flag of game.flags) {
      const color = flag.team === game.player.team ? "#75d8f3" : "#f18e76";
      c.save();
      c.strokeStyle = color;
      c.fillStyle = color + "22";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(flag.home.x, flag.home.y, 34, 20, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(flag.home.x - 12, flag.home.y);
      c.lineTo(flag.home.x + 12, flag.home.y);
      c.moveTo(flag.home.x, flag.home.y - 8);
      c.lineTo(flag.home.x, flag.home.y + 8);
      c.stroke();

      const carrier = game.fighters.find((a) => a.id === flag.carrier);
      const x = (carrier?.x ?? flag.x) + (carrier ? 22 : 0),
        y = carrier?.y ?? flag.y;
      c.strokeStyle = "#eadfc3";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 66);
      c.stroke();
      const flutter = Math.sin(t * 8 + flag.team) * 4;
      c.fillStyle = color;
      c.shadowColor = color;
      c.shadowBlur = 9;
      c.beginPath();
      c.moveTo(x + 1, y - 65);
      c.lineTo(x + 30, y - 62 + flutter);
      c.lineTo(x + 25, y - 49 + flutter);
      c.lineTo(x + 1, y - 46);
      c.closePath();
      c.fill();
      c.restore();
    }
    for (const p of game.portals.portals) {
      const progress = Math.min(
        1,
        Math.max(0, 1 - (p.opensAt - game.time) / 0.5),
      );
      drawPortal(
        c,
        p,
        t,
        progress,
        false,
        game.portals
          .owned({ id: p.owner })
          .filter((q) => game.portals.active(q)).length,
      );
    }
    for (const a of game.fighters) {
      if (!a.alive || !inWorld(a) || !a.blink) continue;
      const p = a.blink;
      c.save();
      c.strokeStyle = "#e4c4ff";
      c.fillStyle = "#c599f044";
      c.lineWidth = 2;
      c.setLineDash([5, 4]);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(p.x, p.y, 22, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(p.x - 30, p.y);
      c.lineTo(p.x + 30, p.y);
      c.moveTo(p.x, p.y - 30);
      c.lineTo(p.x, p.y + 30);
      c.stroke();
      c.fillStyle = "#f1deff";
      c.font = "9px monospace";
      c.textAlign = "center";

      c.restore();
    }
    for (const token of game.visibleTokens()) {
      if (outside(token, 110)) continue;
      const color = fighterColor(token);
      c.save();
      const age = game.time - (token.bornAt ?? -10);
      const drop = age < 0.7 ? -30 * Math.pow(1 - age / 0.7, 2) : 0;
      c.translate(token.x, token.y - 9 + drop + Math.sin(t * 3) * 4);
      c.rotate(Math.PI / 4);
      c.shadowColor = color;
      c.shadowBlur = age < 1.2 ? 25 : 15;
      c.fillStyle = color;
      c.fillRect(-7, -7, 14, 14);
      c.strokeStyle = "#f5e4b9";
      c.lineWidth = 2;
      c.strokeRect(-7, -7, 14, 14);
      c.rotate(-Math.PI / 4);
      const shine =
        age < 1.2 ? 12 + Math.sin(age * 18) * 5 : 5 + Math.sin(t * 3) * 2;
      c.strokeStyle = "#fff4c5";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-shine, 0);
      c.lineTo(shine, 0);
      c.moveTo(0, -shine);
      c.lineTo(0, shine);
      c.stroke();
      c.restore();
      c.fillStyle = "#e4d7a1";
      c.font = "9px monospace";
      c.textAlign = "center";
    }
    const target = game.target(game.player);
    if (target && game.player.alive && inWorld(game.player)) {
      c.save();
      c.globalAlpha = visibility(target);
      c.strokeStyle = "#efd397";
      c.lineWidth = 2;
      const x = target.x,
        y = target.y - 22,
        s = 34;
      for (const [dx, dy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        c.beginPath();
        c.moveTo(x + dx * s, y + dy * (s - 9));
        c.lineTo(x + dx * s, y + dy * s);
        c.lineTo(x + dx * (s - 9), y + dy * s);
        c.stroke();
      }
      c.restore();
    }
    drawEventObjects(c, game, t);
    const visualTime = performance.now() / 1000;
    const bodies = [];
    for (const a of game.fighters) {
      if (
        (!a.alive && !a.ghost) ||
        !inWorld(a) ||
        outside(a, a.zombieEnemy ? 160 : 245)
      )
        continue;
      const alpha = a.ghost
        ? 0.38
        : this.characterOpacity(a, game.player, visualTime);
      if (
        alpha > 0 ||
        clearAllyHealth(a, game.player) ||
        (a.id === game.player.id && a.element === "divine")
      )
        bodies.push({ a, y: a.y, alpha });
    }
    for (const death of game.fallenAnimations || []) {
      if (!outside(death.fighter, 245))
        bodies.push({ death, y: death.fighter.y });
    }
    const canImmerse =
      env.flood ||
      game.hazards.some((h) => h.kind === "quicksand" && inWorld(h));
    // Composite reflections below every opaque sprite. Prefer the local fighter
    // when a crowded viewport exhausts the decorative budget.
    for (const body of bodies) {
      const a = body.a;
      if (!a) continue;
      body.immersion = !canImmerse || a.victory ? 0 : immersionFor(game, a);
      body.groundedEffects = visibleToViewer(game, a, body.alpha);
      if (body.groundedEffects && a === game.player)
        env.ground(c, game, a, t, body.immersion, drawCharacter);
    }
    bodies.sort((a, b) => a.y - b.y);
    for (const body of bodies)
      if (body.groundedEffects && !body.a.zombieEnemy && body.a !== game.player)
        env.ground(c, game, body.a, t, body.immersion, drawCharacter);
    for (const body of bodies) {
      if (body.death) {
        const death = body.death;
        c.save();
        c.translate(death.fighter.x, death.fighter.y);
        drawFallenCharacter(c, death, fighterColor(death.fighter));
        c.restore();
        continue;
      }
      const a = body.a;
      c.save();
      if (
        a.alive &&
        (a.cosmeticAura || (a === game.player && game.cosmeticAura))
      ) {
        drawCosmeticAura(
          c,
          a.cosmeticAura || game.cosmeticAura,
          a.x,
          a.y,
          body.alpha,
        );
      }
      const immersion = body.immersion;
      if (
        a.id === game.player.id &&
        a.element === "divine" &&
        !a.ghost &&
        !a.victory &&
        body.alpha < 1
      ) {
        c.globalAlpha = 1 - body.alpha;
        this.outline(c, a, t);
      }
      c.globalAlpha = body.alpha;
      if (body.alpha > 0)
        this.avatar(
          c,
          a,
          t,
          immersion,
          false,
          game.player,
          body.groundedEffects,
        );
      drawWaterline(c, a, immersion, t);
      if (game.auroraProtected(a)) drawAurora(c, a, t);
      c.restore();
      c.save();
      c.globalAlpha = clearAllyHealth(a, game.player) ? 1 : body.alpha;
      this.healthIndicator(c, a, game.player);
      if (game.lobby && a.lobbyReady) {
        const readyY = a.y - 145 - 64 * (characterScale(a.element) - 1);
        c.fillStyle = "#0a3029";
        c.fillRect(a.x - 33, readyY, 66, 24);
        c.strokeStyle = "#ebcd85";
        c.strokeRect(a.x - 33, readyY, 66, 24);
        c.font = "bold 16px sans-serif";
        c.textAlign = "center";
        c.fillStyle = "#ffdf91";
        c.fillText("Ready!", a.x, readyY + 18);
      }
      c.restore();
      if (a.ghost) {
        c.save();
        c.translate(a.x, a.y - 30);
        c.strokeStyle = "#b8ede8bb";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-8, -5);
        c.quadraticCurveTo(-39, -43, -36, 1);
        c.lineTo(-12, 12);
        c.moveTo(8, -5);
        c.quadraticCurveTo(39, -43, 36, 1);
        c.lineTo(12, 12);
        c.stroke();
        c.restore();
      }
    }
    // Show chips over the orbiting stones for either fighter depth order.
    for (const { a, alpha } of bodies) {
      if (!a?.mantleSource || !alpha) continue;
      c.save();
      c.globalAlpha = alpha;
      c.translate(a.x, a.y);
      drawMantleImpact(c, a, t, characterScale(a.element));
      c.restore();
    }
    drawEventObjects(c, game, t, true);
    drawClashes(c, game);
    for (const p of game.projectiles) {
      if (
        !inWorld(p) ||
        outside(p, Math.max(165, (p.trail || 0) + 30, p.r + 80))
      )
        continue;
      c.save();
      env.projectile(c, game, p, t);
      c.translate(p.x, p.y - 12);
      if (p.kind === "tornado") {
        drawTornado(c, p, t);
        c.restore();
        continue;
      }
      c.rotate(Math.atan2(p.dy, p.dx));
      if (p.kind === "flame") {
        drawFireball(c, p, t);
      } else if (p.kind === "water") {
        drawWaterBurst(c, p, t);
      } else if (p.kind === "icicle") {
        if (env.trails) {
          c.fillStyle = "#d5ffff5c";
          c.beginPath();
          c.moveTo(0, -3);
          c.lineTo(-36, 0);
          c.lineTo(0, 3);
          c.fill();
        }
        drawIcicle(c, p);
      } else if (p.kind === "laser") {
        for (const [width, color] of [
          [20, "#ffe3a533"],
          [9, "#ffd37e"],
          [3, "#fffce5"],
        ]) {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(-Math.max(20, p.trail), 0);
          c.lineTo(15, 0);
          c.stroke();
        }
      } else {
        c.fillStyle = fighterColor(p.owner);
        c.shadowColor = c.fillStyle;
        c.shadowBlur = 12;
        c.globalAlpha = 0.8;
        c.beginPath();
        c.ellipse(0, 0, p.r, p.r, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#fff3c9";
        c.fillRect(-5, -3, 9, 6);
      }
      c.restore();
    }
    for (const wave of game.waves) {
      if (
        !inWorld(wave) ||
        outside({ x: wave.originX, y: wave.originY }, wave.radius + 40)
      )
        continue;
      c.save();
      c.translate(wave.originX, wave.originY - 12);
      c.rotate(Math.atan2(wave.fy, wave.fx));
      drawSonicBoom(c, wave, t);
      c.restore();
    }
    for (const e of game.effects) {
      if (e.kind === "cooling" || e.kind === "vog-dispersal") continue;
      if (e.kind === "reflect-beam") {
        c.save();
        c.globalAlpha = e.life / e.max;
        drawReflectBeam(c, e);
        c.restore();
        continue;
      }
      if (e.kind !== "cue" && outside(e, Math.max(230, (e.r || 0) + 60)))
        continue;
      if (e.kind === "empty-prison") {
        c.globalAlpha = 1;
        drawEmptyPrison(c, e);
        continue;
      }
      c.globalAlpha = e.life / e.max;
      if (e.kind === "portal-close") {
        drawPortal(c, e, t, e.life / e.max, true);
        c.globalAlpha = 1;
        continue;
      }
      if (e.kind === "cue") {
        drawCue(c, e, game);
        c.globalAlpha = 1;
        continue;
      }
      if (e.kind === "lightning") {
        if (this.graphics.reducedFlash) c.globalAlpha *= 0.65;
        else if (env.trails) {
          c.strokeStyle = "#a9efff38";
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(e.x - 23, e.y - 175);
          c.lineTo(e.x + 1, e.y - 130);
          c.lineTo(e.x - 16, e.y - 100);
          c.lineTo(e.x + 9, e.y - 57);
          c.lineTo(e.x, e.y);
          c.stroke();
        }
        for (const [width, color] of [
          [9, "#9acfff66"],
          [4, "#b3eaff"],
          [1.5, "#ffffff"],
        ]) {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.beginPath();
          c.moveTo(e.x - 16, e.y - 175);
          c.lineTo(e.x + 8, e.y - 130);
          c.lineTo(e.x - 10, e.y - 100);
          c.lineTo(e.x + 13, e.y - 57);
          c.lineTo(e.x, e.y);
          c.stroke();
        }
        c.globalAlpha = 1;
        continue;
      }
      if (e.kind === "flame-trail") {
        drawFlameTrail(c, e, t);
        c.globalAlpha = 1;
        continue;
      }
      if (e.kind === "telekinesis") {
        c.save();
        c.translate(e.x, e.y);
        c.rotate(Math.atan2(e.dy, e.dx));
        c.strokeStyle = "#d8b6ff";
        c.lineWidth = 3;
        const reach = 18 + (1 - e.life / e.max) * 45;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(reach, 0);
        c.lineTo(reach - 9, -7);
        c.moveTo(reach, 0);
        c.lineTo(reach - 9, 7);
        c.stroke();
        c.restore();
        c.globalAlpha = 1;
        continue;
      }
      c.strokeStyle = e.color;
      if (e.kind === "rebirth") {
        c.save();
        c.translate(e.x, e.y - 20);
        c.strokeStyle = "#ffb155";
        c.lineWidth = 4;
        for (let i = -3; i <= 3; i++) {
          c.beginPath();
          c.moveTo(i * 5, 0);
          c.quadraticCurveTo(i * 20, -30, i * 18, -70 * (1 - e.life));
          c.stroke();
        }
        c.restore();
      }
      c.lineWidth = e.kind === "fusion" ? 9 : 4;
      c.beginPath();
      c.arc(e.x, e.y, e.r * (1 - e.life / e.max) + 10, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    }
    if (!game.map)
      for (const [x, y] of [
        [210, 151],
        [814, 151],
        [210, 586],
        [814, 586],
      ]) {
        c.fillStyle = "#3e3929";
        c.fillRect(x - 5, y, 10, 12);
        c.fillStyle = "#c9984e";
        c.fillRect(x - 4, y - 7, 8, 9);
        c.fillStyle = "#efd18a";
        c.fillRect(x - 2, y - 12 + Math.sin(t * 8 + x) * 2, 4, 9);
        c.fillStyle = "#f6de9c";
        c.fillRect(x + Math.sin(t * 2) * 4, y - 20 - ((t * 9) % 15), 2, 2);
      }
    distortGravity(c, this.canvas, this.distortion, game, this.view, t);
    const smokeCoverage = drawSmoke(c, game, t);
    if (
      smokeCoverage > 0 &&
      inWorld(game.player) &&
      (game.player.alive || game.player.ghost) &&
      !game.player.parts.includes("dark") &&
      !game.auroraProtected(game.player)
    ) {
      c.globalAlpha *= smokeCoverage;
      this.outline(c, game.player, t);
    }
    c.restore();
    if (game.map)
      (["corruption", "evergreen"].includes(game.map.kind)
        ? drawMazeMap
        : drawBattleMinimap)(
        c,
        game,
        w,
        h,
        root?.dataset.orientation === "portrait",
        !game.lobby ? this.canvas.battleLayout?.minimap : null,
      );
    if (game.player.dimension) {
      c.fillStyle = "#11102a70";
      c.fillRect(0, 0, w, h);
    }
  }
}
