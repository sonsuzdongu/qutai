import { Directory, File, Paths } from 'expo-file-system';
import { parsePreviewFileName, previewFileName, type SavedPreview, type TabPreviewStore } from '../browser/tabPreviewStore';

/**
 * Tab previews on disk (TABS-40): one small JPEG per open normal tab in the app's cache folder, so the tab screen
 * shows them again after the app was closed. Written when a preview is taken, removed when the tab closes; a file
 * whose tab is not open any more goes at the next start. Incognito tabs never reach this (Tab.captureThumbnail).
 * Never in a backup (DATA-5). The system may empty the cache folder when the device is short of space: the cards
 * then show their placeholder until the tab is opened again.
 */
const dir = new Directory(Paths.cache, 'tab-previews');

function files(): File[] {
  try {
    return dir.exists ? dir.list().filter((item): item is File => item instanceof File) : [];
  } catch {
    return [];
  }
}

function removeFiles(uid: string, except?: string) {
  for (const file of files()) {
    if (file.name === except || parsePreviewFileName(file.name)?.uid !== uid) continue;
    try {
      file.delete();
    } catch {}
  }
}

export const tabPreviews: TabPreviewStore = {
  load() {
    const found = new Map<string, SavedPreview>();
    for (const file of files()) {
      const parsed = parsePreviewFileName(file.name);
      if (parsed) found.set(parsed.uid, { uri: file.uri, aspect: parsed.aspect });
    }
    return found;
  },
  save(uid, dataUri, aspect) {
    const base64 = /^data:image\/jpe?g;base64,(.+)$/s.exec(dataUri)?.[1];
    if (!base64) return;
    try {
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
      const name = previewFileName(uid, aspect);
      // A preview that could not be written is only missing after the next start.
      void Promise.resolve(new File(dir, name).write(base64, { encoding: 'base64' })).catch(() => {});
      // The same tab at another shape (the window was resized) left a file under another name.
      removeFiles(uid, name);
    } catch {}
  },
  remove(uid) {
    removeFiles(uid);
  },
  prune(open) {
    for (const file of files()) {
      const parsed = parsePreviewFileName(file.name);
      if (parsed && open.has(parsed.uid)) continue;
      try {
        file.delete();
      } catch {}
    }
  },
};
