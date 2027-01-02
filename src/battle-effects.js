import { glints } from "./environment/tower.js";
import { loaded, pattern } from "./environment/materials.js";
import { drawSpringFlash, drawSteam } from "./ability-effects.js";
import { floorPath } from "./battle-maps-render.js";
import { inWorld, visibility, distance, quicksandImmune } from "./combat.js";
import { weaponStyle } from "./characters.js";

const TAU = Math.PI * 2;
export function immersionFor(game, a) {
  if (a.ghost || game.flying(a)) return 0;
  const hazards = game.hazards.filter(inWorld);
  if (
    !game.auroraProtected(a) &&
    hazards.some((h) => h.kind === "flood" && distance(h, a) <= h.r)
  )
    return 32;
  if (
    !quicksandImmune(a) &&
    !hazards.some((h) => h.kind === "flood") &&
    hazards.some((h) => h.kind === "quicksand" && distance(h, a) <= h.r)
  )
    return 10;
  return 0;
}

function drawMagma(c, game, h, time, progress) {
  // Match the current floor, with molten channels and dark crust.
  c.save();
  const cooled = Math.min(1, Math.max(0, (progress - 0.13) / 0.42));
  c.globalAlpha *= Math.min(1, (1 - progress) / 0.32);
  floorPath(c, game.map);
  c.clip();
  c.beginPath();
  c.ellipse(h.x, h.y, h.r, h.r * 0.7, 0, 0, TAU);
  c.clip();
  if (cooled < 1) {
    const lava = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r);
    lava.addColorStop(0, "#ffc14a");
    lava.addColorStop(0.5, "#fa651b");
    lava.addColorStop(1, "#a92a12");
    c.fillStyle = lava;
    c.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
  }
  if (cooled > 0) {
    c.fillStyle = `rgba(76,54,43,${cooled})`;
    c.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
  }
  const crust = cooled === 1 ? ["#5c4435", "#755843"] : ["#592c24", "#7a3524"];
  const edge = `rgba(255,179,66,${1 - cooled})`;
  for (let row = -4; row <= 4; row++)
    for (let col = -4; col <= 4; col++) {
      const seed = Math.sin(row * 47 + col * 19);
      const x =
        h.x + col * 22 + (row % 2) * 10 + Math.sin(time * 0.5 + row) * 2;
      const y =
        h.y +
        row * 15 +
        Math.sin(col * 31 + row * 13) * 5 +
        Math.cos(time * 0.6 + col) * 2;
      c.save();
      c.translate(x, y);
      c.rotate(seed * 0.45);
      c.scale(0.6 + Math.abs(seed) * 0.65, 0.7 + Math.abs(seed) * 0.4);
      c.translate(-x, -y);
      c.fillStyle = crust[seed > 0 ? 0 : 1];
      c.beginPath();
      c.moveTo(x - 8, y - 5);
      c.lineTo(x + 5, y - 7);
      c.lineTo(x + 10, y - 1);
      c.lineTo(x + 6, y + 5);
      c.lineTo(x - 7, y + 4);
      c.closePath();
      c.fill();
      if (cooled > 0 && cooled < 1) {
        c.fillStyle =
          seed > 0 ? `rgba(92,68,53,${cooled})` : `rgba(117,88,67,${cooled})`;
        c.fill();
      }
      c.strokeStyle = edge;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x - 8, y - 5);
      c.lineTo(x + 5, y - 7);
      c.stroke();
      c.restore();
    }
  c.globalAlpha *= 1 - cooled;
  for (let i = 0; cooled < 1 && i < 14; i++) {
    const angle = i * 2.4,
      r = h.r * Math.sqrt((i + 0.5) / 14);
    const pulse = (time * 0.7 + i * 0.17) % 1;
    c.strokeStyle = `rgba(255,231,113,${1 - pulse})`;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(
      h.x + Math.cos(angle) * r,
      h.y + Math.sin(angle) * r * 0.7,
      1 + pulse * 5,
      1 + pulse * 2,
      0,
      0,
      TAU,
    );
    c.stroke();
  }
  c.restore();
}

export function drawTerrain(c, game, time, env) {
  for (const e of game.effects || []) {
    if (e.kind === "cooling") {
      drawMagma(c, game, e, time, 1 - e.life / e.max);
      drawSteam(c, e);
    }
  }
  const hazards = game.hazards.filter(inWorld);
  const flooded = hazards.some((h) => h.kind === "flood");
  for (const h of hazards) {
    if (h.kind === "spring") {
      c.save();
      c.translate(h.x, h.y);
      const age = Math.max(0, time - (h.createdAt ?? time - 1));
      const spread = 1 - 0.93 * (1 - Math.min(1, age / 0.48)) ** 3;
      c.scale(spread, spread);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, h.r);
      glow.addColorStop(0, "#d5fff6bb");
      glow.addColorStop(0.7, "#55e3b899");
      glow.addColorStop(1, "#56cce022");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, 0, h.r, 0, TAU);
      c.fill();
      for (let i = 0; i < 5; i++) {
        const r = (time * 22 + i * 18) % h.r;
        c.strokeStyle = `rgba(224,255,231,${(1 - r / h.r) * 0.8})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.7, 0, 0, TAU);
        c.stroke();
      }
      drawSpringFlash(c, h.r, age);
      c.restore();
      continue;
    }
    if (h.kind === "chasm") {
      const opening = Math.max(0, Math.min(1, 1 - (h.opensAt - game.time)));
      c.save();
      c.translate(h.x, h.y);
      c.strokeStyle = "#ead8a2";
      c.lineWidth = 2;
      c.setLineDash([3, 8]);
      if (opening < 1) {
        c.beginPath();
        c.arc(0, 0, h.r, 0, TAU);
        c.stroke();
      }
      c.setLineDash([]);
      c.fillStyle = "#100f19";
      c.strokeStyle = "#a49474";
      c.lineWidth = 4;
      c.beginPath();
      for (let i = 0; i < 20; i++) {
        const angle = (i * TAU) / 20,
          r = h.r * (i % 2 ? 0.85 : 1);
        const x = Math.cos(angle) * r,
          y = Math.sin(angle) * r * opening * 0.75;
        if (!i) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = "#45334f";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-h.r * 0.8, 0);
      c.lineTo(-12, -5 * opening);
      c.lineTo(6, 9 * opening);
      c.lineTo(h.r * 0.8, 0);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = (i * TAU) / 8;
        c.fillStyle = "#b5a17b";
        c.fillRect(
          Math.cos(angle) * (h.r + 6),
          Math.sin(angle) * (h.r + 6) * 0.75,
          4,
          3,
        );
      }
      c.restore();
      continue;
    }
    if (
      h.kind === "heatwave" ||
      h.kind === "vog" ||
      h.kind === "gravity" ||
      (flooded && h.kind === "quicksand")
    )
      continue;
    if (h.kind === "death") {
      c.save();
      c.translate(h.x, h.y);
      const opening = Math.max(
        0,
        Math.min(1, 1 - ((h.opensAt || 0) - game.time) / 0.5),
      );
      c.scale(Math.max(0.06, opening), Math.max(0.03, opening) * 0.7);
      c.fillStyle = "#0d0618ee";
      c.strokeStyle = "#9667bc";
      c.lineWidth = 2;
      c.shadowColor = "#4c1c75";
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(0, 0, h.r, 0, TAU);
      c.fill();
      c.stroke();
      c.rotate(time * 0.35);
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6;
        c.moveTo(Math.cos(angle) * h.r * 0.86, Math.sin(angle) * h.r * 0.86);
        c.lineTo(
          Math.cos(angle + TAU / 3) * h.r * 0.86,
          Math.sin(angle + TAU / 3) * h.r * 0.86,
        );
      }
      c.stroke();
      c.rotate(-time * 0.7);
      c.beginPath();
      c.arc(0, 0, h.r * 0.42, 0, TAU);
      c.stroke();
      c.fillStyle = "#bd83e2";
      c.fillRect(-3, -14, 6, 28);
      c.fillRect(-12, -3, 24, 6);
      c.restore();
      continue;
    }
    if (h.kind === "magma") {
      drawMagma(c, game, h, time, 0);
      continue;
    }
    if (!["flood", "quicksand"].includes(h.kind)) {
      c.save();
      c.globalAlpha = 0.3 + Math.sin(time * 4) * 0.07;
      c.fillStyle = "#aaa";
      c.beginPath();
      c.ellipse(h.x, h.y, h.r, h.r * 0.7, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 0.55;
      c.strokeStyle = c.fillStyle;
      c.setLineDash([6, 10]);
      c.stroke();
      c.restore();
      continue;
    }
    c.save();
    floorPath(c, game.map);
    c.clip();
    c.beginPath();
    c.arc(h.x, h.y, h.r, 0, TAU);
    c.clip();
    if (h.kind === "flood") {
      const level = env?.level ?? 1;
      const clock = env?.reduced ? 0 : time;
      c.save();
      c.translate(Math.sin(clock * 0.84) * 10, Math.sin(clock * 0.55) * 5);
      c.fillStyle = floodTile(c);
      c.fillRect(h.x - h.r - 12, h.y - h.r - 8, h.r * 2 + 24, h.r * 2 + 16);
      c.restore();
      for (let i = 0; i < 18 + level * 18; i++) {
        const x = h.x - h.r + ((i * 113 + clock * 8) % (h.r * 2));
        const y = h.y - h.r + ((i * 83) % (h.r * 2));
        c.fillStyle = "#c2fbff77";
        c.fillRect(
          x,
          y + Math.sin(clock * 2 + i) * 3,
          7 + 5 * Math.cos(i + clock),
          1,
        );
      }
      if (game.map?.kind === "tower" && env?.options.reflections) {
        for (const [x, y] of glints)
          for (let i = 0; i < 10; i++) {
            c.fillStyle = i % 2 ? "#ffb44991" : "#ffdf9788";
            c.fillRect(
              x - 10 + Math.sin(clock * 2 + i * 1.5) * 8,
              y + i * 5,
              18 + Math.sin(clock + i) * 11,
              1.9,
            );
          }
      }
    } else if (h.kind === "quicksand") {
      const sand = c.createRadialGradient(h.x, h.y, 3, h.x, h.y, h.r);
      sand.addColorStop(0, "#493824");
      sand.addColorStop(0.35, "#a57e49");
      sand.addColorStop(1, "#d6b879");
      c.fillStyle = sand;
      c.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
      const grit = pattern(c, "stone", 0.38);
      if (grit) {
        c.save();
        c.globalAlpha = 0.18;
        c.fillStyle = grit;
        c.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
        c.restore();
      }
      for (let i = 0; i < 8; i++) {
        const radius = h.r * (1 - ((time * 0.16 + i / 8) % 1));
        c.strokeStyle = i % 2 ? "#efd49b88" : "#6d512e88";
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(h.x, h.y, radius, radius * 0.8, time * 0.12, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 48; i++) {
        const r = h.r * (1 - ((time * 0.22 + i * 0.137) % 1));
        const angle = i * 2.4 + time * 0.7;
        c.fillStyle = i % 2 ? "#e7c58b" : "#775832";
        c.fillRect(
          h.x + Math.cos(angle) * r,
          h.y + Math.sin(angle) * r * 0.8,
          2,
          2,
        );
      }
    }
    c.restore();
  }
}

export function drawWaterline(c, a, depth, time) {
  if (!depth) return;
  c.save();
  c.translate(a.x, a.y - depth);
  c.strokeStyle = depth === 32 ? "#b9edf0bb" : "#e3c38d";
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(
    0,
    1,
    depth === 32 ? 23 : 19,
    4 + Math.sin(time * 5) * 0.8,
    0,
    0,
    Math.PI,
  );
  c.stroke();
  c.strokeStyle = depth === 32 ? "#75d4e788" : "#75583488";
  c.beginPath();
  c.ellipse(0, 3, 29, 7, 0, 0.2, Math.PI - 0.2);
  c.stroke();
  c.restore();
}

export function drawReflectShield(c, a, time, front) {
  if (!(a.reflect > 0)) return;
  const angle = time * 13;
  if (Math.sin(angle) >= 0 !== front) return;
  c.save();
  c.translate(Math.cos(angle) * 31, -32 + Math.sin(angle) * 12);
  c.scale(0.35 + Math.abs(Math.sin(angle)) * 0.65, 1);
  c.globalAlpha *= Math.min(1, a.reflect / 0.12);
  c.fillStyle = "#d8efff38";
  c.strokeStyle = "#e6f5ffd9";
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, -22);
  c.lineTo(15, -14);
  c.lineTo(13, 9);
  c.lineTo(0, 22);
  c.lineTo(-13, 9);
  c.lineTo(-15, -14);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = "#a8c9f388";
  c.beginPath();
  c.moveTo(-9, -10);
  c.lineTo(8, 6);
  c.moveTo(-3, -14);
  c.lineTo(10, -1);
  c.stroke();
  c.restore();
}

function clashWeapon(c, element, x, y, endX, endY) {
  const style = weaponStyle(element);
  const length = Math.hypot(endX - x, endY - y);
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(endY - y, endX - x));
  if (style === "light") {
    c.strokeStyle = "#76572d";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(length - 7, 0);
    c.stroke();
    c.fillStyle = "#f4f3d7";
    c.strokeStyle = "#c5a150";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(length, 0);
    c.lineTo(length - 13, -5);
    c.lineTo(length - 10, 0);
    c.lineTo(length - 13, 5);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (style === "dark") {
    for (const sign of [-1, 1]) {
      c.strokeStyle = "#ad8d5c";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, sign * 6);
      c.lineTo(7, sign * 4);
      c.stroke();
      c.fillStyle =
        element === "demonic" || element === "smoke" ? "#f8a567" : "#dce7f4";
      c.beginPath();
      c.moveTo(6, sign * 8);
      c.lineTo(length, 0);
      c.lineTo(10, sign * 2);
      c.closePath();
      c.fill();
    }
  } else if (style === "earth") {
    c.fillStyle =
      element === "gravity"
        ? "#9261bc"
        : element === "invincible"
          ? "#c8974b"
          : "#927344";
    c.fillRect(Math.max(0, length - 19), -9, 16, 18);
    c.strokeStyle = "#efe4ba";
    c.lineWidth = 2;
    for (const yy of [-6, 0, 6]) {
      c.beginPath();
      c.moveTo(length - 7, yy);
      c.lineTo(length, yy * 0.4);
      c.stroke();
    }
  } else {
    c.fillStyle =
      style === "fire" ? "#ffc040" : style === "water" ? "#39d4f4" : "#c8f8fc";
    c.beginPath();
    c.arc(length - 7, 0, 9, 0, TAU);
    c.fill();
    c.strokeStyle = style === "fire" ? "#fff4c1" : "#f1ffff";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(length - 5, 0, 8, -1.3, 1.3);
    c.stroke();
  }
  c.restore();
}

export function drawClashes(c, game) {
  for (const a of game.fighters) {
    if (!a.alive || !inWorld(a) || !(a.clash > 0) || visibility(a) <= 0)
      continue;
    const b = game.fighters.find((f) => f.id === a.clashPartner);
    if (
      !b?.alive ||
      !inWorld(b) ||
      b.clash <= 0 ||
      b.clashPartner !== a.id ||
      a.id > b.id ||
      visibility(b) <= 0
    )
      continue;
    const x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2 - 27;
    const recoil = Math.sin((0.3 - a.clash) * 50) * 2;
    c.save();
    c.globalAlpha *= Math.min(visibility(a), visibility(b));
    clashWeapon(c, a.element, a.x, a.y - 27, x + recoil, y);
    clashWeapon(c, b.element, b.x, b.y - 27, x - recoil, y);
    c.fillStyle = "#fff6c9";
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TAU;
      const radius = i % 2 ? 3 : 10 + Math.abs(recoil);
      const xx = x + Math.cos(angle) * radius,
        yy = y + Math.sin(angle) * radius;
      if (i === 0) c.moveTo(xx, yy);
      else c.lineTo(xx, yy);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = "#fff3b0";
    c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * TAU,
        radius = 8 + (0.3 - a.clash) * 45;
      c.beginPath();
      c.moveTo(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4);
      c.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      c.stroke();
    }
    c.restore();
  }
}

export function distortGravity(c, canvas, buffer, game, view, time) {
  const fields = game.hazards.filter((h) => inWorld(h) && h.kind === "gravity");
  if (!fields.length) return;
  if (buffer.width !== canvas.width || buffer.height !== canvas.height) {
    buffer.width = canvas.width;
    buffer.height = canvas.height;
  }
  // The snapshot uses physical pixels while the camera and hazards use world
  // coordinates. Derive the physical transform before temporarily resetting it.
  const transform = c.getTransform(),
    ratioX = transform.a / view.scale,
    ratioY = transform.d / view.scale;
  const b = buffer.getContext("2d");
  b.clearRect(0, 0, buffer.width, buffer.height);
  b.drawImage(canvas, 0, 0);
  for (const h of fields) {
    c.save();
    c.beginPath();
    c.arc(h.x, h.y, h.r, 0, TAU);
    c.clip();
    c.setTransform(1, 0, 0, 1, 0, 0);
    // Offset copies provide a soft blur even on Safari without Canvas filters.
    c.globalAlpha = 0.19;
    for (const [dx, dy] of [
      [-1.5, 0],
      [1.5, 0],
      [0, -1.5],
      [0, 1.5],
    ])
      c.drawImage(buffer, dx * ratioX, dy * ratioY);
    const left = Math.max(
      0,
      Math.floor((h.x - h.r) * transform.a + transform.e),
    );
    const right = Math.min(
      canvas.width,
      Math.ceil((h.x + h.r) * transform.a + transform.e),
    );
    const top = Math.max(
      0,
      Math.floor((h.y - h.r) * transform.d + transform.f),
    );
    const bottom = Math.min(
      canvas.height,
      Math.ceil((h.y + h.r) * transform.d + transform.f),
    );
    c.globalAlpha = 0.24;
    if (right > left)
      for (let y = top; y < bottom - 2 * ratioY; y += 5 * ratioY) {
        const dx = Math.sin((y / ratioY) * 0.6 + time * 15) * 2 * ratioX;
        c.drawImage(
          buffer,
          left,
          y,
          right - left,
          2 * ratioY,
          left + dx,
          y,
          right - left,
          2 * ratioY,
        );
      }
    c.globalAlpha = 0.12;
    c.fillStyle = "#8c50c7";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();
  }
}

// Event cues are anchored to the affected body and obey Divine concealment.
export function drawCue(c, e, game) {
  const actor = e.subject && game.fighters.find((a) => a.id === e.subject);
  if (actor && (!inWorld(actor) || visibility(actor) <= 0)) return;
  const p = 1 - e.life / e.max;
  const x = actor ? actor.x : e.x,
    y = (actor ? actor.y : e.y) - 28;
  c.save();
  c.translate(x, y);
  c.globalAlpha *= actor ? visibility(actor) : 1;
  c.strokeStyle = e.color;
  c.fillStyle = e.color;
  c.lineWidth = 2.5;
  if (["heal", "revive"].includes(e.cue)) {
    for (let i = 0; i < 7; i++) {
      const xx = Math.sin(i * 2.4) * 25,
        yy = 20 - p * 55 + (i % 3) * 7;
      c.fillRect(xx - 2, yy - 6, 4, 12);
      c.fillRect(xx - 6, yy - 2, 12, 4);
    }
  } else if (e.cue === "shatter") {
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU,
        r = 20 + p * 35;
      c.save();
      c.translate(Math.cos(angle) * r, Math.sin(angle) * r + p * p * 20);
      c.rotate(angle + p * 3);
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
  } else if (e.cue === "guard") {
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(23, -18);
    c.lineTo(18, 10);
    c.lineTo(0, 28);
    c.lineTo(-18, 10);
    c.lineTo(-23, -18);
    c.closePath();
    c.stroke();
  } else if (e.cue === "dodge") {
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(-p * 30 - i * 10, 0, 15, 26, 0.2, -1.4, 1.4);
      c.stroke();
    }
  } else if (e.cue === "lost") {
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4 + p * 5,
        r = (1 - p) * 38;
      c.fillRect(Math.cos(angle) * r, Math.sin(angle) * r, 3, 3);
    }
  } else if (e.cue === "portal") {
    c.beginPath();
    c.ellipse(0, 0, 22 + p * 20, 30 + p * 20, 0, p * 5, p * 5 + 5);
    c.stroke();
  } else if (e.cue === "unavailable") {
    c.beginPath();
    c.arc(0, 0, 12 + p * 6, 0, TAU);
    c.moveTo(-10, -10);
    c.lineTo(10, 10);
    c.stroke();
  } else if (e.cue === "interrupt") {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * TAU;
      c.beginPath();
      c.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
      c.lineTo(
        Math.cos(angle + 0.2) * (20 + p * 15),
        Math.sin(angle + 0.2) * (20 + p * 15),
      );
      c.lineTo(
        Math.cos(angle) * (30 + p * 15),
        Math.sin(angle) * (30 + p * 15),
      );
      c.stroke();
    }
  }
  c.restore();
}

// Shared bright-white portal geometry; lifecycle changes appearance, never collision timing.
export function drawPortal(
  c,
  portal,
  time,
  progress = 1,
  closing = false,
  pairCount = 0,
) {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0) return;
  c.save();
  c.translate(portal.x, portal.y - 12);
  c.scale(
    closing
      ? Math.max(0.03, p * p)
      : Math.max(0.03, Math.sin((p * Math.PI) / 2)),
    Math.max(0.08, p),
  );
  c.shadowColor = "#ffffff";
  c.shadowBlur = 24;
  c.strokeStyle = "#ffffff";
  const gradient = c.createRadialGradient(0, 0, 2, 0, 0, 35);
  gradient.addColorStop(0, "#ffffffee");
  gradient.addColorStop(0.6, "#f3ffffa0");
  gradient.addColorStop(1, "#ffffff22");
  c.fillStyle = gradient;
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(0, 0, 25, 34, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.shadowBlur = 7;
  c.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.ellipse(
      0,
      0,
      8 + i * 5,
      12 + i * 6,
      Math.sin(time * 3 + i) * 0.2,
      time * 3 + i,
      time * 3 + i + Math.PI * 1.25,
    );
    c.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8 + time;
    const reach = closing ? 24 + 30 * (1 - p) : 28 + 18 * (1 - p);
    c.fillStyle = "#fff";
    c.fillRect(
      Math.cos(angle) * reach - 1,
      Math.sin(angle) * reach * 1.25 - 1,
      2,
      2,
    );
  }
  c.shadowBlur = 0;
  c.fillStyle = "#fff";
  for (let i = 0; i < pairCount; i++) {
    c.beginPath();
    c.arc((i - (pairCount - 1) / 2) * 9, 47, 2.5, 0, TAU);
    c.fill();
  }
  c.restore();
}

// Opaque billowing smoke conceals everything within its world-space footprint.
// Dark-bearing viewers can see through it, regardless of their selected skill tab.
export function vogBloom(h, time) {
  const age = Math.max(0, time - (h.createdAt ?? time - 1));
  const progress = Math.min(1, age / 0.55);
  return { progress, scale: 0.06 + 0.94 * (1 - (1 - progress) ** 3) };
}
export function drawSmoke(c, game, time) {
  // The local outline dissolves with the smoke so a player never loses
  // sight of their own fighter as concealment ends.
  let coverage = 0;
  for (const h of game.hazards) {
    if (h.kind !== "vog" || !inWorld(h) || h.life <= 0) continue;
    drawCloud(c, game, h, time, 1);
    if (distance(h, game.player) <= h.r) coverage = 1;
  }
  for (const e of game.effects || []) {
    if (e.kind !== "vog-dispersal") continue;
    const opacity = (e.life / e.max) ** 2;
    drawCloud(c, game, e, time, opacity);
    if (distance(e, game.player) <= e.r) coverage += (1 - coverage) * opacity;
  }
  return coverage;
}
// Composite Vog first so the whole cloud dissolves evenly, regardless of
// how many translucent puffs overlap. Reuse one bounded tile per canvas.
const smokeTiles = new WeakMap();
function drawCloud(c, game, h, time, opacity) {
  const bloom = vogBloom(h, time);
  const scale = bloom.scale + (1 - opacity) * 0.09;
  const half = h.r + 32;
  const { a, d, e, f } = c.getTransform();
  const x = h.x * a + e,
    y = h.y * d + f,
    extent = half * scale * Math.max(a, d);
  if (
    x + extent < 0 ||
    y + extent < 0 ||
    x - extent > c.canvas.width ||
    y - extent > c.canvas.height
  )
    return;
  const size = Math.min(1024, Math.ceil(half * Math.max(a, d)) * 2);
  let tile = smokeTiles.get(c);
  if (!tile) {
    tile = { canvas: document.createElement("canvas") };
    smokeTiles.set(c, tile);
  }
  const alpha =
    (game.player.parts.includes("dark") || game.auroraProtected(game.player)
      ? 0.28
      : 1) *
    (0.35 + bloom.progress * 0.65);
  if (
    tile.canvas.width !== size ||
    tile.radius !== h.r ||
    tile.time !== time ||
    tile.alpha !== alpha
  ) {
    if (tile.canvas.width !== size || tile.canvas.height !== size)
      tile.canvas.width = tile.canvas.height = size;
    const layer = tile.canvas.getContext("2d");
    layer.clearRect(0, 0, size, size);
    layer.save();
    layer.translate(size / 2, size / 2);
    layer.scale(size / (2 * half), size / (2 * half));
    layer.globalAlpha = alpha;
    paintBillows(layer, h.r, time, bloom);
    layer.restore();
    tile.radius = h.r;
    tile.time = time;
    tile.alpha = alpha;
  }
  c.save();
  c.globalAlpha *= opacity;
  // Avoid resampling an already native-size cloud between fractional pixels.
  if (scale === 1 && a === d && size < 1024) {
    c.resetTransform();
    c.drawImage(
      tile.canvas,
      Math.round(x - size / 2),
      Math.round(y - size / 2),
    );
  } else
    c.drawImage(
      tile.canvas,
      h.x - half * scale,
      h.y - half * scale,
      2 * half * scale,
      2 * half * scale,
    );
  c.restore();
}
function paintBillows(c, r, time, bloom) {
  if (bloom.progress < 1) {
    c.strokeStyle = "#c4bacd";
    c.lineWidth = 8 * (1 - bloom.progress) + 2;
    c.beginPath();
    c.arc(0, 0, r * 0.95, 0, TAU);
    c.stroke();
  }
  // Soft drifting billows surround the fully concealed core.
  for (let i = 0; i < 36; i++) {
    const angle = (i * TAU) / 36 + Math.sin(time * 0.3 + i) * 0.025;
    const x = Math.cos(angle) * (r - 10);
    const y = Math.sin(angle) * (r - 10);
    const size = 30 + Math.sin(time * 0.7 + i * 2) * 9;
    const puff = c.createRadialGradient(x, y, 0, x, y, size);
    puff.addColorStop(0, "#292b30ff");
    puff.addColorStop(0.45, "#292b30dd");
    puff.addColorStop(1, "#292b3000");
    c.fillStyle = puff;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  c.fillStyle = "#292b30";
  c.fillRect(-r, -r, r * 2, r * 2);
  for (let i = 0; i < 48; i++) {
    const angle = i * 2.39996 + time * 0.09;
    const radius = Math.sqrt((i + 0.5) / 48) * r;
    const x = Math.cos(angle) * radius,
      y = Math.sin(angle) * radius;
    const size = 42 + 18 * Math.sin(i * 3 + time);
    const gradient = c.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, i % 2 ? "#68707899" : "#a6adb577");
    gradient.addColorStop(1, "#45484a00");
    c.fillStyle = gradient;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
}
export function drawAurora(c, a, time) {
  c.save();
  c.translate(a.x, a.y - 28);
  c.strokeStyle = "#a9ffc5";
  c.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const phase = time * 1.7 + i * 2.1,
      x = Math.sin(phase) * 27,
      y = Math.cos(phase) * 27;
    const r = 2 + Math.max(0, Math.sin(phase * 2)) * 3;
    c.globalAlpha *= 0.85;
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x + r, y);
    c.moveTo(x, y - r);
    c.lineTo(x, y + r);
    c.stroke();
  }
  c.restore();
}

// Composite deep water, caustics and fine wave crests once. Scroll the
// seamless premultiplied surface with one clipped fill per flood.
let waveCanvas, waveLoaded;
const surfacePatterns = new WeakMap();
function floodTile(c) {
  if (!waveCanvas || waveLoaded !== loaded) {
    waveLoaded = loaded;
    waveCanvas = document.createElement("canvas");
    waveCanvas.width = 384;
    waveCanvas.height = 384;
    const ctx = waveCanvas.getContext("2d");
    ctx.fillStyle = "#034461ac";
    ctx.fillRect(0, 0, 384, 384);
    const water = pattern(ctx, "water", 0.5);
    if (water) {
      ctx.fillStyle = water;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(0, 0, 384, 384);
      ctx.globalAlpha = 1;
    }
    for (let y = 12; y < 384; y += 24) {
      ctx.strokeStyle = y % 72 === 12 ? "#81e6fc75" : "#caffff45";
      ctx.beginPath();
      for (let x = 0; x <= 384; x += 4)
        ctx.lineTo(
          x,
          y +
            Math.sin((x * TAU) / 128 + y) * 3 +
            Math.sin((x * TAU) / 384 + y) * 5,
        );
      ctx.stroke();
    }
  }
  let surface = surfacePatterns.get(c);
  if (surface?.tile !== waveCanvas) {
    surface = {
      tile: waveCanvas,
      paint: c.createPattern(waveCanvas, "repeat"),
    };
    surfacePatterns.set(c, surface);
  }
  return surface.paint;
}
