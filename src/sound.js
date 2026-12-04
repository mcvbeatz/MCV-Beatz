import { MatchEndingAudio } from "./match-ending-audio.js";
import { BattlePlaylist, RACING_TRACKS, TRACK_URLS } from "./music-catalog.js";
import {
  MenuClickSfx,
  prepareSelectionRecording,
  prepareMenuRecording,
  CANCEL_URL,
} from "./menu-sfx.js";
import { CombatSfx } from "./combat-sfx.js";
// Optional until the owner supplies the exact End Sequence recording.
const endingRecordings = import.meta.glob("./assets/sfx/end-sequence.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});
const END_SEQUENCE_URL = Object.values(endingRecordings)[0] || null;
const SCENE_TRACKS = {
  corruption: "no-escape",
  war: "dont-let-up",
  gridiron: "gridiron",
  dungeon: "taking-it-back",
  volcano: "no-smoke",
  victory: "a-win-is-a-win",
  defeat: "downcast",
};
const clamp = (n) => Math.max(0, Math.min(1, Number(n) || 0));
export class Soundtrack {
  constructor(settings) {
    this.settings = settings;
    prepareSelectionRecording().catch(() => {});
    prepareMenuRecording(CANCEL_URL).catch(() => {});
    this.context = null;
    this.music = null;
    this.scene = null;
    this.paused = false;
    this.track = null;
    this.trackId = null;
    this.desiredTrackId = null;
    this.trackGeneration = 0;
    this.playlists = {
      battle: new BattlePlaylist(),
      turnpike: new BattlePlaylist(Math.random, RACING_TRACKS),
    };
    this.selectedTracks = {};
    this.preparedTracks = {};
    this.warMapPreload = null;
    this.menuBuffer = null;
    this.menuLoading = null;
    this.menuSource = null;
    this.menuOffset = 0;
    this.menuStartedAt = 0;
    this.playPending = false;
    this.playBlocked = false;
    this.trackEnded = false;
    const recover = () => {
      if (!document.hidden) this.unlock();
      else this.sync();
    };
    document.addEventListener("visibilitychange", recover);
    window.addEventListener("pageshow", recover);
    window.addEventListener("focus", recover);
    // Fetch and decode while menus are opening, rather than waiting for the first click.
    this.ensureContext();
  }
  ensureContext() {
    try {
      if (this.context?.state === "closed") {
        this.matchEnding?.stop();
        this.matchEnding = null;
        this.context =
          this.music =
          this.sfx =
          this.menuSfx =
          this.cancelSfx =
          this.menuSource =
          this.trackSource =
            null;
        this.menuOffset = 0;
        this.track?.pause();
        this.track = null;
        this.trackId = null;
        this.playPending = false;
        this.trackGeneration++;
      }
      if (!this.context) {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        this.context.addEventListener("statechange", () => {
          if (this.context.state === "running") {
            this.sync();
            this.flushClick();
          }
        });
      }
      if (!this.music) {
        this.music = this.context.createGain();
        this.music.connect(this.context.destination);
        this.music.gain.value = this.settings.music;
      }
      this.matchEnding ||= new MatchEndingAudio(
        this.context,
        this.settings,
        END_SEQUENCE_URL,
      );
      this.sfx ||= new CombatSfx(this.context, this.settings.sfx);
      this.menuSfx ||= new MenuClickSfx(this.context, this.settings.sfx);
      this.cancelSfx ||= new MenuClickSfx(
        this.context,
        this.settings.sfx,
        CANCEL_URL,
      );
      this.prepareMenu();
      return true;
    } catch {
      return false;
    }
  }
  unlock() {
    if (!this.ensureContext()) return;
    this.playBlocked = false;
    // A pre-gesture resume can remain pending indefinitely. Retry within every
    // trusted gesture so that promise never prevents the actual unlock.
    if (this.context.state !== "running") {
      this.resumePending = this.context
        .resume()
        .then(() => {
          this.sync();
          this.flushClick();
        })
        .catch(() => {})
        .finally(() => {
          this.resumePending = null;
        });
    }
    this.sync();
    this.flushClick();
  }
  flushClick() {
    if (!this.clickAt || this.context?.state !== "running") return;
    const recent = performance.now() - this.clickAt < 500;
    this.clickAt = 0;
    if (recent && !document.hidden && this.settings.sfx)
      (this.clickKind === "cancel" ? this.cancelSfx : this.menuSfx)?.play();
  }
  setScene(mode, paused = false, restart = false) {
    if (!restart && this.scene === mode && this.paused === paused) return;
    const playlist = this.playlists[mode];
    if (playlist && (restart || !this.selectedTracks[mode]))
      this.selectedTracks[mode] = this.preparedTracks[mode] || playlist.next();
    if (restart && playlist) delete this.preparedTracks[mode];
    if (mode === "menu" || mode === "loading") this.matchEnding?.stop();
    this.scene = mode;
    this.paused = paused;
    this.desiredTrackId = playlist
      ? this.selectedTracks[mode]
      : SCENE_TRACKS[mode] || null;
    if (restart) {
      this.trackEnded = false;
      if (this.track) this.track.currentTime = 0;
    }
    this.sync();
  }
  prepareBattle(mode) {
    // Reserve the exact shuffled song that Start will play, rather than choosing
    // another after the countdown is already visible. Loading remains silent.
    const scene = SCENE_TRACKS[mode] || this.playlists[mode] ? mode : "battle";
    const playlist = this.playlists[scene];
    const id = playlist
      ? (this.preparedTracks[scene] ||= playlist.next())
      : SCENE_TRACKS[scene];
    this.prepareTrack(id);
    if (mode === "war" && !this.warMapPreload) {
      // War's opponent/map is rolled at Start; warm the volcanic exception too.
      // Playback still uses the single user-authorized media element.
      this.warMapPreload = new Audio(TRACK_URLS["no-smoke"]);
      this.warMapPreload.preload = "auto";
      this.warMapPreload.load();
    }
  }
  prepareTrack(id = "no-escape") {
    if (!this.track) {
      // Reuse one user-authorized media element for battles and results so a
      // win/loss transition can play without another tap, including on iOS.
      this.track = new Audio();
      this.track.playbackRate = 1;
      this.track.preservesPitch = false;
      this.track.webkitPreservesPitch = false;
      this.track.addEventListener("ended", () => {
        if (!this.track.ended) return;
        this.trackEnded = true;
        if (this.playlists[this.scene]) {
          this.selectedTracks[this.scene] = this.playlists[this.scene].next();
          this.desiredTrackId = this.selectedTracks[this.scene];
          this.sync();
        }
      });
      this.track.preload = "auto";
    }
    if (this.trackId !== id) {
      this.track.pause();
      this.trackGeneration++;
      this.trackId = id;
      this.trackEnded = false;
      this.playBlocked = false;
      this.playPending = false;
      this.track.src = TRACK_URLS[id];
      this.track.loop = [
        "no-smoke",
        "a-win-is-a-win",
        "downcast",
        "gridiron",
        "taking-it-back",
      ].includes(id);
      this.track.load();
    }
    if (this.context && this.music && !this.trackSource) {
      this.trackSource = this.context.createMediaElementSource(this.track);
      this.trackGain = this.context.createGain();
      this.trackSource.connect(this.trackGain);
      this.trackGain.connect(this.music);
    }
    if (this.trackGain)
      this.trackGain.gain.value =
        id === "a-win-is-a-win"
          ? 0.75 * 0.85 * 0.9
          : id === "dont-let-up"
            ? 0.9
            : 1;
  }
  prepareMenu() {
    if (!this.context || this.menuBuffer || this.menuLoading) return;
    this.menuLoading = fetch(
      new URL("./assets/music/solace2.mp3", import.meta.url).href,
    )
      .then((response) => {
        if (!response.ok) throw new Error("Menu music could not load");
        return response.arrayBuffer();
      })
      .then((data) => this.context.decodeAudioData(data))
      .then((buffer) => {
        this.menuBuffer = buffer;
        this.sync();
      })
      .catch(() => {
        // Retry on the next gesture or scene change, without a retry loop.
        this.menuLoading = null;
      });
  }
  menuPosition() {
    if (!this.menuBuffer) return 0;
    const elapsed = this.menuSource
      ? this.context.currentTime - this.menuStartedAt
      : 0;
    return (this.menuOffset + elapsed) % this.menuBuffer.duration;
  }
  stopMenu() {
    if (!this.menuSource) return;
    this.menuOffset = this.menuPosition();
    this.menuSource.stop();
    this.menuSource.disconnect();
    this.menuSource = null;
  }
  syncMenu(active) {
    if (!active) return this.stopMenu();
    this.prepareMenu();
    if (!this.menuBuffer || this.menuSource) return;
    const source = this.context.createBufferSource();
    source.buffer = this.menuBuffer;
    // The audio engine wraps at the buffer boundary with no replay callback,
    // network request, timer delay, or extra silence between repetitions.
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = this.menuBuffer.duration;
    source.connect(this.music);
    this.menuStartedAt = this.context.currentTime;
    this.menuSource = source;
    source.start(0, this.menuOffset);
  }
  sync() {
    if (document.hidden) {
      this.menuSfx?.stop();
      this.cancelSfx?.stop();
    }
    if (
      this.paused ||
      document.hidden ||
      !this.settings.sfx ||
      ["menu", "victory", "defeat", "draw"].includes(this.scene)
    )
      this.sfx?.stop();
    if (!this.context || !this.music) return;
    const active = !this.paused && !document.hidden && this.settings.music > 0;
    this.syncMenu(this.scene === "menu" && active);
    if (this.desiredTrackId) this.prepareTrack(this.desiredTrackId);
    if (!this.track) return;
    if (!this.desiredTrackId || !active) {
      this.track.pause();
      return;
    }
    if (
      this.track.paused &&
      !this.trackEnded &&
      !this.playPending &&
      !this.playBlocked
    ) {
      const generation = this.trackGeneration;
      this.playPending = true;
      this.track
        .play()
        .catch(() => {
          if (generation === this.trackGeneration) this.playBlocked = true;
        })
        .finally(() => {
          // An aborted play from the previous file must not block or pause
          // the newer result/battle track on this shared media element.
          if (generation !== this.trackGeneration) return;
          this.playPending = false;
          if (
            !this.desiredTrackId ||
            this.paused ||
            document.hidden ||
            !this.settings.music
          )
            this.track.pause();
        });
    }
  }
  volume(kind, value) {
    this.settings[kind] = clamp(value);
    if (kind === "sfx") {
      this.sfx?.volume(this.settings.sfx);
      this.menuSfx?.volume(this.settings.sfx);
      this.cancelSfx?.volume(this.settings.sfx);
      this.matchEnding?.volume(this.settings.sfx);
    }
    if (kind === "music" && this.music)
      this.music.gain.setTargetAtTime(
        this.settings.music,
        this.context.currentTime,
        0.1,
      );
    this.unlock();
  }
  combat(game, active) {
    const events = game.audioEvents?.splice(0) || [];
    if (!active || game.finished || document.hidden || !this.settings.sfx) {
      this.sfx?.stop();
      return;
    }
    const listener = game.spectatorFocus || game.player;
    for (const event of events) {
      if (
        event.kind === "token" &&
        !event.neutral &&
        game.mode !== "ffa" &&
        event.team !== game.player.team
      )
        continue;
      const stadium = ["whistle", "crowd-run", "crowd-touchdown"].includes(
        event.kind,
      );
      const distance = stadium
        ? 0
        : Math.hypot(event.x - listener.x, event.y - listener.y);
      if (distance > 650) continue;
      this.sfx?.play(event.kind, {
        gain: 1 - distance / 800,
        pan: stadium ? 0 : (event.x - listener.x) / 700,
      });
    }
  }
  menuClick(kind = "selection") {
    if (!this.settings.sfx || document.hidden) return;
    this.clickKind = kind;
    this.clickAt = performance.now();
    this.unlock();
  }
  tone(frequency = 180) {
    if (!this.settings.sfx) return;
    this.unlock();
    if (!this.context) return;
    this.voice(
      frequency,
      0.12,
      this.settings.sfx * 0.06,
      this.context.destination,
      "triangle",
    );
  }
  voice(freq, length, volume, destination, type = "sine") {
    const c = this.context,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, volume),
      c.currentTime + 0.025,
    );
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length);
    o.connect(g);
    g.connect(destination);
    o.start();
    o.stop(c.currentTime + length + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
}
