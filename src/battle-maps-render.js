import { paintGarden, waterBase } from "./environment/garden.js";
import { paintTower, lamps } from "./environment/tower.js";
import { pool } from "./environment/materials.js";
import { paintEvergreen, paintStadium, paintTurnpike } from "./event-render.js";
import { drawMinimapFighters, teamMapColor } from "./battle-awareness.js";
import { paintDungeonMap } from "./dungeon-render.js";
import { paintTempleMap } from "./temple-map-render.js";
import { paintSkykeepMap } from "./skykeep-map-render.js";
import { paintWaveMap } from "./wave-map-render.js";
import {
  paintVolcanicMap,
  drawVolcanicAmbience,
} from "./volcanic-map-render.js";
const TAU = Math.PI * 2;
export function floorPath(c, map) {
  c.beginPath();
  if (!map) {
    c.rect(135, 175, 754, 385);
  } else if (["corruption", "evergreen"].includes(map.kind)) {
    c.arc(map.cx, map.cy, map.radius - map.wallWidth / 2, 0, TAU);
  } else if (["gridiron", "turnpike"].includes(map.kind)) {
    const r = map.shapes[0];
    c.rect(r.x, r.y, r.w, r.h);
  } else if (map.kind === "temple" || map.kind === "skykeep") {
    const r = map.shapes[0];
    c.rect(r.x, r.y, r.w, r.h);
    for (const h of map.chasms || []) {
      c.moveTo(h.x + h.r, h.y);
      c.arc(h.x, h.y, h.r, 0, TAU, true);
    }
  } else if (map.kind === "dungeon") {
    for (const s of map.shapes) c.rect(s.x, s.y, s.w, s.h);
  } else if (map.kind === "waves") {
    c.moveTo(100, 175);
    for (let i = 0; i < 3; i++) {
      const r = map.rooms[i];
      c.lineTo(r.x + r.w, r.y);
      if (i < 2) {
        c.lineTo(r.x + r.w, 410);
        c.lineTo(map.rooms[i + 1].x, 410);
        c.lineTo(map.rooms[i + 1].x, 175);
      }
    }
    c.lineTo(3200, 825);
    for (let i = 2; i >= 0; i--) {
      const r = map.rooms[i];
      c.lineTo(r.x, 825);
      if (i > 0) {
        c.lineTo(r.x, 590);
        c.lineTo(map.rooms[i - 1].x + 800, 590);
        c.lineTo(map.rooms[i - 1].x + 800, 825);
      }
    }
    c.closePath();
  } else if (map.kind === "volcano") {
    c.arc(map.cx, map.cy, map.shapes[0].r, 0, TAU);
  } else if (map.kind === "garden") {
    const [h, v] = map.shapes,
      right = h.x + h.w,
      bottom = h.y + h.h,
      vr = v.x + v.w,
      vb = v.y + v.h;
    const points = [
      [v.x, v.y],
      [vr, v.y],
      [vr, h.y],
      [right, h.y],
      [right, bottom],
      [vr, bottom],
      [vr, vb],
      [v.x, vb],
      [v.x, bottom],
      [h.x, bottom],
      [h.x, h.y],
      [v.x, h.y],
    ];
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  } else {
    // Continuous silhouette of the circles joined by the 180-unit bridge.
    const [large, small, bridge] = map.shapes,
      half = bridge.h / 2;
    const a = Math.asin(half / large.r),
      b = Math.asin(half / small.r);
    c.arc(large.x, large.y, large.r, a, TAU - a);
    c.lineTo(small.x - Math.sqrt(small.r ** 2 - half ** 2), bridge.y);
    c.arc(small.x, small.y, small.r, Math.PI + b, Math.PI - b);
    c.closePath();
  }
}
let lantern;
function lamp(c, x, y, t = 0) {
  if (!lantern) {
    lantern = document.createElement("canvas");
    lantern.width = lantern.height = 180;
    const tile = lantern.getContext("2d");
    tile.scale(2, 2);
    paintLantern(tile, 45, 45);
  }
  c.drawImage(lantern, x - 45, y - 45 + Math.sin(t + x * 0.02) * 4, 90, 90);
}
function paintLantern(c, x, y) {
  pool(c, x, y, 44, 44, "#ffc055ce");
  c.translate(x, y);
  c.scale(1.38, 1.38);
  c.translate(-x, -y);
  c.strokeStyle = "#b49c73";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y - 23);
  c.lineTo(x + 9, y - 10);
  c.lineTo(x + 7, y + 10);
  c.lineTo(x, y + 17);
  c.lineTo(x - 7, y + 10);
  c.lineTo(x - 9, y - 10);
  c.closePath();
  c.fillStyle = "#29293e";
  c.fill();
  c.stroke();
  c.fillStyle = "#ffdb8f";
  c.fillRect(x - 4, y - 8, 8, 16);
  c.fillStyle = "#fff5d1";
  c.fillRect(x - 1, y - 7, 2, 13);
  c.fillStyle = "#e89435";
  c.fillRect(x - 7, y - 7, 2, 13);
  c.fillRect(x + 5, y - 7, 2, 13);
  c.fillStyle = "#f9c967";
  c.fillRect(x - 9, y - 10, 18, 1);
  c.fillRect(x - 7, y + 9, 14, 1);
  pool(c, x, y, 11, 19, "#fffbcee6");
}
export function paintBattleMap(c, map) {
  if (map.kind === "evergreen") return paintEvergreen(c, map);
  if (map.kind === "gridiron") return paintStadium(c, map);
  if (map.kind === "turnpike") return paintTurnpike(c, map);
  if (map.kind === "dungeon") return paintDungeonMap(c, map, floorPath);
  if (map.kind === "skykeep") return paintSkykeepMap(c, map, floorPath);
  if (map.kind === "temple") return paintTempleMap(c, map);
  if (map.kind === "waves") return paintWaveMap(c, map, floorPath);
  if (map.kind === "volcano") return paintVolcanicMap(c, map);
  const garden = map.kind === "garden";
  c.fillStyle = garden ? "#123b48" : "#070916";
  c.fillRect(0, 0, map.width, map.height);
  if (garden) {
    const water = c.createRadialGradient(1024, 680, 100, 1024, 680, 1080);
    water.addColorStop(0, "#327e87");
    water.addColorStop(1, "#102e43");
    c.fillStyle = water;
    c.fillRect(0, 0, map.width, map.height);
    waterBase(c, map);
    // Submerged bases, reflections and tall weathered stone columns.
    for (const x of [475, 610, 1438, 1573])
      for (const y of [165, 285, 1090, 1210]) {
        pool(c, x + 6, y + 12, 62, 21, "#082939c9");
        c.fillStyle = "#061e2c55";
        c.beginPath();
        c.ellipse(x + 12, y + 22, 32, 13, 0, 0, TAU);
        c.fill();
        c.strokeStyle = "#9bdac844";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(x, y + 7, 29, 10, 0, 0, TAU);
        c.stroke();
        c.fillStyle = "#243c43";
        c.fillRect(x - 19, y - 2, 38, 12);
        c.fillStyle = "#536869";
        c.fillRect(x - 13, y - 77, 26, 77);
        c.fillStyle = "#728281";
        c.fillRect(x - 13, y - 77, 8, 77);
        c.fillStyle = "#314c53";
        c.fillRect(x + 6, y - 77, 7, 77);
        c.fillStyle = "#91a19a";
        c.fillRect(x - 20, y - 85, 40, 10);
        c.fillStyle = "#b8c6ac";
        c.fillRect(x - 18, y - 86, 36, 3);
        c.fillStyle = "#426756";
        c.fillRect(x - 13, y - 30, 6, 23);
      }
  } else {
    const abyss = c.createRadialGradient(1024, 680, 200, 1024, 680, 1000);
    abyss.addColorStop(0, "#020410");
    abyss.addColorStop(0.7, "#090d20");
    abyss.addColorStop(1, "#1d1b3300");
    c.fillStyle = abyss;
    c.fillRect(0, 0, 2048, 1360);
    // Receding concentric masonry courses establish a tall, hollow tower.
    c.save();
    c.beginPath();
    c.rect(0, 0, 2048, 1360);
    c.ellipse(1024, 680, 1010, 670, 0, 0, TAU, true);
    c.clip("evenodd");
    c.fillStyle = "#313047";
    c.fillRect(0, 0, 2048, 1360);
    c.restore();
    for (let tier = 0; tier < 12; tier++) {
      const rx = 1010 - tier * 3,
        ry = 670 - tier * 3;
      c.strokeStyle = ["#777082", "#37354e", "#514c64"][tier % 3];
      c.lineWidth = 7;
      c.beginPath();
      c.ellipse(1024, 680, rx, ry, 0, 0, TAU);
      c.stroke();
      c.strokeStyle = "#121529";
      c.lineWidth = 2;
      for (let i = 0; i < 56; i++) {
        const angle = ((i + (tier % 2) * 0.5) * TAU) / 56;
        c.beginPath();
        c.moveTo(1024 + Math.cos(angle) * rx, 680 + Math.sin(angle) * ry);
        c.lineTo(
          1024 + Math.cos(angle) * (rx - 6),
          680 + Math.sin(angle) * (ry - 6),
        );
        c.stroke();
      }
    }
    for (let i = 0; i < 24; i++) {
      const angle = (i * TAU) / 24;
      c.strokeStyle = "#55516e";
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(1024 + Math.cos(angle) * 1000, 680 + Math.sin(angle) * 660);
      c.lineTo(1024 + Math.cos(angle) * 975, 680 + Math.sin(angle) * 635);
      c.stroke();
    }
  }
  // Raised floor edge, with the same silhouette used by collision.
  c.save();
  c.translate(0, garden ? 12 : 22);
  floorPath(c, map);
  c.fillStyle = garden ? "#172d32" : "#1e2338";
  c.fill();
  c.restore();
  floorPath(c, map);
  c.fillStyle = garden ? "#5b8149" : "#d2d3d9";
  c.fill();
  if (garden) paintGarden(c, map, floorPath);
  else paintTower(c, map, floorPath);
}
export function drawBattleAmbience(c, map, time) {
  if (map.kind === "volcano") return drawVolcanicAmbience(c, map, time);
  if (map.kind !== "tower") return;
  // All lamps occupy the open gap, clear of both platform and tower masonry.
  for (const [x, y] of lamps) lamp(c, x, y, time);
}
export function drawBattleMinimap(
  c,
  game,
  width,
  height,
  portrait,
  placement = null,
) {
  const map = game.map,
    w = Math.min(
      136,
      width * 0.25,
      placement
        ? (placement.maxHeight * map.width) / map.height
        : portrait
          ? 136
          : (height * 0.22 * map.width) / map.height,
    ),
    h = (w * map.height) / map.width;
  const x = width - w - (placement?.right ?? 10),
    y = placement?.top ?? (portrait ? 10 : 82),
    scale = w / map.width;
  c.save();
  c.translate(x, y);
  c.fillStyle = "#091321de";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#9caeaa";
  c.strokeRect(0, 0, w, h);
  c.save();
  c.scale(scale, scale);
  if (map.kind === "turnpike") {
    c.beginPath();
    map.track.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.strokeStyle = "#8db9df";
    c.lineWidth = 100;
    c.stroke();
  } else floorPath(c, map);
  c.fillStyle =
    map.kind === "volcano"
      ? "#a48270"
      : map.kind === "garden"
        ? "#87a565"
        : "#bdc4dc";
  if (map.kind !== "turnpike") c.fill();
  c.restore();
  if (game.ball) {
    c.fillStyle = "#ffe0a0";
    c.beginPath();
    c.arc(game.ball.x * scale, game.ball.y * scale, 3, 0, TAU);
    c.fill();
  }
  if (game.mode === "dungeon") {
    const target = game.dungeon.hasKey
      ? { x: map.gates[1].x, y: map.gates[1].y + 85 }
      : game.dungeon.key && !game.dungeon.key.collected
        ? game.dungeon.key
        : game.fighters.find(
            (a) =>
              a.dungeonRole &&
              a.alive &&
              (!a.dungeonSection || a.dungeonSection <= map.dungeonStage),
          );
    if (target) {
      c.fillStyle = "#f7d67e";
      c.fillRect(target.x * scale - 2, target.y * scale - 2, 4, 4);
    }
  }
  if (game.waveTravel) {
    c.strokeStyle = "#a6ffe0";
    c.beginPath();
    c.arc(game.waveRally.x * scale, game.waveRally.y * scale, 4, 0, TAU);
    c.stroke();
  }
  for (const base of game.warBases || []) {
    c.strokeStyle = teamMapColor(base.team, game.player);
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(base.x * scale, base.y * scale, 4, 0, TAU);
    c.stroke();
  }
  for (const flag of game.flags) {
    c.fillStyle = teamMapColor(flag.team, game.player);
    c.fillRect(flag.x * scale - 2, flag.y * scale - 2, 4, 4);
  }
  for (const p of game.portals.portals) {
    c.fillStyle = "#d4fff4";
    c.fillRect(p.x * scale - 1.5, p.y * scale - 1.5, 3, 3);
  }
  if (game.spectatorFocus) {
    const focus = game.spectatorFocus;
    c.strokeStyle = "#b3edff";
    c.lineWidth = 1;
    c.strokeRect(focus.x * scale - 5, focus.y * scale - 4, 10, 8);
  }
  drawMinimapFighters(c, game, scale);
  c.restore();
}
