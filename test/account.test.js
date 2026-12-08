import test from "node:test";
import assert from "node:assert/strict";
import { AccountService } from "../src/account.js";
test("guest and Practice results never reach the stats backend, even if the guest signs in later", async () => {
  const a = new AccountService();
  let calls = 0;
  a.client = {
    rpc: async () => {
      calls++;
      return { error: null };
    },
  };
  const guest = a.startMatch("rush");
  a.user = { id: "one" };
  const g = {
    finished: true,
    player: { kills: 3, deaths: 1 },
    result: "victory",
    time: 180,
  };
  assert.equal(await a.saveMatch(guest, g), false);
  for (const mode of ["duel", "fused", "fused3", "team", "tutorial"])
    assert.equal(await a.saveMatch(a.startMatch(mode), g), false);
  assert.equal(await a.saveMatch(a.startMatch("rush", true), g), false);
  assert.equal(calls, 0);
});
test("signed-in client cannot submit public totals, including forged completed results", async () => {
  const a = new AccountService();
  a.user = { id: "one" };
  let calls = 0;
  a.client = {
    rpc: async () => {
      calls++;
      return {};
    },
  };
  for (const mode of ["roulette", "gridiron", "zombies", "turnpike"]) {
    const ticket = a.startMatch(mode);
    assert.equal(
      await a.saveMatch(ticket, {
        finished: true,
        result: "victory",
        time: 180,
        player: { kills: 999999, deaths: 0 },
      }),
      false,
    );
  }
  assert.equal(calls, 0);
});
test("unconfigured accounts still give an explicit sign-in error", async () => {
  const a = new AccountService();
  await assert.rejects(() => a.signIn("a@b.com", "password"), /not connected/);
});
