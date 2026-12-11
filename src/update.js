// Automatic update logic (desktop app only). Pure helpers live here so they can be unit-tested;
// the plugin calls are injected (see UpdateBanner.jsx). The signature check itself is done by
// tauri-plugin-updater against the public key embedded in tauri.conf.json.

export const FIRST_CHECK_MS = 10_000;
export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
export const MAX_NOTES = 600;
export const RELEASES_URL = 'https://github.com/jeremdevgit/decklight/releases';

// The setting is on unless the user turned it off explicitly.
export const autoCheckEnabled = settings => settings?.autoUpdate !== false;

// Release notes are shown as plain text only: drop control characters, cap the length.
export function notesText(body, max = MAX_NOTES) {
  const text = String(body ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

// "Later" hides one version until the next launch (the dismissed version is kept in memory only).
export const bannerVisible = (available, dismissedVersion) => Boolean(available) && available.version !== dismissedVersion;

// One check. Automatic checks stay silent: they return 'skipped' when disabled and 'error'
// (which the UI ignores) when offline; only a manual check reports 'none' and 'error' to the user.
export async function runCheck({ check, settings, manual = false }) {
  if (!manual && !autoCheckEnabled(settings)) return { status: 'skipped' };
  try {
    const update = await check();
    if (!update) return { status: 'none' };
    return { status: 'available', available: { version: String(update.version), notes: notesText(update.body), handle: update } };
  } catch {
    return { status: 'error' };
  }
}

// Folds a downloadAndInstall event into { total, done }; progress is null while the size is unknown.
export function applyProgress(state, event) {
  if (event?.event === 'Started') return { total: Number(event.data?.contentLength) || 0, done: 0 };
  if (event?.event === 'Progress') return { ...state, done: state.done + (Number(event.data?.chunkLength) || 0) };
  return state;
}
export const progressPercent = state => (state.total > 0 ? Math.min(100, Math.round((state.done / state.total) * 100)) : null);
