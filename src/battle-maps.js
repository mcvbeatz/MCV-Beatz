import { configureDungeonMap } from "./dungeon-map.js";
// Shared floor geometry for rendering, placement, collision and AI navigation.
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const BATTLE_MAP_IDS = ["garden", "tower"];
export const MATCH_MAP_IDS = ["classic", ...BATTLE_MAP_IDS];
export function createBattleMap(
  id = BATTLE_MAP_IDS[Math.floor(Math.random() * 2)],
) {
  if (
    ![
      ...BATTLE_MAP_IDS,
      "volcano",
      "waves",
      "temple",
      "skykeep",
      "dungeon",
    ].includes(id)
  )
    throw new Error(`Unknown battle map: ${id}`);
  const garden = id === "garden",
    volcano = id === "volcano";
  const map = {
    kind: id,
    name: volcano
      ? "The Ember Caldera"
      : garden
        ? "The Crosswater Garden"
        : "The Astral Tower",
    width: 2048,
    height: 1360,
    cx: 1024,
    cy: 680,
    // Both floors have approximately the maze's 1.16 million square units.
    bounds: volcano
      ? { left: 334, top: 0, width: 1380, height: 1360 }
      : garden
        ? { left: 336, top: 0, width: 1376, height: 1360 }
        : { left: 110, top: 0, width: 1890, height: 1360 },
    shapes: volcano
      ? [{ x: 1024, y: 680, r: 590 }]
      : garden
        ? [
            { x: 416, y: 355, w: 1216, h: 650 },
            { x: 699, y: 72, w: 650, h: 1216 },
          ]
        : [
            { x: 760, y: 680, r: 545 },
            { x: 1680, y: 680, r: 250 },
            { x: 1200, y: 590, w: 400, h: 180 },
          ],
    portals: [],
  };
  if (id === "temple") {
    map.name = "The Moonveil Temple";
    map.bounds = { left: 200, top: 0, width: 1648, height: 1360 };
    map.shapes = [{ x: 354, y: 230, w: 1340, h: 900 }];
  }
  if (id === "skykeep") {
    map.name = "The Skybreak Keep";
    map.bounds = { left: 160, top: 0, width: 1728, height: 1360 };
    map.shapes = [{ x: 324, y: 210, w: 1400, h: 940 }];
    // The floor admits bodies into holes so grounded fighters can fall.
    // Chasms are hazards, not collision walls; broad lanes remain between them.
    map.chasms = [
      [750, 440, 64],
      [1060, 380, 60],
      [1350, 465, 72],
      [850, 690, 70],
      [1210, 730, 66],
      [710, 945, 65],
      [1030, 1000, 62],
      [1390, 945, 68],
    ].map(([x, y, r], id) => ({ id, kind: "chasm", x, y, r, field: true }));
  }
  if (id === "waves") {
    Object.assign(map, {
      name: "The Threefold Bastion",
      width: 3300,
      height: 1000,
      cx: 1650,
      cy: 500,
      bounds: { left: 0, top: 0, width: 3300, height: 1000 },
      rooms: [100, 1250, 2400].map((x) => ({ x, y: 175, w: 800, h: 650 })),
      activeRoom: 0,
    });
    map.shapes = [
      ...map.rooms,
      { x: 850, y: 410, w: 450, h: 180 },
      { x: 2000, y: 410, w: 450, h: 180 },
    ];
    map.inRoom = (p, index, r = 13) => {
      const room = map.rooms[index];
      return (
        p.x >= room.x + r &&
        p.x <= room.x + room.w - r &&
        p.y >= room.y + r &&
        p.y <= room.y + room.h - r
      );
    };
  }
  if (id === "dungeon") configureDungeonMap(map);
  // Map geometry is fixed. Only room access changes during a match.
  const selectFloor = () =>
    id === "dungeon"
      ? map.shapes.filter((s) => !s.section || s.section <= map.dungeonStage)
      : map.activeRoom != null
        ? [map.rooms[map.activeRoom]]
        : map.travelRooms
          ? map.shapes.filter(
              (s) =>
                s.x >= map.rooms[map.travelRooms[0]].x &&
                s.x + s.w <= map.rooms[map.travelRooms[1]].x + 800,
            )
          : map.shapes;
  let floor, stage, active, from, to;
  function floorShapes() {
    if (
      !floor ||
      stage !== map.dungeonStage ||
      active !== map.activeRoom ||
      from !== map.travelRooms?.[0] ||
      to !== map.travelRooms?.[1]
    ) {
      stage = map.dungeonStage;
      active = map.activeRoom;
      from = map.travelRooms?.[0];
      to = map.travelRooms?.[1];
      floor = selectFloor();
    }
    return floor;
  }
  // Per-map scratch for synchronous segment tests. Keep intervals ordered
  // during insertion (usually only one or two components intersect).
  const starts = [],
    ends = [];
  // A body must fit wholly inside a component. Components overlap generously,
  // so the seams are continuous while bodies cannot clip the re-entrant edges.
  map.walkable = (p, r = 13) =>
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    floorShapes().some((s) =>
      s.r
        ? distance(p, s) <= s.r - r
        : p.x >= s.x + r &&
          p.x <= s.x + s.w - r &&
          p.y >= s.y + r &&
          p.y <= s.y + s.h - r,
    );
  map.nearest = (p, r = 13) => {
    if (map.walkable(p, r)) return { x: p.x, y: p.y };
    return floorShapes()
      .map((s) => {
        if (!s.r)
          return {
            x: clamp(p.x, s.x + r, s.x + s.w - r),
            y: clamp(p.y, s.y + r, s.y + s.h - r),
          };
        const d = distance(p, s) || 1,
          scale = Math.min(1, (s.r - r - 0.01) / d);
        return { x: s.x + (p.x - s.x) * scale, y: s.y + (p.y - s.y) * scale };
      })
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
  };
  map.lineClear = (a, b, r = 13) => {
    if (!map.walkable(a, r) || !map.walkable(b, r)) return false;
    // Exact segment coverage by the union of the eroded convex components.
    const dx = b.x - a.x,
      dy = b.y - a.y,
      length2 = dx * dx + dy * dy;
    if (!length2) return true;
    let count = 0;
    for (const s of floorShapes()) {
      let lo = 0,
        hi = 1;
      if (s.r) {
        const x = a.x - s.x,
          y = a.y - s.y;
        const dot = x * dx + y * dy;
        const disc = dot * dot - length2 * (x * x + y * y - (s.r - r) ** 2);
        if (disc < 0) continue;
        lo = Math.max(0, (-dot - Math.sqrt(disc)) / length2);
        hi = Math.min(1, (-dot + Math.sqrt(disc)) / length2);
      } else {
        const left = s.x + r,
          right = s.x + s.w - r,
          top = s.y + r,
          bottom = s.y + s.h - r;
        if (dx) {
          const x1 = (left - a.x) / dx,
            x2 = (right - a.x) / dx;
          lo = Math.max(lo, Math.min(x1, x2));
          hi = Math.min(hi, Math.max(x1, x2));
          if (hi < lo) continue;
        } else if (a.x < left || a.x > right) continue;
        if (dy) {
          const y1 = (top - a.y) / dy,
            y2 = (bottom - a.y) / dy;
          lo = Math.max(lo, Math.min(y1, y2));
          hi = Math.min(hi, Math.max(y1, y2));
        } else if (a.y < top || a.y > bottom) continue;
      }
      if (hi < lo) continue;
      if (lo === 0 && hi === 1) return true;
      let i = count++;
      while (i && starts[i - 1] > lo) {
        starts[i] = starts[i - 1];
        ends[i] = ends[i - 1];
        i--;
      }
      starts[i] = lo;
      ends[i] = hi;
    }
    let covered = 0;
    for (let i = 0; i < count; i++) {
      const lo = starts[i],
        hi = ends[i];
      if (lo > covered + 1e-9) return false;
      covered = Math.max(covered, hi);
      if (covered >= 1 - 1e-9) return true;
    }
    return false;
  };
  map.move = (a, x, y) => {
    const start = { x: a.x, y: a.y };
    const steps = Math.max(1, Math.ceil(distance(a, { x, y }) / 6));
    const dx = (x - a.x) / steps,
      dy = (y - a.y) / steps;
    for (let i = 0; i < steps; i++) {
      if (map.walkable({ x: a.x + dx, y: a.y + dy })) {
        a.x += dx;
        a.y += dy;
      } else {
        if (map.walkable({ x: a.x + dx, y: a.y })) a.x += dx;
        if (map.walkable({ x: a.x, y: a.y + dy })) a.y += dy;
      }
    }
    return distance(start, a);
  };
  const nodes =
    id === "dungeon"
      ? map.navigation
      : id === "waves"
        ? [250, 750, 1400, 1900, 2550, 3050].map((x) => [x, 500])
        : volcano || id === "temple" || id === "skykeep"
          ? [[1024, 680]]
          : garden
            ? [
                [735, 391],
                [1313, 391],
                [735, 969],
                [1313, 969],
                [1024, 680],
              ]
            : [
                [760, 680],
                [1240, 630],
                [1240, 730],
                [1490, 630],
                [1490, 730],
                [1680, 680],
              ];
  map.nodes = nodes.map(([x, y]) => ({ x, y }));
  const initialRoom = map.activeRoom;
  const initialStage = map.dungeonStage;
  if (id === "dungeon") map.dungeonStage = 2;
  map.activeRoom = null;
  const edges = map.nodes.map((a) =>
    map.nodes.map((b) => (map.lineClear(a, b, 18) ? distance(a, b) : Infinity)),
  );
  map.activeRoom = initialRoom;
  map.dungeonStage = initialStage;
  let dungeonEdges, edgeStage;
  map.route = (from, to) => {
    const goal = map.nearest(to, 18);
    if (map.lineClear(from, goal)) return goal;
    // Door changes invalidate the graph once, not on every enemy movement frame.
    if (id === "dungeon" && edgeStage !== map.dungeonStage) {
      edgeStage = map.dungeonStage;
      dungeonEdges = map.nodes.map((a, i) =>
        map.nodes.map((b, j) =>
          Number.isFinite(edges[i][j]) && map.lineClear(a, b, 18)
            ? edges[i][j]
            : Infinity,
        ),
      );
    }
    const routeEdges = id === "dungeon" ? dungeonEdges : edges;
    const costs = map.nodes.map((n) =>
      map.lineClear(from, n) ? distance(from, n) : Infinity,
    );
    const first = map.nodes.map((_, i) => i),
      visited = new Set();
    let best = Infinity,
      result = from;
    for (let k = 0; k < nodes.length; k++) {
      let i = -1;
      for (let j = 0; j < nodes.length; j++)
        if (!visited.has(j) && (i < 0 || costs[j] < costs[i])) i = j;
      if (i < 0 || !Number.isFinite(costs[i])) break;
      visited.add(i);
      const total = costs[i] + distance(map.nodes[i], goal);
      if (total < best && map.lineClear(map.nodes[i], goal)) {
        best = total;
        result = map.nodes[first[i]];
      }
      for (let j = 0; j < nodes.length; j++) {
        const cost = costs[i] + routeEdges[i][j];
        if (cost < costs[j]) {
          costs[j] = cost;
          first[j] = first[i];
        }
      }
    }
    return { x: result.x, y: result.y };
  };
  map.safeExit = (portal, dx, dy) => {
    const angle = Math.atan2(dy, dx);
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const p = {
        x: portal.x + Math.cos(angle + turn) * 49,
        y: portal.y + Math.sin(angle + turn) * 49,
      };
      if (map.lineClear(portal, p)) return p;
    }
    return map.nearest(portal);
  };
  map.teamSpawn = (team, i, count) => ({
    x: garden || volcano ? (team === 0 ? 560 : 1488) : team === 0 ? 460 : 1700,
    y: 680 + (i - (count - 1) / 2) * 56,
  });
  map.spawn = (i, count) => {
    if (garden || volcano) {
      const angle = Math.PI + (i * Math.PI * 2) / count;
      return map.nearest(
        { x: 1024 + Math.cos(angle) * 485, y: 680 + Math.sin(angle) * 485 },
        36,
      );
    }
    if (i >= Math.ceil(count * 0.75))
      return { x: 1680, y: 610 + (i - Math.ceil(count * 0.75)) * 100 };
    const angle = Math.PI + (i * Math.PI * 2) / Math.ceil(count * 0.75);
    return { x: 760 + Math.cos(angle) * 380, y: 680 + Math.sin(angle) * 380 };
  };
  map.flagHomes = garden
    ? [
        { x: 500, y: 680 },
        { x: 1548, y: 680 },
      ]
    : [
        { x: 380, y: 680 },
        { x: 1820, y: 680 },
      ];
  map.capturePoints = garden
    ? [
        { x: 590, y: 680 },
        { x: 1024, y: 245 },
        { x: 1458, y: 680 },
        { x: 1024, y: 1115 },
      ]
    : [
        { x: 650, y: 355 },
        { x: 650, y: 1005 },
        { x: 1190, y: 680 },
        { x: 1750, y: 680 },
      ];
  map.shardSpots = garden
    ? [
        [1024, 275],
        [1024, 1085],
        [800, 500],
        [1248, 500],
        [800, 860],
        [1248, 860],
        [1024, 610],
        [1024, 750],
      ]
    : [
        [650, 360],
        [650, 1000],
        [1000, 450],
        [1000, 910],
        [1300, 680],
        [1480, 680],
        [1680, 540],
        [1680, 820],
      ];
  map.shardSpots = map.shardSpots.map(([x, y]) => ({ x, y }));
  if (id === "temple" || id === "skykeep") {
    map.teamSpawn = (team, i, count) => ({
      x: team === 0 ? 500 : 1548,
      y: 680 + (i - (count - 1) / 2) * 56,
    });
  }
  if (id === "waves") {
    map.teamSpawn = (team, i, count) => ({
      x: map.rooms[map.activeRoom ?? 0].x + (team === 0 ? 150 : 650),
      y: 500 + (i - (count - 1) / 2) * 65,
    });
  }
  if (id === "dungeon") map.teamSpawn = () => ({ ...map.entry });
  return map;
}
