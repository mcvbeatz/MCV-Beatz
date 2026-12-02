// CSS-pixel geometry, independent of canvas backing resolution and match state.
export function viewportGeometry({
  width,
  height,
  visual,
  preference = "auto",
  editing = false,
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
        ? width >= height
        : w >= h
      : preference === "landscape";
  const angle =
    preference === "auto"
      ? 0
      : landscape && h > w
        ? 90
        : !landscape && w > h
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
