// CSS-pixel geometry, independent of canvas backing resolution and match state.
export function viewportGeometry({
  width,
  height,
  visual,
  preference = "auto",
  editing = false,
  layoutWidth = width,
  layoutHeight = height,
}) {
  const usable =
    visual &&
    Math.abs((visual.scale || 1) - 1) < 0.02 &&
    visual.width > 0 &&
    visual.height > 0;
  const w = usable ? visual.width : width,
    h = usable ? visual.height : height;
  const landscape =
    preference === "auto"
      ? editing
        ? layoutWidth >= layoutHeight
        : w >= h
      : preference === "landscape";
  const physicalLandscape = editing ? layoutWidth >= layoutHeight : w >= h;
  const angle =
    preference === "auto"
      ? 0
      : landscape && !physicalLandscape
        ? 90
        : !landscape && physicalLandscape
          ? -90
          : 0;
  return {
    width: angle ? h : w,
    height: angle ? w : h,
    angle,
    landscape,
    left: w / 2 + (usable ? visual.offsetLeft || 0 : 0),
    top: h / 2 + (usable ? visual.offsetTop || 0 : 0),
  };
}

// A software keyboard can shorten BOTH innerHeight and visualViewport.height.
// Remember the pre-focus geometry until the keyboard finishes closing. It is
// presentation-only state: no game resets, reconnections or preference changes.
export function createViewportTracker() {
  let resting = null, keyboardSession = false, orientationKey;
  return (input) => {
    const { width, height, visual, editing = false } = input;
    const physicalChange = orientationKey !== undefined &&
      input.orientationKey !== undefined && input.orientationKey !== orientationKey;
    if (!resting || physicalChange || Math.abs(width - resting.width) > 64) {
      resting = { width, height };
      keyboardSession = false;
    }
    if (input.orientationKey !== undefined) orientationKey = input.orientationKey;
    if (editing) keyboardSession = true;
    const visibleHeight = visual && Math.abs((visual.scale || 1) - 1) < .02
      ? visual.height : height;
    const keyboardStillClosing = keyboardSession && visibleHeight < resting.height * .82;
    if (!editing && !keyboardStillClosing) {
      resting = { width, height };
      keyboardSession = false;
    }
    return viewportGeometry({
      ...input,
      editing: editing || keyboardStillClosing,
      layoutWidth: resting.width,
      layoutHeight: resting.height,
    });
  };
}
