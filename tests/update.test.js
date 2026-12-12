import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NOTES, applyProgress, autoCheckEnabled, bannerVisible, notesText, progressPercent, runCheck } from '../src/update.js';

const found = { version: '0.3.2', body: 'Nouveautés' };

test('the setting is on by default and only off when explicitly disabled', () => {
  assert.equal(autoCheckEnabled(undefined), true);
  assert.equal(autoCheckEnabled({}), true);
  assert.equal(autoCheckEnabled({ autoUpdate: false }), false);
});

test('a disabled setting skips the check unless the user asks', async () => {
  let calls = 0;
  const check = async () => { calls++; return found; };
  assert.deepEqual(await runCheck({ check, settings: { autoUpdate: false } }), { status: 'skipped' });
  assert.equal(calls, 0);
  assert.equal((await runCheck({ check, settings: { autoUpdate: false }, manual: true })).status, 'available');
});

test('runCheck reports available, none and error', async () => {
  const r = await runCheck({ check: async () => found, settings: {} });
  assert.equal(r.status, 'available');
  assert.equal(r.available.version, '0.3.2');
  assert.equal(r.available.notes, 'Nouveautés');
  assert.equal((await runCheck({ check: async () => null, settings: {} })).status, 'none');
  assert.equal((await runCheck({ check: async () => { throw new Error('offline'); }, settings: {} })).status, 'error');
});

test('the banner shows for an available version unless dismissed ("Later")', () => {
  assert.equal(bannerVisible(null, null), false);
  assert.equal(bannerVisible({ version: '1.0.0' }, null), true);
  assert.equal(bannerVisible({ version: '1.0.0' }, '1.0.0'), false);
  assert.equal(bannerVisible({ version: '1.0.1' }, '1.0.0'), true);
});

test('notes are plain, bounded text', () => {
  const long = 'a'.repeat(MAX_NOTES + 50);
  assert.equal(notesText(long).length, MAX_NOTES + 1);
  assert.equal(notesText('x\u0000y\u001b[31m'), 'xy[31m');
  assert.equal(notesText('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>');
  assert.equal(notesText(undefined), '');
});

test('progress accumulates and handles an unknown size', () => {
  let s = applyProgress({ total: 0, done: 0 }, { event: 'Started', data: { contentLength: 200 } });
  s = applyProgress(s, { event: 'Progress', data: { chunkLength: 50 } });
  assert.equal(progressPercent(s), 25);
  s = applyProgress(s, { event: 'Progress', data: { chunkLength: 500 } });
  assert.equal(progressPercent(s), 100);
  assert.equal(progressPercent(applyProgress({ total: 0, done: 0 }, { event: 'Started', data: {} })), null);
});
