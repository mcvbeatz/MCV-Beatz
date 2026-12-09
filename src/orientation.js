import { createViewportTracker } from "./viewport.js";
const measureViewport = createViewportTracker();
let preference = "landscape",
  angle = 0,
  geometryKey = "";
const root = document.createElement("div");
root.id = "orientation-root";
for (const child of [...document.body.children])
  if (child.tagName !== "SCRIPT") root.append(child);
document.body.prepend(root);
export function setOrientation(value = preference) {
  preference = value;
  const v = measureViewport({
    width: innerWidth,
    height: innerHeight,
    visual: window.visualViewport,
    preference,
    orientationKey: window.screen.orientation?.angle ?? window.orientation,
    editing: !!document.activeElement?.matches(
      "input, textarea, [contenteditable=true]",
    ),
  });
  angle = v.angle;
  for (const [key, val] of Object.entries({
    "app-width": `${v.width}px`,
    "app-height": `${v.height}px`,
    "app-left": `${v.left}px`,
    "app-top": `${v.top}px`,
    "app-rotation": `${angle}deg`,
  }))
    document.documentElement.style.setProperty(`--${key}`, val);
  root.dataset.orientation = v.landscape ? "landscape" : "portrait";
  document.body.classList.toggle("portrait-play", !v.landscape);
  root.dataset.rotation = String(angle);
  const key = JSON.stringify(v);
  if (key !== geometryKey) {
    geometryKey = key;
    window.dispatchEvent(new Event("appviewportchange"));
  }
}
export const orientationAngle = () => angle;
export function orientationPoint(el, x, y) {
  const r = el.getBoundingClientRect();
  return angle === 90
    ? { x: y - r.top, y: r.right - x }
    : angle === -90
      ? { x: r.bottom - y, y: x - r.left }
      : { x: x - r.left, y: y - r.top };
}
// Safari can report the layout viewport and visual viewport on different frames.
// Re-measure on either event and once after rotation/fullscreen settles.
let scheduled = 0,
  settled = 0;
function refreshViewport() {
  cancelAnimationFrame(scheduled);
  scheduled = requestAnimationFrame(() => {
    setOrientation();
  });
}
function settleViewport() {
  refreshViewport();
  clearTimeout(settled);
  settled = setTimeout(refreshViewport, 250);
}
// Focus arrives before native keyboard resize, giving us the unshortened layout.
// Defer focusout measurement so moving between inputs never unlocks the axes.
document.addEventListener("focusin", () => setOrientation());
document.addEventListener("focusout", settleViewport);
window.addEventListener("resize", settleViewport);
window.addEventListener("orientationchange", settleViewport);
window.screen.orientation?.addEventListener("change", settleViewport);
window.visualViewport?.addEventListener("resize", settleViewport);
window.visualViewport?.addEventListener("scroll", refreshViewport);
document.addEventListener("fullscreenchange", settleViewport);
new ResizeObserver(refreshViewport).observe(document.documentElement);
for (const event of ["gesturestart", "gesturechange"])
  document.addEventListener(event, (e) => e.preventDefault(), {
    passive: false,
  });
document.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
);
setOrientation();

// Native touch scrolling follows physical screen axes on some rotated browsers.
// Translate drags into the app's coordinates; plain taps still reach buttons.
const scrollBindings = new WeakSet();
export function enableOrientedScroll(el, axis = "y") {
  if (scrollBindings.has(el)) return;
  scrollBindings.add(el);
  let drag = null,
    suppressClick = false;
  const position = axis === "x" ? "scrollLeft" : "scrollTop";
  el.addEventListener("pointerdown", (e) => {
    if (drag) return;
    suppressClick = false;
    if (!angle || e.pointerType === "mouse") return;
    const overflow =
      axis === "x"
        ? el.scrollWidth > el.clientWidth
        : el.scrollHeight > el.clientHeight;
    if (!overflow) return;
    drag = {
      id: e.pointerId,
      angle,
      startPoint: orientationPoint(el, e.clientX, e.clientY),
      start: orientationPoint(el, e.clientX, e.clientY)[axis],
      scroll: el[position],
      moved: false,
      button: e.target.closest("button"),
    };
  });
  el.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.angle !== angle) {
        drag = null;
        return;
      }
      const point = orientationPoint(el, e.clientX, e.clientY);
      const delta = point[axis] - drag.start;
      const otherAxis = axis === "x" ? "y" : "x";
      const cross = point[otherAxis] - drag.startPoint[otherAxis];
      if (
        !drag.moved &&
        Math.abs(cross) > 8 &&
        Math.abs(cross) > Math.abs(delta)
      ) {
        drag = null;
        return;
      }
      if (!drag.moved && Math.abs(delta) < 8) return;
      if (!drag.moved) {
        drag.moved = true;
        el.setPointerCapture(e.pointerId);
      }
      e.preventDefault();
      el[position] = drag.scroll - delta;
    },
    { passive: false },
  );
  const end = (e) => {
    if (drag?.id !== e.pointerId) return;
    const tapButton =
      e.type === "pointerup" && !drag.moved ? drag.button : null;
    suppressClick = drag.moved;
    drag = null;
    // Rotated touch scrollers can swallow the first compatibility click after
    // a drag. Activate a stationary button tap directly, once per gesture.
    if (tapButton && el.contains(tapButton) && !tapButton.disabled) {
      e.preventDefault();
      tapButton.click();
      suppressClick = true;
    }
  };
  for (const event of ["pointerup", "pointercancel"])
    el.addEventListener(event, end);
  el.addEventListener("lostpointercapture", (e) => {
    // Ignore the child button losing its implicit capture when the scroller takes over.
    if (e.target === el) end(e);
  });
  el.addEventListener(
    "click",
    (e) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  el.addEventListener(
    "wheel",
    (e) => {
      if (!angle || e.ctrlKey || e.defaultPrevented) return;
      if (axis === "x" && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) return;
      if (axis === "x") e.stopPropagation();
      e.preventDefault();
      el[position] +=
        (axis === "x" ? e.deltaX || e.deltaY : e.deltaY || e.deltaX) *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
    },
    { passive: false },
  );
}
