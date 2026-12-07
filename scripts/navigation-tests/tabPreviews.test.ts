// Tab previews kept between starts of the app (TABS-40): src/browser/tabPreviewStore.ts and its use in Browser.ts.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { Browser } from '../../src/browser/Browser';
import {
  parsePreviewFileName,
  previewFileName,
  setTabPreviewStore,
  type SavedPreview,
} from '../../src/browser/tabPreviewStore';

function memoryStore(saved: Record<string, SavedPreview> = {}) {
  const files = new Map(Object.entries(saved));
  setTabPreviewStore({
    load: () => new Map(files),
    save: (uid, dataUri, aspect) => void files.set(uid, { uri: dataUri, aspect }),
    remove: (uid) => void files.delete(uid),
    prune: (open) => {
      for (const uid of [...files.keys()]) if (!open.has(uid)) files.delete(uid);
    },
  });
  return files;
}

afterEach(() => setTabPreviewStore(null));

test('a preview file is named by the tab and the picture’s shape', () => {
  assert.equal(previewFileName('aB3_x-9z', 0.6), 'aB3_x-9z@600.jpg');
  assert.deepEqual(parsePreviewFileName('aB3_x-9z@600.jpg'), { uid: 'aB3_x-9z', aspect: 0.6 });
  assert.equal(parsePreviewFileName('../x@600.jpg'), null);
  assert.equal(parsePreviewFileName('abc@0.jpg'), null);
  assert.equal(parsePreviewFileName('abc.jpg'), null);
});

test('restored tabs get their saved previews; previews of tabs that are gone are removed', () => {
  const files = memoryStore({
    one: { uri: 'file:///one.jpg', aspect: 1.5 },
    gone: { uri: 'file:///gone.jpg', aspect: 0.5 },
  });
  const browser = new Browser({
    tabs: [
      { url: 'https://a.example/', title: 'A', uid: 'one' },
      { url: 'https://b.example/', title: 'B', uid: 'two' },
    ],
    activeIndex: 0,
  });
  const [a, b] = browser.tabsOf(false);
  assert.equal(a.thumbnail, 'file:///one.jpg');
  assert.equal(a.thumbnailAspect, 1.5);
  assert.equal(b.thumbnail, null);
  assert.deepEqual([...files.keys()], ['one']);
});

test('closing a tab removes its preview', () => {
  const files = memoryStore({ one: { uri: 'file:///one.jpg', aspect: 1 }, two: { uri: 'file:///two.jpg', aspect: 1 } });
  const browser = new Browser({
    tabs: [
      { url: 'https://a.example/', title: 'A', uid: 'one' },
      { url: 'https://b.example/', title: 'B', uid: 'two' },
    ],
    activeIndex: 0,
  });
  browser.closeTab(browser.tabsOf(false)[1].id);
  assert.deepEqual([...files.keys()], ['one']);
});
