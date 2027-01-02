import { material, pool, seeded, shaft } from "./materials.js";
const tau = 2 * Math.PI;
export function waterBase(c, map) {
  const w = map.width,
    h = map.height;
  material(c, "water", 0.9, 0.82, 0, 0, w, h, "source-over");
  pool(c, 550, 390, 800, 720, "#59dfc247");
  const rand = seeded(8402);
  for (const [cx, cy] of [
    [610, 980],
    [312, 237],
    [1383, 315],
    [1260, 106],
  ]) {
    pool(c, cx, cy, 148, 279, "#fff89d76");
    for (let i = 0; i < 155; i++) {
      const y = rand() * 357 - 178,
        x = cx + (rand() - 0.5) * (120 - Math.abs(y) * 0.57);
      c.fillStyle = i % 3 ? "#fffedf95" : "#ffe49585";
      c.fillRect(x, cy + y, rand() * 13 + 1, rand() * 1.6 + 0.4);
    }
  }
  pool(c, 1500, 1280, 1100, 990, "#01132ba3");
}
// A travelling light gradient across uneven stone blocks along the actual edge.
function border(c, a, b, rand) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy);
  c.save();
  c.translate(...a);
  c.rotate(Math.atan2(dy, dx));
  for (let u = 0; u < len; ) {
    const step = Math.min(len - u, 15 + rand() * 21);
    c.fillStyle = "#1e322a";
    c.fillRect(u, -5, step, 10);
    c.fillStyle = rand() > 0.45 ? "#858451" : "#ae985a";
    c.fillRect(u + 0.6, -4, step - 1.4, 7);
    c.fillStyle = "#ffe292aa";
    c.fillRect(u + 1, -4, step - 2, 1.5);
    for (let i = 0; i < 7; i++) {
      const x = u + rand() * step,
        y = rand() * 6 - 1;
      c.fillStyle = i % 3 ? "#3f5922be" : "#bad76788";
      c.fillRect(x, y, rand() * 4 + 1, rand() * 3);
    }
    if (rand() < 0.42) {
      const y = -8 - rand() * 11;
      c.fillStyle = "#061d3088";
      c.beginPath();
      c.ellipse(u + 4, y, 8, 5, 0, 0, tau);
      c.fill();
      c.fillStyle = "#7298878a";
      c.beginPath();
      c.ellipse(u + 3, y - 1, 6, 4, 0, 0, tau);
      c.fill();
    }
    u += step;
  }
  c.restore();
}
export function paintGarden(c, map, path) {
  const rand = seeded(218);
  const [h, v] = map.shapes,
    L = h.x,
    R = h.x + h.w,
    T = v.y,
    B = v.y + v.h,
    l = v.x,
    r = v.x + v.w,
    t = h.y,
    b = h.y + h.h;
  const points = [
    [l, T],
    [r, T],
    [r, t],
    [R, t],
    [R, b],
    [r, b],
    [r, B],
    [l, B],
    [l, b],
    [L, b],
    [L, t],
    [l, t],
  ];
  c.save();
  path(c, map);
  c.lineJoin = "round";
  for (const [width, color] of [
    [96, "#36dcba17"],
    [60, "#8cfdcf29"],
    [34, "#b3f7b74b"],
    [15, "#152a32aa"],
  ]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.clip();
  material(c, "grass", 0.99, 0.6, L, T, R - L, B - T, "source-over");
  material(c, "canopy", 0.54, 1.53, L, T, R - L, B - T);
  for (let i = 0; i < 19; i++) {
    const x = rand() * 1450 + 270,
      y = rand() * 1340;
    pool(c, x, y, 150 + rand() * 260, 210, i % 2 ? "#f3e34f50" : "#072f20a6");
  }
  // Broken canopy shadows. Branch clusters graduate into translucent leaf tips.
  for (let i = 0; i < 50; i++) {
    const x = L + rand() * (R - L),
      y = T + rand() * (B - T);
    pool(c, x, y, 125, 96, "#082d2398");
    for (let j = 0; j < 11; j++) {
      const px = x + rand() * 174 - 87,
        py = y + rand() * 118 - 59;
      pool(c, px, py, 40, 24, "#15372173");
      for (let k = 0; k < 9; k++) {
        c.fillStyle = k % 4 ? "#072b1e31" : "#faff961d";
        c.beginPath();
        c.ellipse(
          px + rand() * 58 - 29,
          py + rand() * 23 - 12,
          4 + rand() * 6,
          3 + rand() * 2,
          -rand(),
          0,
          tau,
        );
        c.fill();
      }
    }
  }
  for (let i = 0; i < 830; i++) {
    const x = L + rand() * (R - L),
      y = T + rand() * (B - T);
    if (!map.walkable({ x, y }, 16)) continue;
    pool(c, x + 2, y + 2, 10, 5, "#0f230eca");
    if (i % 5) {
      for (let k = -2; k < 3; k++) {
        const h = 4 + rand() * 10;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + k, y - h, x + k * 4 + 3, y - h);
        c.quadraticCurveTo(x + k + 2, y - h * 0.6, x + 1, y);
        c.fillStyle = k % 2 ? "#acc851cc" : "#b3d54fb3";
        c.fill();
      }
    } else {
      const tint = ["#ffe88f", "#ffa99b", "#ffefd4", "#aee369"][i % 4];
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        c.fillStyle = tint;
        c.beginPath();
        c.ellipse(
          x + Math.cos(a) * 3,
          y + Math.sin(a) * 3,
          2.7,
          1.9,
          a,
          0,
          tau,
        );
        c.fill();
      }
      c.fillStyle = "#d19930";
      c.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
    }
  }
  for (let i = 0; i < 5; i++)
    shaft(c, 244 + i * 318, 0, 175, 1340, -0.48, "#fff79d33");
  for (const [w, clr] of [
    [50, "#07252022"],
    [24, "#071e2533"],
    [11, "#11251280"],
  ]) {
    path(c, map);
    c.strokeStyle = clr;
    c.lineWidth = w;
    c.stroke();
  }
  c.restore();
  points.forEach((p, i) => border(c, p, points[(i + 1) % points.length], rand));
}
