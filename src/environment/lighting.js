import { material, pool, shaft, rosette, seeded } from "./materials.js";

// Baked once per arena. Key light, ambient shade, particle tint, particle family,
// floor reflectance. UI, hazards and character art never pass through this layer.
export const skies = {
  classic: ["#ffdc8580", "#13282276", "#ffeab2", "dust", 0],
  garden: ["#fff8a470", "#112f31a3", "#fff896", "pollen", 0],
  tower: ["#baf6ff40", "#0d0c3390", "#ffe09a", "star", 0.18],
  dungeon: ["#87fff253", "#06173586", "#63f9ff", "mist", 0.1],
  volcano: ["#ff9a4555", "#240f2468", "#ff9234", "ember", 0],
  waves: ["#cbebec52", "#0b102074", "#ffe2a4", "dust", 0.08],
  temple: ["#ceddff49", "#190d3080", "#ffcca7", "petal", 0.13],
  skykeep: ["#ffffdf61", "#1a315c60", "#f8ffff", "frost", 0.09],
  corruption: ["#aa87ef46", "#03052173", "#bea6ff", "star", 0],
  evergreen: ["#e4ffa356", "#09233680", "#e4fd97", "leaf", 0],
  gridiron: ["#eafff337", "#09272d63", "#d1edb7", "dust", 0],
  turnpike: ["#e1ffff3f", "#19336844", "#efffff", "mist", 0],
};
export function finishFloor(c, map, floorPath) {
  const kind = map?.kind || "classic";
  const [key, shadow] = skies[kind];
  const w = map?.width || 1024,
    h = map?.height || 680;
  c.save();
  c.globalAlpha = 1;
  c.shadowBlur = 0;
  const ambient = c.createLinearGradient(w * 0.1, h * 0.09, w * 0.78, h);
  ambient.addColorStop(0, key);
  ambient.addColorStop(0.38, "#00000000");
  ambient.addColorStop(1, shadow);
  c.fillStyle = ambient;
  c.fillRect(0, 0, w, h);
  // Add localized bounced light at actual architectural features.
  if (kind === "gridiron") {
    for (const x of [90, w - 90])
      for (const y of [130, h - 130]) {
        pool(c, x, y, 450, 360, "#e9ffed59");
        shaft(
          c,
          x,
          y,
          140,
          710,
          x < w / 2 ? (y < h / 2 ? -0.89 : -2.25) : y < h / 2 ? 0.89 : 2.25,
          "#f1fffa1e",
        );
      }
  }
  if (kind === "classic") {
    material(c, "stone", 0.85, 0.52, 0, 0, w, h, "overlay");
    for (const x of [167, 857])
      for (const y of [201, 532]) pool(c, x, y, 92, 90, "#ffb04d67");
    shaft(c, 160, 95, 169, 610, -0.63, "#fff3a62e");
  }
  if (kind === "dungeon" || kind === "waves") {
    for (const r of map.rooms) {
      for (const x of [r.x, r.x + r.w]) {
        pool(
          c,
          x,
          r.y + r.h * 0.5,
          165,
          r.h * 0.69,
          kind === "waves" ? "#ffc66240" : "#57dfdf52",
        );
      }
      shaft(
        c,
        r.x + r.w * 0.18,
        r.y - 15,
        136,
        r.h,
        -0.41,
        kind === "waves" ? "#c0eaff27" : "#7dfbff24",
      );
      pool(c, r.x + r.w * 0.6, r.y + 16, r.w * 0.52, 156, "#0c112638");
    }
  }
  if (kind === "temple") {
    for (const x of [300, 1748])
      for (const y of [300, 560, 820, 1080])
        pool(c, x, y, 220, 163, "#ffa94a72");
    shaft(c, 1130, 110, 159, 1100, 0.38, "#d4f5ff24");
  }
  if (kind === "skykeep") {
    for (const x of [324, 1724])
      for (const y of [210, 1150])
        pool(c, x + 35, y + 42, 185, 122, "#1d3054a8");
    shaft(c, 632, 84, 211, 1160, -0.45, "#fff9b837");
  }
  if (kind === "volcano") {
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      pool(
        c,
        map.cx + Math.cos(a) * 584,
        map.cy + Math.sin(a) * 584,
        224,
        186,
        "#ff712652",
      );
    }
  }
  if (kind === "turnpike") {
    for (const p of map.checkpoints) pool(c, p.x, p.y, 146, 104, "#8ffaff4c");
  }
  if (!["garden", "tower", "turnpike", "dungeon"].includes(kind)) {
    c.save();
    floorPath(c, map);
    c.clip();
    for (const [weight, alpha] of [
      [60, 0.17],
      [29, 0.21],
      [11, 0.23],
    ]) {
      floorPath(c, map);
      c.strokeStyle = shadow;
      c.globalAlpha = alpha;
      c.lineWidth = weight;
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
export function stonework(c, x, y, w, h, sx, sy, reflective = false) {
  material(c, "stone", 0.62, 0.87, x, y, w, h, "overlay");
  const rand = seeded(307);
  c.save();
  c.lineWidth = 1;
  for (let k = 0; k < Math.ceil(h / sy); k++) {
    const top = y + k * sy;
    for (let left = x - (k % 2) * sx * 0.5; left < x + w; left += sx) {
      const bright = rand();
      c.fillStyle = bright > 0.5 ? "#d8efef0c" : "#000e2012";
      c.fillRect(left, top, sx, sy);
      c.strokeStyle = "#0b142338";
      c.strokeRect(left + 0.5, top + 0.5, sx - 2, sy - 2);
      c.fillStyle = reflective ? "#e7ffff54" : "#f2efe324";
      c.fillRect(left + 2, top + 1, bright * (sx - 3), 1.35);
      c.fillRect(left + 1, top + 1, 1, sy * 0.5);
      if (reflective && bright > 0.87) {
        c.fillStyle = "#acffff15";
        c.beginPath();
        c.moveTo(left + sx * 0.2, top);
        c.lineTo(left + sx * 0.86, top);
        c.lineTo(left + sx * 0.55, top + sy - 2);
        c.lineTo(left + 1, top + sy - 2);
        c.fill();
      }
    }
  }
  c.restore();
}
export function chamberTrim(c, r) {
  c.save();
  c.strokeStyle = "#e3bb6a69";
  c.lineWidth = 1.4;
  c.strokeRect(r.x + 22, r.y + 22, r.w - 44, r.h - 44);
  for (const x of [r.x + 22, r.x + r.w - 22])
    for (const y of [r.y + 22, r.y + r.h - 22])
      rosette(c, x, y, 15, "#fcce7266");
  c.restore();
}
