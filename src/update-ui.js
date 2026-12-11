import { invoke } from '@tauri-apps/api/core';
import { CHECK_EVERY_MS, FIRST_CHECK_MS, RELEASES_URL, applyProgress, autoCheckEnabled, bannerVisible, progressPercent, runCheck } from './update.js';

const PREF_KEY = 'decklight-update';
const desktop = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch { return {}; } };
export const updatesEnabled = () => autoCheckEnabled(readPrefs());
const setUpdatesEnabled = v => localStorage.setItem(PREF_KEY, JSON.stringify({ autoUpdate: v }));

let tr = k => k;
let available = null, dismissed = null, phase = 'idle', percent = null, result = '', kind = 'auto';

async function pluginCheck() {
  const { check } = await import('@tauri-apps/plugin-updater');
  return check({ timeout: 15000 });
}

async function check(manual) {
  if (!desktop()) return;
  if (manual) { result = ''; phase = 'checking'; dismissed = null; renderAll(); }
  const r = await runCheck({ check: pluginCheck, settings: { autoUpdate: updatesEnabled() }, manual });
  if (manual) { phase = 'idle'; result = r.status === 'available' ? '' : r.status; }
  if (r.status === 'available') available = r.available;
  renderAll();
}

async function install() {
  if (!available) return;
  let progress = { total: 0, done: 0 };
  phase = 'downloading'; percent = null; renderAll();
  try {
    await available.handle.downloadAndInstall(ev => {
      progress = applyProgress(progress, ev);
      percent = progressPercent(progress);
      if (ev.event === 'Finished') phase = 'installing';
      renderAll();
    });
    phase = 'installing'; renderAll();
    const { relaunch } = await import('@tauri-apps/plugin-process');
    await relaunch();
  } catch {
    phase = 'error'; renderAll();
  }
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text; // always text, never HTML
  if (cls) e.className = cls;
  return e;
}

function renderBanner() {
  let box = document.querySelector('#update-banner');
  if (!box) {
    box = el('aside');
    box.id = 'update-banner';
    box.setAttribute('role', 'status');
    document.body.prepend(box);
  }
  box.replaceChildren();
  box.hidden = !(desktop() && bannerVisible(available, dismissed));
  if (box.hidden) return;
  const busy = phase === 'downloading' || phase === 'installing';
  const text = el('div', undefined, 'update-text');
  text.append(el('strong', fill(tr('update_available'), { v: available.version })));
  if (available.notes) text.append(el('p', available.notes, 'update-notes'));
  if (phase === 'downloading') text.append(el('p', percent === null ? tr('update_downloading_unknown') : fill(tr('update_downloading'), { p: percent }), 'update-fine'));
  if (phase === 'installing') text.append(el('p', tr('update_installing'), 'update-fine'));
  if (phase === 'error') text.append(el('p', tr('update_failed'), 'update-fine'));
  const actions = el('div', undefined, 'update-actions');
  const main = el('button', tr(kind === 'auto' ? 'update_install' : 'update_download_page'), 'primary');
  main.disabled = busy && kind === 'auto';
  main.onclick = kind === 'auto' ? install : () => invoke('open_target', { kind: 'url', target: RELEASES_URL }).catch(() => {});
  const later = el('button', tr('update_later'));
  later.disabled = busy;
  later.onclick = () => { dismissed = available.version; renderAll(); };
  actions.append(main, later);
  box.append(text, actions);
}

function renderSettings() {
  const status = document.querySelector('#update-status');
  if (!status) return;
  status.textContent = result === 'none' ? tr('update_none') : result === 'error' ? tr('update_check_failed') : '';
  const btn = document.querySelector('#update-check');
  if (btn) { btn.disabled = phase === 'checking'; btn.textContent = tr(phase === 'checking' ? 'update_checking' : 'update_check_now'); }
}

function renderAll() { renderBanner(); renderSettings(); }

// HTML for the settings dialog (translated static text only); call bindUpdateSettings() after showing it.
export function updateSettingsHtml() {
  if (!desktop()) return '';
  return `<h3>${tr('updates')}</h3><label class="update-toggle"><input id="update-auto" type="checkbox"${updatesEnabled() ? ' checked' : ''}> ${tr('update_auto')}</label><button id="update-check" type="button">${tr('update_check_now')}</button><p id="update-status" role="status"></p><p class="update-fine">${tr('update_privacy')}</p>`;
}
export function bindUpdateSettings() {
  const box = document.querySelector('#update-auto');
  if (!box) return;
  box.onchange = () => setUpdatesEnabled(box.checked);
  document.querySelector('#update-check').onclick = () => check(true);
  renderSettings();
}

// Call on every (re)render with the translator for the current language.
export function setUpdateTranslator(fn) { tr = fn; renderAll(); }

export function startUpdater(translator) {
  tr = translator;
  if (!desktop()) return;
  invoke('update_install_kind').then(k => { kind = k; renderAll(); }).catch(() => { kind = 'manual'; });
  setTimeout(() => check(false), FIRST_CHECK_MS);
  setInterval(() => check(false), CHECK_EVERY_MS);
}
