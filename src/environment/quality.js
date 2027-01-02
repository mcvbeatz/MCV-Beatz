const labels = {
  shake: "Screen shake",
  motionTrails: "Motion trails",
  dynamicLighting: "Dynamic lighting",
  reflections: "Reflections",
  particles: "Environmental particles",
  reducedFlash: "Reduced flashing effects",
  reducedMotion: "Reduced motion",
};
const presets = ["performance", "balanced", "ultra"];
export function graphicsSettings(raw) {
  const settings = {
    preset: presets.includes(raw?.preset) ? raw.preset : "auto",
    shake: false,
    motionTrails: true,
    dynamicLighting: true,
    reflections: true,
    particles: true,
    reducedFlash: false,
    reducedMotion: false,
  };
  for (const key of Object.keys(labels))
    if (typeof raw?.[key] === "boolean") settings[key] = raw[key];
  return settings;
}
export function installGraphics(container, settings, save) {
  const group = document.createElement("fieldset");
  group.className = "graphics-settings";
  group.innerHTML =
    '<legend>Graphics</legend><label>Quality<select aria-label="Graphics quality">' +
    ["auto", ...presets]
      .map(
        (p) =>
          '<option value="' +
          p +
          '">' +
          p[0].toUpperCase() +
          p.slice(1) +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const select = group.querySelector("select");
  select.value = settings.preset;
  select.onchange = () => {
    settings.preset = select.value;
    save();
  };
  for (const [key, name] of Object.entries(labels)) {
    const label = document.createElement("label"),
      box = document.createElement("input");
    box.type = "checkbox";
    box.checked = settings[key];
    box.onchange = () => {
      settings[key] = box.checked;
      save();
    };
    label.append(box, name);
    group.append(label);
  }
  container.append(group);
}
// Disjoint 2s windows. Two slow windows to step down, five fast to recover.
// Ignore background-tab gaps. No quality changes touch simulation or the camera.
export class AdaptiveDetail {
  level = 1;
  reset() {
    this.elapsed = this.frames = this.slow = this.fast = 0;
  }
  sample(now, preset) {
    const dt = now - this.last;
    this.last = now;
    if (this.preset !== preset) {
      this.preset = preset;
      this.reset();
      this.level = preset === "auto" ? 1 : presets.indexOf(preset);
    }
    if (preset !== "auto") return this.level;
    if (dt > 500 || !(dt > 0)) {
      this.reset();
      return this.level;
    }
    this.elapsed += dt;
    this.frames++;
    if (this.elapsed >= 2000) {
      const avg = this.elapsed / this.frames;
      this.slow = avg > 25 ? this.slow + 1 : 0;
      this.fast = avg < 18.5 ? this.fast + 1 : 0;
      if (this.slow >= 2 || this.fast >= 5) {
        this.level = Math.max(
          0,
          Math.min(2, this.level + (this.fast >= 5 ? 1 : -1)),
        );
        this.reset();
      }
      this.elapsed = this.frames = 0;
    }
    return this.level;
  }
}
