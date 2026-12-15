import { SITE } from './config.js';

/** Rough install age carried in the uninstall URL. */
export type AgeBucket = 'd0' | 'd1-7' | 'd8-30' | 'd31+';

/** What the extension remembers for the uninstall survey. Unknown fields are simply absent. */
export interface UninstallSurveyState {
  installedAt?: number;
  used?: true;
}

const STATE_KEY = 'uninstallSurveyState';
const SUMMARY_CACHE_KEY = 'gReviewSummCache';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Every read-modify-write and every URL refresh runs on this chain, in order, so
 * the refresh started at service-worker start cannot land after — and overwrite —
 * the one that follows recordInstall.
 */
let queue: Promise<void> = Promise.resolve();

function enqueue(work: () => Promise<void>): Promise<void> {
  queue = queue.then(work, work);
  return queue;
}

export function ageBucket(installedAt: number, now: number): AgeBucket {
  const days = Math.floor((now - installedAt) / DAY_MS);
  if (days <= 0) return 'd0';
  if (days <= 7) return 'd1-7';
  if (days <= 30) return 'd8-30';
  return 'd31+';
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Keeps any field the stored object already holds, so a write never replaces it whole. */
function asState(value: unknown): UninstallSurveyState {
  return isObject(value) ? { ...(value as UninstallSurveyState) } : {};
}

function hasOwnKeys(value: unknown): boolean {
  return isObject(value) && Object.keys(value).length > 0;
}

export function buildUninstallUrl(
  base: string,
  version: string,
  state: UninstallSurveyState,
  now: number,
): string {
  const url = new URL(base);
  url.searchParams.set('v', version);
  if (Number.isFinite(state.installedAt)) {
    url.searchParams.set('age', ageBucket(state.installedAt as number, now));
  }
  if (state.used) {
    url.searchParams.set('used', '1');
  } else if (Number.isFinite(state.installedAt)) {
    url.searchParams.set('used', '0');
  }
  return url.toString();
}

/** Refreshes the URL from the stored state. Never throws. */
async function refreshNow(): Promise<void> {
  try {
    const stored = await chrome.storage.local.get(STATE_KEY);
    const state = asState(stored[STATE_KEY]);
    const version = chrome.runtime.getManifest().version;
    await chrome.runtime.setUninstallURL(buildUninstallUrl(SITE.UNINSTALL_SURVEY, version, state, Date.now()));
  } catch (err) {
    console.warn('[Review Atlas] Could not set the uninstall URL:', err);
  }
}

export function refreshUninstallUrl(): Promise<void> {
  return enqueue(refreshNow);
}

export function recordInstall(reason: string): Promise<void> {
  return enqueue(async () => {
    try {
      if (reason === 'install') {
        const stored = await chrome.storage.local.get(STATE_KEY);
        const state = asState(stored[STATE_KEY]);
        if (state.installedAt === undefined) {
          await chrome.storage.local.set({ [STATE_KEY]: { ...state, installedAt: Date.now() } });
        }
      } else if (reason === 'update') {
        const stored = await chrome.storage.local.get([STATE_KEY, SUMMARY_CACHE_KEY]);
        const state = asState(stored[STATE_KEY]);
        // A cached summary proves one succeeded, even before this version saw it.
        if (state.used === undefined && hasOwnKeys(stored[SUMMARY_CACHE_KEY])) {
          await chrome.storage.local.set({ [STATE_KEY]: { ...state, used: true } });
        }
      }
    } catch (err) {
      console.warn('[Review Atlas] Could not save the uninstall survey state:', err);
    }
    await refreshNow();
  });
}

export function markUsed(): Promise<void> {
  return enqueue(async () => {
    try {
      const stored = await chrome.storage.local.get(STATE_KEY);
      const state = asState(stored[STATE_KEY]);
      if (state.used === undefined) {
        await chrome.storage.local.set({ [STATE_KEY]: { ...state, used: true } });
        await refreshNow();
      }
    } catch (err) {
      console.warn('[Review Atlas] Could not save the uninstall survey state:', err);
    }
  });
}
