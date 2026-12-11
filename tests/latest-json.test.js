import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLatest } from '../scripts/make-latest-json.mjs';

const names = [
  'Decklight_0.3.0_x64-setup.exe', 'Decklight_0.3.0_x64-setup.exe.sig',
  'Decklight_0.3.0_universal.app.tar.gz', 'Decklight_0.3.0_universal.app.tar.gz.sig',
  'Decklight_0.3.0_amd64.AppImage', 'Decklight_0.3.0_amd64.AppImage.sig',
  'Decklight_0.3.0_amd64.deb', 'Decklight_0.3.0_universal.dmg',
];
const readSig = n => `sig-of-${n}\n`;
const build = (extra = {}) => buildLatest({ names, readSig, repo: 'jeremdevgit/decklight', tag: 'v0.3.0', notes: 'N', date: new Date('2026-12-11T00:00:00Z'), ...extra });

test('buildLatest lists every platform with its signature and release URL', () => {
  const j = build();
  assert.equal(j.version, '0.3.0');
  assert.deepEqual(Object.keys(j.platforms).sort(), ['darwin-aarch64', 'darwin-x86_64', 'linux-x86_64', 'windows-x86_64']);
  assert.deepEqual(j.platforms['windows-x86_64'], {
    signature: 'sig-of-Decklight_0.3.0_x64-setup.exe.sig',
    url: 'https://github.com/jeremdevgit/decklight/releases/download/v0.3.0/Decklight_0.3.0_x64-setup.exe',
  });
  assert.deepEqual(j.platforms['darwin-x86_64'], j.platforms['darwin-aarch64']);
});
test('buildLatest accepts pre-release tags', () => {
  assert.equal(build({ tag: 'v0.3.1-beta.1' }).version, '0.3.1-beta.1');
});
test('buildLatest fails on missing signature, missing artifact or odd tag', () => {
  assert.throws(() => build({ names: names.filter(n => n !== 'Decklight_0.3.0_amd64.AppImage.sig') }), /missing signature/);
  assert.throws(() => build({ names: names.filter(n => !n.includes('app.tar.gz')) }), /exactly one/);
  assert.throws(() => build({ tag: 'latest' }), /invalid tag/);
});
test('buildLatest announces the given app version when the tag has a pre-release suffix', () => {
  const j = build({ tag: 'v0.3.2-beta.1', version: '0.3.2' });
  assert.equal(j.version, '0.3.2');
  assert.ok(j.platforms['linux-x86_64'].url.includes('/download/v0.3.2-beta.1/'));
});
