import * as SecureStore from 'expo-secure-store';

/**
 * Whether the new tab page's foldable sections are open (UI-70 "Recently visited", UI-101 "Bookmarks"): kept on the
 * phone, open until the user closes them, and carried in backups (DATA-41).
 */
export type NewTabSections = { recentOpen?: boolean; bookmarksOpen?: boolean };

export const NEW_TAB_SECTION_KEYS = {
  recentOpen: 'newtab_recent_open',
  bookmarksOpen: 'newtab_bookmarks_open',
} as const;

type Section = keyof typeof NEW_TAB_SECTION_KEYS;
const SECTIONS = Object.keys(NEW_TAB_SECTION_KEYS) as Section[];

/** What this phone has, for a backup: only the sections the user has opened or closed. */
export async function readNewTabSections(): Promise<NewTabSections | undefined> {
  const out: NewTabSections = {};
  for (const section of SECTIONS) {
    const v = await SecureStore.getItemAsync(NEW_TAB_SECTION_KEYS[section]).catch(() => null);
    if (v === '0' || v === '1') out[section] = v === '1';
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * What a restore leaves (pure, tested): replace takes the backup's; merge takes it only where this phone still has the
 * default (open: never chosen, or chosen open), as for the settings.
 */
export function newTabSectionsAfter(
  current: NewTabSections,
  backup: NewTabSections | undefined,
  mode: 'merge' | 'replace',
): NewTabSections {
  const next: NewTabSections = { ...current };
  if (!backup) return next;
  for (const section of SECTIONS) {
    const value = backup[section];
    if (value === undefined) continue;
    if (mode === 'replace' || current[section] !== false) next[section] = value;
  }
  return next;
}

/** Writes what a restore brings; the app starts again after it, so every new tab page reads it then. */
export async function restoreNewTabSections(backup: NewTabSections | undefined, mode: 'merge' | 'replace'): Promise<void> {
  if (!backup) return;
  const current = (await readNewTabSections()) ?? {};
  const next = newTabSectionsAfter(current, backup, mode);
  for (const section of SECTIONS) {
    const value = next[section];
    if (value === undefined || value === current[section]) continue;
    await SecureStore.setItemAsync(NEW_TAB_SECTION_KEYS[section], value ? '1' : '0').catch(() => {});
  }
}
