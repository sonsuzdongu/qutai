/**
 * Where tabs keep their previews between starts of the app (TABS-40). The browser model only knows this shape; the
 * files are written by src/storage/tabPreviews.ts, which the app installs before it restores the tabs. Without a
 * store (tests) previews live in memory only, as before.
 */
export type SavedPreview = { uri: string; aspect: number };

export type TabPreviewStore = {
  /** Every saved preview by the tab's uid. */
  load(): Map<string, SavedPreview>;
  /** Saves a tab's newest preview (a JPEG data URI), replacing the one before. */
  save(uid: string, dataUri: string, aspect: number): void;
  /** The tab closed: its preview goes. */
  remove(uid: string): void;
  /** Removes the previews of tabs that are not open any more (left behind by a crash or a cleared session). */
  prune(open: ReadonlySet<string>): void;
};

let store: TabPreviewStore | null = null;

export function setTabPreviewStore(next: TabPreviewStore | null) {
  store = next;
}

export const tabPreviewStore = (): TabPreviewStore | null => store;

/** A preview file's name: the tab's uid and the picture's width / height in thousandths. */
export function previewFileName(uid: string, aspect: number): string {
  const shape = Math.min(9999, Math.max(1, Math.round(aspect * 1000)));
  return `${uid}@${shape}.jpg`;
}

/** The uid and shape a preview file's name holds; null for any other file. */
export function parsePreviewFileName(name: string): { uid: string; aspect: number } | null {
  const match = /^([A-Za-z0-9_-]{1,80})@(\d{1,4})\.jpg$/.exec(name);
  if (!match) return null;
  const shape = Number(match[2]);
  return shape > 0 ? { uid: match[1], aspect: shape / 1000 } : null;
}
