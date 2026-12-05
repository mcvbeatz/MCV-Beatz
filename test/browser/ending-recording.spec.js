import { test, expect } from "@playwright/test";

test("supplied End Sequence decodes and plays once at normal speed for every Play mode", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = undefined;
    localStorage.setItem(
      "elemental-settings",
      JSON.stringify({ music: 0, sfx: 0.6, orientation: "auto" }),
    );
  });
  await page.goto("/");
  await page.waitForFunction(() => window.__app?.screen === "home");
  await page.locator("body").click();
  const result = await page.evaluate(async () => {
    const { Combat } = await import("/src/combat.js");
    const { PLAY_MODES } = await import("/src/mode-catalog.js");
    const sound = __app.sound,
      cue = sound.matchEnding;
    const buffer = await cue.ready;
    if (!buffer) throw Error("The uploaded ending recording did not decode");
    await sound.context.resume();
    const modes = [];
    for (const mode of PLAY_MODES) {
      cue.stop();
      const g = new Combat({ mode });
      g.finish(0, "Final victory");
      cue.tick(g, true);
      await Promise.resolve();
      const source = [...cue.voices][0];
      const first = cue.voices.size;
      for (let i = 0; i < 10; i++) cue.tick(g, true);
      await Promise.resolve();
      modes.push({
        mode,
        first,
        repeated: cue.voices.size,
        correct: source?.buffer === buffer,
        rate: source?.playbackRate.value,
      });
    }
    cue.stop();
    const expired = new Combat({ mode: "tdm" });
    expired.matchClock = () => 1000;
    expired.finish(0, "Expired");
    expired.matchClock = () => 5000;
    cue.tick(expired, true);
    await Promise.resolve();
    return {
      duration: buffer.duration,
      channels: buffer.numberOfChannels,
      modes,
      expiredVoices: cue.voices.size,
    };
  });
  expect(result.duration).toBeGreaterThan(2.8);
  expect(result.duration).toBeLessThan(3);
  expect(result.channels).toBe(2);
  expect(result.modes.length).toBeGreaterThanOrEqual(14);
  for (const item of result.modes) {
    expect(item, item.mode).toMatchObject({
      first: 1,
      repeated: 1,
      correct: true,
      rate: 1,
    });
  }
  expect(result.expiredVoices).toBe(0);

  // Exercise the actual per-frame application hook as well as the shared mode path.
  await page.evaluate(() => __app.chooseMode("gauntlet"));
  await page.locator("#begin-btn").click();
  await page.evaluate(() => {
    __arena.game.countdown = 0;
    __arena.game.finish(__arena.game.player.team, "Final victory");
  });
  await expect
    .poll(() => page.evaluate(() => __app.sound.matchEnding.voices.size))
    .toBe(1);
  await expect(page.locator("#game-overlay")).toBeHidden();
  expect(
    await page.evaluate(
      () => [...__app.sound.matchEnding.voices][0].playbackRate.value,
    ),
  ).toBe(1);
  await expect
    .poll(() => page.evaluate(() => __app.sound.matchEnding.voices.size), {
      timeout: 5000,
    })
    .toBe(0);
});
