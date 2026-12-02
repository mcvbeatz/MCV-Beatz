// Reflow only when the available buttons change (forms, pickups, Pass). The
// controls themselves keep their existing pointer handlers and keyboard keys.
export function installAbilityLayout(root) {
  let previous = [],
    previousNote = null;
  const arrange = () => {
    const buttons = [...root.querySelectorAll(":scope > .ability")].filter(
      (b) => !b.hidden,
    );
    const note = !!root.querySelector("#passive-note:not([hidden])");
    if (
      note === previousNote &&
      buttons.length === previous.length &&
      buttons.every((button, i) => button === previous[i])
    )
      return;
    previous = buttons;
    previousNote = note;
    const extraRows = Math.max(0, Math.ceil((buttons.length - 5) / 3));
    const slots = [
      [1, 3],
      [1, 2],
      [2, 1],
      [3, 1],
      [1, 1],
    ];
    root.style.setProperty("--cluster-rows", 3 + extraRows);
    const wrap = root.closest(".game-wrap");
    wrap?.style.setProperty("--cluster-rows", 3 + extraRows);
    wrap?.style.setProperty("--note-space", note ? "64px" : "0px");
    root.style.setProperty("--cluster-leading", note ? "58px" : "");
    wrap?.style.setProperty(
      "--standard-rows",
      Math.max(1, Math.ceil(buttons.length / 2) + Number(note)),
    );
    buttons.forEach((button, index) => {
      const [row, col] =
        index < 5
          ? [slots[index][0] + extraRows, slots[index][1]]
          : [1 + Math.floor((index - 5) / 3), 1 + ((index - 5) % 3)];
      const area = `${row + Number(note)} / ${col}`;
      if (button.style.gridArea !== area) button.style.gridArea = area;
    });
  };
  const observer = new MutationObserver(arrange);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  arrange();
  return () => observer.disconnect();
}
