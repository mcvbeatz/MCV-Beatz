import { materialsReady, seeded } from "./materials.js";
import { skies } from "./lighting.js";
import { lamps } from "./tower.js";
import { floorPath } from "../battle-maps-render.js";
import { inWorld, visibility } from "../combat.js";
import { dungeonActorAvailable } from "../dungeon.js";
import { AdaptiveDetail } from "./quality.js";
import { interaction, paletteChanged } from "./interactions.js";

const tau = Math.PI * 2;
// Shared per view, never per actor. Reflections sample the real, dressed pose.
const budgets = [
  { air: 8, actors: 2, reflections: 1, strips: 1, wakes: 3 },
  { air: 28, actors: 8, reflections: 4, strips: 4, wakes: 9 },
  { air: 64, actors: 14, reflections: 8, strips: 8, wakes: 16 },
];
function buffer(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d");
}
export function visibleToViewer(game, a, alpha) {
  return (
    alpha === 1 &&
    a.alive &&
    !a.ghost &&
    inWorld(a) &&
    visibility(a) === 1 &&
    dungeonActorAvailable(game, a) &&
    game.canSee(game.player, a)
  );
}
export class Environment {
  constructor(frameOf) {
    this.frameOf = frameOf;
    this.mirrors = [];
    this.ready = materialsReady;
    this.auto = new AdaptiveDetail();
    this.stamps = new Map();
    this.motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const rand = seeded(192);
    this.motes = Array.from({ length: budgets[2].air }, () => ({
      x: rand(),
      y: rand(),
      phase: rand() * tau,
      size: rand() * 1.7 + 0.6,
    }));
  }
  clear() {
    this.flood = null;
    this.mirrors.length = 0;
    this.stamps.clear();
  }
  begin(game, options, now) {
    this.options = options;
    this.kind = game.map?.kind || "classic";
    this.sky = skies[this.kind] || skies.classic;
    this.reduced = options.reducedMotion || this.motion?.matches;
    this.trails = options.motionTrails && !this.reduced;
    this.level = this.auto.sample(now, options.preset);
    this.crowded = game.fighters.length > 48;
    this.budget = budgets[this.crowded ? 0 : this.level];
    this.actors = this.wakes = this.reflections = 0;
    this.flood = game.hazards.find((h) => h.kind === "flood" && inWorld(h));
  }
  // Premultiplied falloff stamps avoid gradients, filters and blur on hot paths.
  stamp(color, shadow = false) {
    let image = this.stamps.get(color);
    if (!image) {
      const c = buffer(80, 80),
        g = c.createRadialGradient(40, 40, 0, 40, 40, 40);
      g.addColorStop(0, color);
      g.addColorStop(0.45, color + (shadow ? "ae" : "7a"));
      g.addColorStop(1, color + "00");
      c.fillStyle = g;
      c.fillRect(0, 0, 80, 80);
      image = c.canvas;
      if (this.stamps.size >= 40)
        this.stamps.delete(this.stamps.keys().next().value);
      this.stamps.set(color, image);
    }
    return image;
  }
  shadow(c, scale, flying, a, t) {
    if (a.zombieEnemy || !this.level) {
      c.fillStyle = flying ? "#07162842" : "#101d2a69";
      c.beginPath();
      c.ellipse(
        flying ? 3 : 0,
        7,
        21 * scale,
        (flying ? 8 : 6) * scale,
        0,
        0,
        tau,
      );
      c.fill();
      return;
    }
    const air = flying ? 1 + Math.sin(t * 3) * 0.08 : 0;
    const w = (60 + air * 12) * scale,
      h = (18 + air * 9) * scale;
    const opacity = c.globalAlpha;
    c.globalAlpha *= (air ? 0.32 : 0.59) * (a.teleportArrival > 0 ? 0.65 : 1);
    c.drawImage(this.stamp("#091829", true), air * 4 - w / 2, 7 - h / 2, w, h);
    c.globalAlpha = opacity;
  }
  air(c, game, time, view, w, h) {
    const t = this.reduced ? 0 : time;
    const [, , color, kind] = this.sky;
    const size = 360,
      { tx, ty, scale } = view;
    const x0 = Math.floor(-tx / scale / size),
      y0 = Math.floor(-ty / scale / size);
    const cols = Math.ceil((w - tx) / scale / size) - x0,
      rows = Math.ceil((h - ty) / scale / size) - y0;

    c.save();
    if (this.options.dynamicLighting && this.level === 2) {
      const glow = this.stamp(color);
      c.globalAlpha = 0.1;
      if (this.kind === "tower") {
        for (const [x, y] of lamps) {
          if (
            x * scale + tx < -125 ||
            x * scale + tx > w + 125 ||
            y * scale + ty < -125 ||
            y * scale + ty > h + 125
          )
            continue;
          c.drawImage(glow, x - 114, y - 114, 228, 228);
        }
      } else if (["garden", "skykeep", "evergreen"].includes(this.kind)) {
        c.translate(-tx / scale, -ty / scale);
        c.rotate(0.44);
        c.drawImage(glow, (w * 0.4) / scale, -300, 109, 1150);
        c.drawImage(glow, (w * 0.59) / scale, -290, 63, 950);
        c.rotate(-0.44);
        c.translate(tx / scale, ty / scale);
      }
    }
    // World-space cells use the same seed on either side of a camera pan.
    const maxCells =
      (1 + Math.ceil(w / scale / size)) * (1 + Math.ceil(h / scale / size));
    const count = Math.max(
      1,
      Math.min(
        this.level === 2 ? 10 : 5,
        Math.floor(this.budget.air / maxCells),
      ),
    );
    let left = this.crowded && kind === "mist" ? 1 : this.budget.air;
    for (let row = y0; row < y0 + rows && left > 0; row++)
      for (let col = x0; col < x0 + cols && left > 0; col++) {
        const hash = (Math.imul(row, 941) ^ Math.imul(col, 263)) >>> 0;
        for (let i = 0; i < count && left > 0; i++, left--) {
          const m = this.motes[(hash + i) % this.motes.length],
            p = m.phase + t;
          const x = size * (col + m.x) + Math.sin(p) * 12,
            y = size * (row + m.y) + Math.cos(p * 0.65) * 14;
          if (
            this.level &&
            (this.kind === "garden" || this.kind === "dungeon") &&
            !game.map.shapes.some(
              (s) =>
                x > s.x - 38 &&
                x < s.x + s.w + 38 &&
                y > s.y - 38 &&
                y < s.y + s.h + 38,
            )
          ) {
            c.fillStyle = "#d8ffff";
            c.globalAlpha = 0.27 + 0.22 * Math.sin(2 * p);
            c.fillRect(x, y, 8 + Math.sin(p) * 6, 1.3);
            c.fillRect(x + 7, y + 3, 5, 1);
            const wave = (m.phase + t * 0.43) % 1;
            c.strokeStyle = "#c0efff";
            c.globalAlpha = 0.36 * Math.sin(wave * Math.PI);
            c.lineWidth = 1;
            c.beginPath();
            c.ellipse(x + 4, y, 8 + wave * 22, 2 + wave * 6, 0, 0.35, 2.78);
            c.stroke();
          }
          if (!this.options.particles) continue;
          const progress = (t * 0.22 + m.phase) % 1;
          const dy = (progress - 0.5) * (kind === "ember" ? -84 : 44);
          c.globalAlpha = Math.sin(progress * Math.PI) * 0.7;
          c.fillStyle = color;
          if (kind === "mist") {
            c.globalAlpha *= 0.1;
            c.drawImage(this.stamp(color), x - 82, y + dy, 164, 29);
          } else if (kind === "leaf" || kind === "petal") {
            c.beginPath();
            c.ellipse(x, y + dy, 3.8, 1.6, p, 0, tau);
            c.fill();
          } else {
            c.fillRect(x, y + dy, m.size, m.size);
            if (kind === "star" || kind === "frost") {
              c.fillRect(x - 2, y + dy, 6, 0.85);
              c.fillRect(x, y + dy - 2, 0.85, 6);
            }
          }
        }
      }
    c.restore();
  }
  wet(game, a) {
    const h = this.flood;
    if (h && (a.x - h.x) ** 2 + (a.y - h.y) ** 2 <= h.r * h.r) return "flood";
    if (this.kind === "garden" && !game.map.walkable(a, 0)) return "river";
    return "";
  }
  clip(c, map, wet, point) {
    // Avoid rebuilding a complex clip in the interior. Keep the full outline
    // near banks, chasms and fields. The mirror buffer fits a 140-unit radius.
    if (
      map &&
      wet !== "river" &&
      wet !== "frost" &&
      !map.chasms?.length &&
      map.walkable(point, 140) &&
      (!wet ||
        Math.hypot(point.x - this.flood.x, point.y - this.flood.y) + 140 <=
          this.flood.r)
    )
      return;
    floorPath(c, map);
    if (wet === "frost") {
      c.clip();
      c.beginPath();
      c.ellipse(point.x, point.y + 7, 27, 12, 0, 0, tau);
      c.clip();
    } else if (wet === "river") {
      c.rect(0, 0, map.width, map.height);
      c.clip("evenodd");
    } else {
      c.clip();
      if (wet === "flood") {
        const { x, y, r } = this.flood;
        c.beginPath();
        c.arc(x, y, r, 0, tau);
        c.clip();
      }
    }
  }
  reflection(c, game, a, t, waterline, wet, opacity, paint) {
    // One slot per reflection in the scene budget. Never retain a fighter,
    // network snapshot or account. A short expiry also picks up late masks.
    const slot = (this.mirrors[this.reflections - 1] ??= {
      ctx: buffer(112, 120),
      dyes: [],
    });
    const sc = slot.ctx;
    const frame = this.frameOf(a, t);
    const changed = paletteChanged(slot, a);
    if (
      frame === null ||
      slot.frame !== frame ||
      slot.form !== a.element ||
      changed ||
      t < slot.time ||
      t - slot.time > 0.2
    ) {
      sc.clearRect(0, 0, 112, 120);
      sc.save();
      sc.translate(56, 103);
      const drawn = paint(sc, a, t);
      sc.restore();
      slot.frame = drawn ? frame : null;
      slot.form = a.element;
      slot.time = t;
      if (!drawn) return;
    }
    c.save();
    this.clip(c, game.map, wet, a);
    c.translate(a.x, a.y + waterline);
    if (!wet || wet === "frost") {
      c.scale(1, -0.42);
      c.globalAlpha = opacity * 0.68;
      c.drawImage(sc.canvas, -56, game.flying(a) ? -117 : -103);
      c.restore();
      return;
    }
    c.scale(1, -0.72);
    // Mirror only the exposed part of a submerged sprite, starting at the surface.
    const end = 103 + waterline - (game.flying(a) ? -8 : 6);
    const n = this.budget.strips,
      step = end / n;
    for (let i = 0; i < n; i++) {
      const y = end - (i + 1) * step;
      const offset =
        wet && !this.reduced ? Math.sin(t * 4 + i * 1.8) * (1 + i * 0.36) : 0;
      c.globalAlpha = opacity * (1 - i / n);
      c.drawImage(
        sc.canvas,
        0,
        Math.max(0, y),
        112,
        step,
        -56 + offset,
        -(i + 1) * step,
        112,
        step + 0.4,
      );
    }
    c.restore();
  }
  ripple(c, x, y, clock, speed) {
    const p = clock % 1;
    c.strokeStyle = "#c3f9ff";
    c.globalAlpha = (1 - p) * 0.53;
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(x, y, 9 + p * 25, 3 + p * 8, 0, 0, tau);
    c.stroke();
    if (speed > 95 && this.options.particles) {
      c.fillStyle = "#cefaff";
      for (let i = -1; i <= 1; i += 2)
        c.fillRect(
          x + i * (9 + p * 12),
          y - 12 * Math.sin(p * Math.PI),
          2,
          2.4,
        );
    }
  }
  ground(c, game, a, time, immersion, paint) {
    if (a.zombieEnemy || a.monsterKind) return;
    const wet = this.wet(game, a),
      y = immersion === 32 ? -32 : 6,
      t = this.reduced ? 0 : time;
    const frost =
      !wet &&
      !immersion &&
      a.element === "ice" &&
      this.options.dynamicLighting &&
      this.level &&
      this.actors < this.budget.actors;
    if (frost) {
      c.save();
      this.clip(c, game.map, "frost", a);
      c.globalAlpha = 0.26;
      c.drawImage(this.stamp("#b5faff"), a.x - 28, a.y - 7, 56, 28);
      c.restore();
    }
    const alpha = wet ? 0.39 : frost ? 0.28 : this.sky[4];
    if (
      this.options.reflections &&
      alpha &&
      immersion !== 10 &&
      this.reflections < this.budget.reflections
    ) {
      this.reflections++;
      this.reflection(c, game, a, time, y, frost ? "frost" : wet, alpha, paint);
    }
    const speed = Math.hypot(a.vx, a.vy);
    if (wet && this.level && this.wakes < this.budget.wakes) {
      this.wakes++;
      c.save();
      this.clip(c, game.map, wet, a);
      this.ripple(c, a.x, a.y + y, t * (speed > 40 ? 1.6 : 0.73), speed);
      c.restore();
    }
    if (this.actors < this.budget.actors) {
      this.actors++;
      interaction(this, c, a, t, speed, y, wet);
    }
  }
  projectile(c, game, p, t) {
    if (
      !this.level ||
      this.reduced ||
      this.wakes >= this.budget.wakes ||
      !this.wet(game, p)
    )
      return;
    this.wakes++;
    c.save();
    this.clip(c, game.map, this.wet(game, p), p);
    this.ripple(c, p.x, p.y, t * 2.2, 110);
    c.restore();
  }
}
