'use strict';
// Real source server + two isolated clients. Fixed-time finishes isolate settlement
// from combat AI. A separate fight exercises bond/revive, then resets before payout.
const assert = require('node:assert/strict');
const { openBrowser } = require('./browser.cjs');

(async () => {
  const { startServer } = await import('../lan/server.mjs');
  const server = await startServer({ host: '127.0.0.1', port: 0 });
  const url = 'http://127.0.0.1:' + server.port + '/';
  const browser = await openBrowser();
  const errors = [];
  try {
    const host = await browser.newPage(), guest = await browser.newPage();
    for (const page of [host, guest]) {
      page.setDefaultTimeout(7000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('request', r => {
        if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url());
      });
      await page.goto(url);
      await page.evaluate(isHost => {
        const s = new StarSave.Save();
        s.d.sound = false;
        s.d.solo = true;
        s.d.normal = Array.from({length: isHost ? 12 : 1}, () => ({stars: 3, best: 30}));
        if (isHost) {
          s.d.eclipse = s.d.normal.slice(0, 7);
          s.d.starClaimed.n4 = 7;
          s.d.petXP.cat = 9;
          s.d.owned.push('lamp');
          s.d.decor[0] = 'lamp';
          s.d.trialBest.normalSolo = 30;
          s.d.nightUpgrades.fortune = 3;
        } else {
          s.d.ranks = {wand: 4, feather: 3, bloom: 4};
          s.d.petXP.cat = 2;
        }
        s.write();
      }, page === host);
    }
    await host.reload();
    await host.evaluate(() => {
      const prepare = StarLan.onHostBattlePrepared;
      StarLan.onHostBattlePrepared = g => { window.encounter = g; prepare(g); };
    });
    const click = (cmd, page = host) => page.locator('button[data-cmd="' + cmd + '"]:visible').last().click();
    const save = page => page.evaluate(() => JSON.parse(localStorage.getItem(StarSave.key)));
    const roundTrip = async page => {
      const data = await save(page);
      assert.deepEqual(await page.evaluate(d => StarTransfer.decode(StarTransfer.encode(d)), data), data);
      return data;
    };
    await click('lan');
    await click('lan:create');
    await host.waitForFunction(() => StarLan.isHost() && StarLan.getState().room);
    const room = await host.evaluate(() => StarLan.getState().room);
    await guest.goto(url + '?room=' + room);
    await click('lan:join:' + room, guest);
    for (const page of [host, guest]) await page.waitForFunction(() => StarLan.getState().peerOnline);
    assert.equal(await guest.evaluate(() => StarLan.myRole()), 1);
    await click('lan:tab:trial');
    await click('lan:goTrial');

    async function finish(seconds, result = 'win') {
      const id = await host.evaluate(() => encounter.lanId);
      await guest.waitForFunction(id => StarLan.getMirror()?.lanId === id, id);
      await click('start');
      await guest.waitForFunction(() => StarLan.getMirror()?.started);
      await host.evaluate(({seconds, result}) => {
        const g = window.encounter;
        g.time = seconds;
        if (g.endless && result === 'win') g.waveNo = 2;
        g.finish(result);
      }, {seconds, result});
      await guest.waitForFunction(() => StarLan.getMirror()?._guestResultApplied);
      await Promise.all([host, guest].map(page => page.waitForSelector('#s-title')));
    }

    await guest.waitForFunction(() => StarLan.getMirror()?.trial);
    assert.equal((await save(guest)).solo, true);
    assert.equal(await guest.textContent('#s-team .k1 small'), '↓ 就绪');
    console.log('PASS BUG-05 solo guest controls dandan, duo skill label');

    // Solo 30 is faster than the first run (45), slower than the last run (27).
    // The last result must preserve the second run (24).
    for (const [seconds, before, best] of [[15, 0, 45], [8, 45, 24], [9, 24, 24]]) {
      if (before) await click('reset');
      for (let i = 0; i < 3; ++i) {
        if (i) await click('bless:might');
        assert.deepEqual(await host.evaluate(() => [encounter.trial.key, encounter.trial.best]), ['normalDuo', before]);
        await finish(seconds);
      }
      assert.deepEqual((await save(host)).trialBest, {normalSolo: 30, normalDuo: best});
      assert.deepEqual((await save(guest)).trialBest, {normalDuo: best});
      assert.equal(await host.evaluate(() => encounter.trial.record), best === seconds * 3);
    }
    for (const page of [host, guest]) assert.equal((await save(page)).seals, 46);
    console.log('PASS BUG-02 normalSolo=30, normalDuo=45 -> 24 -> 24 (27 rejected)');

    await click('map');
    await click('lan');
    await click('lan:tab:night');
    await click('lan:goNight');
    const base = (await save(guest)).gold;
    for (const segment of [0, 1, 2]) {
      if (segment) await host.locator('[data-cmd^="relic:"]').first().click();
      await finish(15, segment === 2 ? 'loss' : 'win');
      const paid = Math.min(2, segment + 1);
      assert.equal(await host.evaluate(() => encounter.endless.coins), 17 * paid);
      assert.equal(await guest.evaluate(() => StarLan.getMirror().endless.coins), 12 * paid);
      assert.equal((await save(guest)).gold - base, 12 * paid);
      assert.ok((await guest.textContent('#s-dialog')).includes('+' + 12 * paid));
    }
    await click('reset');
    await finish(15);
    assert.equal(await guest.evaluate(() => StarLan.getMirror().endless.coins), 12);
    assert.equal((await save(guest)).gold - base, 36);
    console.log('PASS BUG-06 fortune 3 vs 0, guest gold 12 -> 24 -> 24 on defeat -> 12 on retry');

    const data = await roundTrip(guest);
    assert.equal(data.normal.length, 1);
    assert.equal(data.nightBest.normalDuo.waves, 4);
    assert.equal(data.dust, 21);
    assert.equal((await save(host)).dust, 31);
    console.log('PASS guest SW2 round trip after duo trial and endless with only stage 01 cleared');

    await click('map');
    await click('lan');
    await click('lan:tab:stage');
    await guest.waitForFunction(() => StarLan.getState().lobbyTab === 'stage');
    await click('lan', guest);
    await click('lan:myGear', guest);
    await click('runes:1', guest);
    await click('runeEquip:1:vanguard_ward', guest);
    await click('close', guest);
    if (!await guest.locator('.lan-players').isVisible()) await click('lan', guest);
    await host.waitForFunction(() => StarLan.getState().peerProfile?.rune === 'vanguard_ward');
    await click('pact');
    await click('pactToggle:swift');
    await click('pactToggle:iron');
    await click('close');
    await guest.waitForFunction(() => document.querySelector('#s-dialog')?.textContent.includes('契约 4 · 疾风魔潮、坚甲宿敌'));
    assert.deepEqual(await guest.evaluate(() => StarLan.getState().contracts), ['swift', 'iron']);
    assert.deepEqual((await save(guest)).contracts, []);
    await click('lan:toggleHard');
    await click('lan:stage:7');
    await click('lan:goStage');
    await guest.waitForFunction(() => StarLan.getMirror()?.hard && StarLan.getMirror().index === 7);
    assert.deepEqual(await host.evaluate(() => {
      const [a, b] = encounter.team;
      return [a.rune, a.weapon4, b.rune, b.wardHit, b.weapon4, b.skill4, b.tier, b.power, b.speed, b.cooldown];
    }), [null, false, 'vanguard_ward', 1, true, true, 3, 1.28, 235 * 1.09, 13 * .85 * .91 * .8]);
    await click('start');
    await guest.waitForFunction(() => StarLan.getMirror()?.started);
    for (const need of [100, 125, 150]) {
      if (need > 100) {
        await host.waitForFunction(() => !encounter.hug);
        await host.evaluate(() => {
          encounter.team[1].hp = 0;
          encounter.charge = encounter.chargeNeed;
          encounter.bond();
        });
      }
      const left = 3 - (need - 100) / 25;
      await guest.waitForFunction(([need, left]) => {
        const g = StarLan.getMirror();
        return g.chargeNeed === need && g.revivesLeft === left && g.team[1].hp > 0;
      }, [need, left]);
      assert.deepEqual(await host.evaluate(() => [encounter.chargeNeed, encounter.revivesLeft]), [need, left]);
    }
    console.log('PASS L-02 contracts, guest rune and ranks, chargeNeed 100/125/150, revivesLeft 3/2/1');
    await click('pause');
    await click('reset');

    for (const [index, key, reward] of [[7, 'e7', 7], [4, 'n4', 3]]) {
      if (index === 4) {
        await click('map');
        await click('lan');
        await click('lan:toggleHard');
        await click('lan:stage:4');
        await click('lan:goStage');
      }
      const before = await save(guest);
      const owner = await save(host);
      assert.deepEqual(await host.evaluate(() => [encounter.index, encounter.hard]), [index, index === 7]);
      await finish(30);
      const after = await roundTrip(guest);
      const hostAfter = await roundTrip(host);
      const records = index === 7 ? after.eclipse : after.normal;
      assert.deepEqual(records[index], {stars: 3, best: 30});
      assert.deepEqual(records.slice(index === 7 ? 0 : 1, index), Array(index === 7 ? 7 : 3).fill(null));
      assert.deepEqual(after.eclipse[7], {stars: 3, best: 30});
      assert.ok(after.runes.includes('air_double'));
      assert.deepEqual([after.hard, after.selected, after.maxHeat, after.starClaimed[key]], [false, 0, 4, 7]);
      assert.deepEqual([after.gold - before.gold, after.xp - before.xp, after.cores - before.cores],
        index === 7 ? [277, 273, reward] : [243, 200, reward]);
      assert.deepEqual(await guest.evaluate(() => StarLan.getMirror().prize.boxes), [1, 2, 3]);
      assert.equal(hostAfter.cores - owner.cores, index === 7 ? 7 : 2);
      assert.equal(hostAfter.gold - owner.gold, index === 7 ? 277 : 67);
      assert.equal(hostAfter.starClaimed[key], 7);
      assert.deepEqual([hostAfter.decor[0], after.decor[0], hostAfter.petXP.cat, after.petXP.cat], ['lamp', null, 9, 2]);
      assert.deepEqual(await guest.evaluate(() => {
        const s = new StarSave.Save();
        return [s.done, s.eclipseDone, s.unlocked(1), s.unlocked(4), s.unlocked(7, true)];
      }), [index === 7 ? 1 : 2, 1, true, false, false]);
      console.log('PASS BUG-01 host 12/guest 01, ' + key + ' cross-map record, rewards, progress gates and SW2');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
