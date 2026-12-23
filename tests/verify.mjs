import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const indexPath = path.resolve('app/src/main/assets/index.html');
const indexUrl = pathToFileURL(indexPath).href;

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function getResult(page) {
  const raw = (await page.locator('#resultTime').innerText()).replace(/\s+/g, ' ').trim();
  const timeText = raw.replace(/\s*(AM|PM)$/, ' $1');
  const noteText = (await page.locator('#resultNote').innerText()).trim();
  return { time: timeText, note: noteText };
}

async function setScenario(page, { h, m, ampm, mode, addH, addM }) {
  await page.locator('#hourInput').fill(String(h));
  await page.locator('#minuteInput').fill(String(m).padStart(2, '0'));
  await page.locator(ampm === 'PM' ? '#pmBtn' : '#amBtn').click();
  await page.locator(mode === 'sub' ? '#subModeBtn' : '#addModeBtn').click();
  await page.locator('#addHoursInput').fill(String(addH));
  await page.locator('#addMinutesInput').fill(String(addM));
}

const browser = await chromium.launch();

try {
  console.log('Running Then v1.2 verification suite against:', indexPath);

  const context = await browser.newContext({ viewport: { width: 412, height: 860 } });
  const page = await context.newPage();

  const externalRequests = [];
  page.on('request', (req) => {
    if (!req.url().startsWith('file://')) {
      externalRequests.push(req.url());
    }
  });

  await page.goto(indexUrl);

  await test('Zero external network requests on load', async () => {
    assert.deepEqual(externalRequests, []);
  });

  // 1. Canonical math cases on Then tab (including midnight / noon / after noon hints alongside 12)
  const canonicalCases = [
    { label: '2:50 PM + 2:35 = 5:25 PM, same day',        in: { h: 2,  m: 50, ampm: 'PM', mode: 'add', addH: 2,  addM: 35 }, out: { time: '5:25 PM',  note: 'same day' } },
    { label: '11:59 AM + 0:01 = 12:00 PM, noon · same day', in: { h: 11, m: 59, ampm: 'AM', mode: 'add', addH: 0, addM: 1 }, out: { time: '12:00 PM', note: 'noon · same day' } },
    { label: '11:59 PM + 0:01 = 12:00 AM, midnight · next day', in: { h: 11, m: 59, ampm: 'PM', mode: 'add', addH: 0, addM: 1 }, out: { time: '12:00 AM', note: 'midnight · next day' } },
    { label: '12:59 PM + 0:01 = 1:00 PM, same day',       in: { h: 12, m: 59, ampm: 'PM', mode: 'add', addH: 0,  addM: 1  }, out: { time: '1:00 PM',  note: 'same day' } },
    { label: '12:59 AM + 0:01 = 1:00 AM, same day',       in: { h: 12, m: 59, ampm: 'AM', mode: 'add', addH: 0,  addM: 1  }, out: { time: '1:00 AM',  note: 'same day' } },
    { label: '10:20 PM + 8:50 = 7:10 AM, next day',       in: { h: 10, m: 20, ampm: 'PM', mode: 'add', addH: 8,  addM: 50 }, out: { time: '7:10 AM',  note: 'next day' } },
    { label: '8:00 AM + 90 min = 9:30 AM, same day',      in: { h: 8,  m: 0,  ampm: 'AM', mode: 'add', addH: 0,  addM: 90 }, out: { time: '9:30 AM',  note: 'same day' } },
    { label: '1:00 AM + 24:00 = 1:00 AM, next day',       in: { h: 1,  m: 0,  ampm: 'AM', mode: 'add', addH: 24, addM: 0  }, out: { time: '1:00 AM',  note: 'next day' } },
    { label: '1:00 AM + 48:00 = 1:00 AM, 2 days later',   in: { h: 1,  m: 0,  ampm: 'AM', mode: 'add', addH: 48, addM: 0  }, out: { time: '1:00 AM',  note: '2 days later' } },
    { label: '5:25 PM - 2:35 = 2:50 PM, same day',        in: { h: 5,  m: 25, ampm: 'PM', mode: 'sub', addH: 2,  addM: 35 }, out: { time: '2:50 PM',  note: 'same day' } },
    { label: '12:00 AM - 0:01 = 11:59 PM, previous day',  in: { h: 12, m: 0,  ampm: 'AM', mode: 'sub', addH: 0,  addM: 1  }, out: { time: '11:59 PM', note: 'previous day' } },
    { label: '12:00 PM - 0:01 = 11:59 AM, same day',      in: { h: 12, m: 0,  ampm: 'PM', mode: 'sub', addH: 0,  addM: 1  }, out: { time: '11:59 AM', note: 'same day' } },
    { label: '1:00 AM - 48:00 = 1:00 AM, 2 days earlier', in: { h: 1,  m: 0,  ampm: 'AM', mode: 'sub', addH: 48, addM: 0  }, out: { time: '1:00 AM',  note: '2 days earlier' } },
    { label: '1:30 PM - 0:40 = 12:50 PM, after noon · same day', in: { h: 1, m: 30, ampm: 'PM', mode: 'sub', addH: 0, addM: 40 }, out: { time: '12:50 PM', note: 'after noon · same day' } },
    { label: '11:50 PM + 0:30 = 12:20 AM, after midnight · next day', in: { h: 11, m: 50, ampm: 'PM', mode: 'add', addH: 0, addM: 30 }, out: { time: '12:20 AM', note: 'after midnight · next day' } },
  ];

  for (const c of canonicalCases) {
    await test(`Then Math: ${c.label}`, async () => {
      await setScenario(page, c.in);
      assert.deepEqual(await getResult(page), c.out);
    });
  }

  // 2. Steppers, AM/PM flips, raw-min helper, Reset, Quick Chips, + Next step
  const hourInc = page.locator('button[data-adjust="hour"][data-delta="1"]');
  const hourDec = page.locator('button[data-adjust="hour"][data-delta="-1"]');
  const minInc  = page.locator('button[data-adjust="minute"][data-delta="1"]');
  const minDec  = page.locator('button[data-adjust="minute"][data-delta="-1"]');
  const addHInc = page.locator('button[data-adjust="addHours"][data-delta="1"]');
  const addMInc = page.locator('button[data-adjust="addMinutes"][data-delta="1"]');

  await test('Hour & minute steppers flip AM/PM cleanly and show noon/midnight hints only at 12', async () => {
    await setScenario(page, { h: 11, m: 30, ampm: 'AM', mode: 'add', addH: 0, addM: 0 });
    assert.equal(await page.locator('#amBtn').innerText(), 'AM');
    assert.equal(await page.locator('#pmBtn').innerText(), 'PM');

    await hourInc.click();
    assert.deepEqual(await getResult(page), { time: '12:30 PM', note: 'after noon · same day' });
    assert.equal(await page.locator('#amBtn').innerText(), 'AM · after midnight');
    assert.equal(await page.locator('#pmBtn').innerText(), 'PM · after noon');

    await hourDec.click();
    assert.deepEqual(await getResult(page), { time: '11:30 AM', note: 'same day' });
    assert.equal(await page.locator('#amBtn').innerText(), 'AM');

    await setScenario(page, { h: 11, m: 59, ampm: 'AM', mode: 'add', addH: 0, addM: 0 });
    await minInc.click();
    assert.deepEqual(await getResult(page), { time: '12:00 PM', note: 'noon · same day' });
    assert.equal(await page.locator('#amBtn').innerText(), 'AM · midnight');
    assert.equal(await page.locator('#pmBtn').innerText(), 'PM · noon');
    await minDec.click();
    assert.deepEqual(await getResult(page), { time: '11:59 AM', note: 'same day' });
  });

  await test('No quick time chips; Reset, raw minutes helper, + Next step log, and focus without selection', async () => {
    assert.equal(await page.locator('#quickChipsRow').count(), 0);

    await setScenario(page, { h: 5, m: 20, ampm: 'PM', mode: 'add', addH: 0, addM: 148 });
    assert.equal((await page.locator('#rawMinHelper').innerText()).trim(), '= 2h 28m');

    // Focusing an input should NOT select text (prevents Android Cut/Copy/Paste toolbar) and restores if untouched
    await page.locator('#addMinutesInput').focus();
    const selLen = await page.evaluate(() => window.getSelection().toString().length);
    assert.equal(selLen, 0);
    await page.locator('#addMinutesInput').blur();
    assert.equal(await page.locator('#addMinutesInput').inputValue(), '148');

    await page.locator('#resetDurBtn').click();
    assert.equal(await page.locator('#addHoursInput').inputValue(), '0');
    assert.equal(await page.locator('#addMinutesInput').inputValue(), '0');

    await page.locator('#addMinutesInput').fill('15');
    await page.locator('#nextStepBtn').click();
    assert.equal(await page.locator('#hourInput').inputValue(), '5');
    assert.equal(await page.locator('#minuteInput').inputValue(), '35');

    await page.locator('#addMinutesInput').fill('30');
    await page.locator('#nextStepBtn').click();
    assert.equal(await page.locator('#hourInput').inputValue(), '6');
    assert.equal(await page.locator('#minuteInput').inputValue(), '05');
    assert.equal(await page.locator('#stepLogItems .step-log-item').count(), 2);

    await page.locator('#clearStepsBtn').click();
    assert.equal(await page.locator('#stepLog').evaluate(el => el.classList.contains('hidden')), true);
  });

  // 3. Settings custom step sizes & localStorage persistence
  await test('Settings custom step sizes apply and persist across reload', async () => {
    await page.locator('#settingsBtn').click();
    await page.locator('#minStepPills button[data-stepm="5"]').click();
    await page.locator('#closeSettingsBtn').click();

    await setScenario(page, { h: 2, m: 0, ampm: 'PM', mode: 'add', addH: 0, addM: 0 });
    await addMInc.click();
    assert.equal(await page.locator('#addMinutesInput').inputValue(), '5');

    await page.reload();
    assert.equal(await page.locator('#addMinutesInput').inputValue(), '5');
    assert.equal(await page.locator('#hourInput').inputValue(), '2');

    // Restore default 1m step
    await page.locator('#settingsBtn').click();
    await page.locator('#minStepPills button[data-stepm="1"]').click();
    await page.locator('#closeSettingsBtn').click();
  });

  // 4. Mode 2: Between + Split evenly
  await test('Between mode: overnight sleep calculation and Split evenly', async () => {
    await page.locator('#nav-between').click();
    await page.locator('#fromHourInput').fill('10');
    await page.locator('#fromMinInput').fill('40');
    await page.locator('#fromPmBtn').click();
    await page.locator('#toHourInput').fill('6');
    await page.locator('#toMinInput').fill('15');
    await page.locator('#toAmBtn').click();

    const res = (await page.locator('#betweenResult').innerText()).replace(/\s*(hr|min)\s*/g, ' $1 ').replace(/\s+/g, ' ').trim();
    assert.equal(res, '7 hr 35 min');
    assert.ok((await page.locator('#betweenNote').innerText()).includes('overnight'));

    await page.locator('#splitIncBtn').click();
    await page.locator('#splitIncBtn').click(); // split = 3
    assert.equal((await page.locator('#splitReadout').innerText()).trim(), '= 2 hr 31 min 40 sec each');
  });

  // 5. Mode 3: Totals (crossing 59s & Repeat)
  await test('Totals mode: seconds carry, Repeat multiplier, and stacked list', async () => {
    await page.locator('#nav-totals').click();
    await page.locator('#totMinInput').fill('2');
    await page.locator('#totSecInput').fill('45');
    await page.locator('#totRepInput').fill('6');
    assert.equal((await page.locator('#totalsResult').innerText()).trim(), '16 min 30 sec');

    await page.locator('#totAddBtn').click();
    await page.locator('#totMinInput').fill('3');
    await page.locator('#totSecInput').fill('48');
    await page.locator('#totAddBtn').click();
    // 16m30s + 3m48s = 20m18s
    assert.equal((await page.locator('#totalsResult').innerText()).trim(), '20 min 18 sec');
    await page.locator('#totClearBtn').click();
  });

  // 6. Mode 4: Convert (24-Hour, Decimals, offline Time Zone + strict sub-card visibility & zero preset chips)
  await test('Convert mode: sub-tabs isolate their own card, no preset chips, 24h & Decimals accurate', async () => {
    await page.locator('#nav-convert').click();
    assert.equal(await page.locator('#pane-convert .chip-btn').count(), 0);
    assert.equal(await page.locator('#csub-24h').isVisible(), true);
    assert.equal(await page.locator('#csub-dec').isVisible(), false);
    assert.equal(await page.locator('#csub-tz').isVisible(), false);

    await page.locator('#c24HourInput').fill('19');
    await page.locator('#c24MinInput').fill('45');
    const r24 = (await page.locator('#convertResult').innerText()).replace(/\s+/g, ' ').trim().replace(/\s*(AM|PM)$/, ' $1');
    assert.equal(r24, '7:45 PM');

    await page.locator('#subTabDec').click();
    assert.equal(await page.locator('#csub-24h').isVisible(), false);
    assert.equal(await page.locator('#csub-dec').isVisible(), true);
    assert.equal(await page.locator('#decHoursWrap').isVisible(), true);
    assert.equal(await page.locator('#rawMinsWrap').isVisible(), false);
    await page.locator('#decHoursInput').fill('2.4');
    assert.equal((await page.locator('#convertResult').innerText()).trim(), '2 hr 24 min');

    await page.locator('#rawMinsModeBtn').click();
    assert.equal(await page.locator('#decHoursWrap').isVisible(), false);
    assert.equal(await page.locator('#rawMinsWrap').isVisible(), true);
    await page.locator('#rawMinsInput').fill('148');
    assert.equal((await page.locator('#convertResult').innerText()).trim(), '2 hr 28 min');

    await page.locator('#subTabTz').click();
    assert.equal(await page.locator('#csub-dec').isVisible(), false);
    assert.equal(await page.locator('#csub-tz').isVisible(), true);
    const tzOut = (await page.locator('#convertResult').innerText()).trim();
    assert.match(tzOut, /^\d{1,2}:\d{2}\s*(AM|PM)$/);
    assert.ok((await page.locator('#tzLiveReadout').innerText()).startsWith('Right now in '));
    assert.deepEqual(externalRequests, []);
  });

  // 6b. Arizona Time winter vs summer sync, default local->other starting from current time, live tracking, Swap
  await test('Arizona Time (America/Phoenix): defaults to local->other at current time, Tracking now, winter/summer sync, Swap', async () => {
    // Winter check (Dec 22, 2026 at 8:30 PM Arizona)
    const winCtx = await browser.newContext({ viewport: { width: 412, height: 860 }, timezoneId: 'America/Phoenix' });
    const winPage = await winCtx.newPage();
    await winPage.clock.install({ time: new Date('2026-12-22T20:30:00-07:00') });
    await winPage.goto(indexUrl);
    await winPage.locator('#nav-convert').click();
    await winPage.locator('#subTabTz').click();

    // Defaults to Arizona Time -> Pacific (PT), starting at current time (8:30 PM AZ -> 7:30 PM PT), Tracking now
    assert.ok((await winPage.locator('#azSyncBanner').innerText()).includes('Mountain Time'));
    assert.equal(await winPage.locator('#tzNowBtn').innerText(), 'Tracking now');
    assert.equal(await winPage.locator('#tzHourInput').inputValue(), '8');
    assert.equal(await winPage.locator('#tzMinInput').inputValue(), '30');
    assert.ok((await winPage.locator('#tzInputLabel').innerText()).toLowerCase().includes('arizona time'));
    const defaultPac = (await winPage.locator('#convertResult').innerText()).replace(/\s+/g, ' ').trim().replace(/\s*(AM|PM)$/, ' $1');
    assert.equal(defaultPac, '7:30 PM');

    assert.ok((await winPage.locator('[data-tzid="America/Los_Angeles"]').innerText()).includes('−1h'));
    assert.ok((await winPage.locator('[data-tzid="America/New_York"]').innerText()).includes('+2h'));
    // Own timezone (Arizona) is hidden from target buttons when local is America/Phoenix
    assert.equal(await winPage.locator('[data-tzid="America/Phoenix"]').count(), 0);

    // Switch to Eastern -> 8:30 PM Arizona = 10:30 PM Eastern
    await winPage.locator('[data-tzid="America/New_York"]').click();
    const azToEst = (await winPage.locator('#convertResult').innerText()).replace(/\s+/g, ' ').trim().replace(/\s*(AM|PM)$/, ' $1');
    assert.equal(azToEst, '10:30 PM');
    assert.ok((await winPage.locator('#tzLiveReadout').innerText()).includes('10:30 PM'));

    // Manual edit switches button to "Use current time", then Swap to Eastern -> Arizona
    await winPage.locator('#tzHourInput').fill('9');
    await winPage.locator('#tzMinInput').fill('00');
    await winPage.locator('#tzPmBtn').click();
    assert.equal(await winPage.locator('#tzNowBtn').innerText(), 'Use current time');
    const fromAz9 = (await winPage.locator('#convertResult').innerText()).replace(/\s+/g, ' ').trim().replace(/\s*(AM|PM)$/, ' $1');
    assert.equal(fromAz9, '11:00 PM');

    await winPage.locator('#tzSwapBtn').click();
    assert.ok((await winPage.locator('#convertKicker').innerText()).toLowerCase().includes('arizona time'));
    const toAz9 = (await winPage.locator('#convertResult').innerText()).replace(/\s+/g, ' ').trim().replace(/\s*(AM|PM)$/, ' $1');
    assert.equal(toAz9, '7:00 PM');

    // Tap "Use current time" -> snaps back to current Eastern time (10:30 PM -> 8:30 PM AZ) and resumes Tracking now
    await winPage.locator('#tzNowBtn').click();
    assert.equal(await winPage.locator('#tzNowBtn').innerText(), 'Tracking now');
    assert.equal(await winPage.locator('#tzHourInput').inputValue(), '10');
    assert.equal(await winPage.locator('#tzMinInput').inputValue(), '30');
    await winCtx.close();

    // Summer check (Jul 15, 2026)
    const sumCtx = await browser.newContext({ viewport: { width: 412, height: 860 }, timezoneId: 'America/Phoenix' });
    const sumPage = await sumCtx.newPage();
    await sumPage.clock.install({ time: new Date('2026-07-15T19:00:00-07:00') });
    await sumPage.goto(indexUrl);
    await sumPage.locator('#nav-convert').click();
    await sumPage.locator('#subTabTz').click();

    assert.ok((await sumPage.locator('#azSyncBanner').innerText()).includes('Pacific Time'));
    assert.ok((await sumPage.locator('[data-tzid="America/Los_Angeles"]').innerText()).includes('same'));
    assert.ok((await sumPage.locator('[data-tzid="America/New_York"]').innerText()).includes('+3h'));
    await sumCtx.close();

    // Non-Arizona user check (Seattle / Pacific in winter): Arizona (AZ) IS shown (+1h), Pacific is hidden, AZ banner hidden
    const seaCtx = await browser.newContext({ viewport: { width: 412, height: 860 }, timezoneId: 'America/Los_Angeles' });
    const seaPage = await seaCtx.newPage();
    await seaPage.clock.install({ time: new Date('2026-12-22T19:30:00-08:00') });
    await seaPage.goto(indexUrl);
    await seaPage.locator('#nav-convert').click();
    await seaPage.locator('#subTabTz').click();

    assert.equal(await seaPage.locator('#azSyncBanner').isVisible(), false);
    assert.equal(await seaPage.locator('[data-tzid="America/Los_Angeles"]').count(), 0);
    assert.ok((await seaPage.locator('[data-tzid="America/Phoenix"]').innerText()).includes('+1h'));
    await seaCtx.close();
  });

  // 7. Context-aware (i) Info guide works
  await test('Plain-English (i) info sheet opens with active mode content', async () => {
    await page.locator('#nav-totals').click();
    await page.locator('#infoBtn').click();
    assert.ok((await page.locator('#infoTitle').innerText()).includes('Totals'));
    await page.locator('#closeInfoBtn').click();
  });

  await context.close();

  // 8. "Tracking now" live minute ticking test (fake clock)
  await test('Tracking now ticks automatically on minute boundary and stops after manual edit', async () => {
    const clockCtx = await browser.newContext({ viewport: { width: 412, height: 860 } });
    const clockPage = await clockCtx.newPage();
    await clockPage.clock.install({ time: new Date(2026, 7, 21, 14, 50, 55, 0) });
    await clockPage.goto(indexUrl);

    assert.equal(await clockPage.locator('#nowBtn').innerText(), 'Tracking now');
    assert.equal(await clockPage.locator('#hourInput').inputValue(), '2');
    assert.equal(await clockPage.locator('#minuteInput').inputValue(), '50');

    await clockPage.clock.runFor(6000);
    assert.equal(await clockPage.locator('#minuteInput').inputValue(), '51');

    await clockPage.locator('button[data-adjust="hour"][data-delta="1"]').click();
    assert.equal(await clockPage.locator('#nowBtn').innerText(), 'Use current time');
    await clockPage.clock.runFor(120000);
    assert.equal(await clockPage.locator('#hourInput').inputValue(), '3');

    await clockCtx.close();
  });

  // 9. Real browser layout & tap-target verification across widths, enlarged font, AND Gboard Compact Mode
  const layoutChecks = [
    { width: 320, height: 640, fontScale: 1.0,  kbOpen: false },
    { width: 360, height: 740, fontScale: 1.0,  kbOpen: false },
    { width: 384, height: 800, fontScale: 1.0,  kbOpen: false },
    { width: 412, height: 860, fontScale: 1.0,  kbOpen: false },
    { width: 480, height: 860, fontScale: 1.0,  kbOpen: false },
    { width: 360, height: 740, fontScale: 1.35, kbOpen: false },
    { width: 384, height: 460, fontScale: 1.0,  kbOpen: true  },
  ];

  for (const cfg of layoutChecks) {
    await test(`Layout & tap targets at ${cfg.width}x${cfg.height} (fontScale ${cfg.fontScale}${cfg.kbOpen ? ', Gboard open' : ''})`, async () => {
      const ctx = await browser.newContext({ viewport: { width: cfg.width, height: cfg.height } });
      const p = await ctx.newPage();
      await p.goto(indexUrl);

      if (cfg.kbOpen) {
        await p.evaluate(() => window.__setKeyboardOpen(true));
      }
      if (cfg.fontScale !== 1.0) {
        await p.evaluate((scale) => {
          for (const el of document.querySelectorAll('body, body *')) {
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (!Number.isNaN(fs) && fs > 0) el.dataset._origFs = String(fs);
          }
          for (const el of document.querySelectorAll('body, body *')) {
            if (el.dataset._origFs) el.style.fontSize = `${(parseFloat(el.dataset._origFs) * scale).toFixed(2)}px`;
          }
        }, cfg.fontScale);
      }

      const report = await p.evaluate(({ width }) => {
        const overflowX = document.documentElement.scrollWidth > width + 1;
        const buttons = Array.from(document.querySelectorAll('button')).filter(b => {
          const r = b.getBoundingClientRect();
          const st = getComputedStyle(b);
          return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
        });
        const issues = [];
        for (const btn of buttons) {
          btn.scrollIntoView({ block: 'center', inline: 'nearest' });
          const r = btn.getBoundingClientRect();
          const label = btn.getAttribute('aria-label') || btn.id || btn.textContent.trim();
          if (r.left < -1 || r.right > width + 1) {
            issues.push(`Button "${label}" clipped horizontally: [${r.left.toFixed(1)}, ${r.right.toFixed(1)}] vs ${width}`);
          }
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const hit = document.elementFromPoint(cx, cy);
          if (hit !== btn && !btn.contains(hit)) {
            const hitDesc = hit ? `${hit.tagName}#${hit.id}` : 'null';
            issues.push(`Button "${label}" obstructed at (${cx.toFixed(1)},${cy.toFixed(1)}) by ${hitDesc}`);
          }
        }
        const resCard = document.querySelector('#thenResultCard').getBoundingClientRect();
        return { overflowX, visibleButtons: buttons.length, issues, resTop: resCard.top, resBottom: resCard.bottom };
      }, { width: cfg.width });

      assert.equal(report.overflowX, false, `Horizontal overflow at ${cfg.width}px`);
      assert.ok(report.visibleButtons >= 10, `Expected visible buttons, got ${report.visibleButtons}`);
      assert.deepEqual(report.issues, [], `Button issues: ${report.issues.join('; ')}`);
      if (cfg.kbOpen) {
        assert.ok(report.resBottom < 120, `Compact Result bar should stay tight at top when Gboard is open (bottom=${report.resBottom})`);
      }

      await ctx.close();
    });
  }

  // 10. Desktop short window does NOT hide navigation bar (only coarse-pointer / native IME triggers compact mode)
  await test('Desktop short window (800x480) keeps bottom nav visible and browser copy fallback works', async () => {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 480 } });
    const p = await ctx.newPage();
    await p.goto(indexUrl);
    assert.equal(await p.locator('#nav-then').isVisible(), true);
    await p.locator('#thenResultCard').click();
    assert.ok((await p.locator('#copyToast').innerText()).includes('Copied'));
    await ctx.close();
  });

  console.log(`\nAll ${passed} v1.2 checks passed!`);
} finally {
  await browser.close();
}
