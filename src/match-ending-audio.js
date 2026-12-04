import { endingNow } from "./match-ending.js";
const KEY = "fusion-ending-cues-v1";
export class MatchEndingAudio {
  constructor(context, settings, url = null) {
    this.context = context;
    this.settings = settings;
    this.voices = new Set();
    this.generation = 0;
    try {
      this.seen = new Set(
        JSON.parse(sessionStorage.getItem(KEY) || "[]").slice(-32),
      );
    } catch {
      this.seen = new Set();
    }
    this.output = context.createGain();
    this.output.connect(context.destination);
    this.ready = url
      ? fetch(url)
          .then((r) => {
            if (!r.ok) throw Error("End sequence unavailable");
            return r.arrayBuffer();
          })
          .then((b) => context.decodeAudioData(b))
          .catch(() => null)
      : Promise.resolve(null);
  }
  tick(g, active) {
    const e = g.matchEnding;
    if (!g.finished || !e || this.seen.has(e.id)) return;
    this.seen.add(e.id);
    while (this.seen.size > 32)
      this.seen.delete(this.seen.values().next().value);
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...this.seen]));
    } catch {}
    if (
      !active ||
      document.hidden ||
      !this.settings.sfx ||
      endingNow(g) >= e.end
    )
      return;
    const generation = this.generation;
    this.ready.then((buffer) => {
      const now = endingNow(g),
        offset = Math.max(0, (now - e.start) / 1000);
      if (
        generation !== this.generation ||
        !buffer ||
        now >= e.end ||
        document.hidden ||
        this.context.state !== "running" ||
        !this.settings.sfx ||
        offset >= buffer.duration
      )
        return;
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 1;
      this.output.gain.value = this.settings.sfx;
      source.connect(this.output);
      source.onended = () => this.voices.delete(source);
      this.voices.add(source);
      source.start(
        0,
        offset,
        Math.min((e.end - now) / 1000, buffer.duration - offset),
      );
    });
  }
  volume(value) {
    this.output.gain.value = value;
    if (!value) this.stop();
  }
  stop() {
    this.generation++;
    for (const source of this.voices) source.stop();
    this.voices.clear();
  }
}
