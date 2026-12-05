import { battleControlGeometry } from "./battle-control-geometry.js";
// One measured layout per resize/form/layout change, never one per render frame.
export function installAbilityLayout(root) {
  const wrap = root.closest(".game-wrap"),
    panel = wrap.closest(".arena-panel");
  const canvas = wrap.querySelector("#game"),
    controls = root.parentElement;
  const orientation = document.getElementById("orientation-root");
  let frame = 0,
    last = "",
    previousButtons = [];
  const position = (el, r) => {
    for (const [key, value] of Object.entries({
      left: r.x,
      top: r.y,
      width: r.width,
      height: r.height,
    }))
      el.style.setProperty(`--control-${key}`, `${value}px`);
  };
  const arrange = () => {
    frame = 0;
    const active =
      document.body.dataset.screen === "battle" &&
      document.body.dataset.lobby !== "true";
    if (!active) {
      if (last) {
        delete canvas.battleLayout;
        delete wrap.battleLayout;
        last = "";
        previousButtons = [];
      }
      return;
    }
    const buttons = [...root.querySelectorAll(":scope > .ability")].filter(
      (b) => !b.hidden,
    );
    const w = wrap.clientWidth,
      h = wrap.clientHeight;
    const forms = wrap.querySelectorAll(".form-button").length;
    const portrait = orientation.dataset.orientation === "portrait",
      layout = document.body.dataset.abilityLayout || "standard";
    const style = getComputedStyle(wrap);
    const physical = ["top", "right", "bottom", "left"].map(
      (k) => parseFloat(style.getPropertyValue(`--native-safe-${k}`)) || 0,
    );
    const shift =
      orientation.dataset.rotation === "90"
        ? 1
        : orientation.dataset.rotation === "-90"
          ? 3
          : 0;
    const safe = Object.fromEntries(
      ["top", "right", "bottom", "left"].map((k, i) => [
        k,
        physical[(i + shift) % 4],
      ]),
    );
    const key = JSON.stringify([
      w,
      h,
      portrait,
      layout,
      buttons.map((b) => b.id),
      forms,
      safe,
    ]);
    if (key === last || !w || !h) return;
    last = key;
    previousButtons = buttons;
    const g = battleControlGeometry({
      width: w,
      height: h,
      portrait,
      count: buttons.length,
      forms,
      safe,
    });
    wrap.battleLayout = g;
    canvas.battleLayout = { focus: g.focus, minimap: g.minimap, portrait };
    wrap.dataset.controlCount = String(buttons.length);
    wrap.dataset.denseControls = String(g.dense);
    wrap.style.setProperty("--battle-band", `${g.band}px`);
    for (const [k, v] of Object.entries(safe))
      panel.style.setProperty(`--battle-safe-${k}`, `${v}px`);
    position(canvas, g.canvas);
    position(controls.querySelector(".stick-area"), g.joy);
    position(controls.querySelector("#attack-btn"), g.strike);
    buttons.forEach((b, i) =>
      position(b, g[layout === "cluster" ? "cluster" : "standard"][i]),
    );
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(arrange);
  };
  const observer = new MutationObserver(() => {
    if (
      document.body.dataset.screen !== "battle" ||
      document.body.dataset.lobby === "true"
    )
      return;
    const buttons = [...root.querySelectorAll(":scope > .ability")].filter(
      (b) => !b.hidden,
    );
    if (
      buttons.length !== previousButtons.length ||
      buttons.some((b, i) => b !== previousButtons[i])
    )
      schedule();
  });
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  const state = new MutationObserver(schedule);
  state.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-screen", "data-lobby", "data-ability-layout"],
  });
  state.observe(orientation, {
    attributes: true,
    attributeFilter: ["data-orientation", "data-rotation"],
  });
  state.observe(wrap.querySelector("#skill-switcher"), { childList: true });
  const resize = new ResizeObserver(schedule);
  resize.observe(wrap);
  window.addEventListener("appviewportchange", schedule);
  schedule();
  return () => {
    observer.disconnect();
    state.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("appviewportchange", schedule);
  };
}
