// A watch page on a device without Media Source Extensions (src/content/watchAgain.ts, DATA-38): the start-time reader
// as the page runs it, and the page script against a small stand-in for the page (what it waits for, the navigation it
// asks the site for, the address it puts back, and when it does nothing).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { WATCH_AGAIN_HOSTS, WATCH_START_SECONDS, watchAgainScript } from '../../src/content/watchAgain.ts';

const seconds = vm.runInNewContext(`${WATCH_START_SECONDS}\nwatchStartSeconds`) as (t: string | null) => number;

test('a start time is read in every form the site writes it', () => {
  assert.equal(seconds('90'), 90);
  assert.equal(seconds('90s'), 90);
  assert.equal(seconds('1m30s'), 90);
  assert.equal(seconds('1h2m3s'), 3723);
  assert.equal(seconds('2m'), 120);
  assert.equal(seconds(null), 0);
  assert.equal(seconds(''), 0);
  assert.equal(seconds('soon'), 0);
});

type Page = {
  href: string;
  mediaSource?: boolean;
  managed?: boolean;
  streamingData?: Record<string, unknown> | null;
  error?: boolean;
  frame?: boolean;
};

/** A stand-in for the page: just what the script touches, with timers and events run by hand. */
function page(p: Page) {
  const url = new URL(p.href);
  const timers: (() => void)[] = [];
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const navigations: { url: string; watchEndpoint: Record<string, unknown> }[] = [];
  const replaced: string[] = [];
  let played = 0;
  const state = { streamingData: p.streamingData === undefined ? { adaptiveFormats: [{}] } : p.streamingData, error: p.error ?? true };
  const player = {
    getPlayerResponse: () => (state.streamingData ? { streamingData: state.streamingData } : {}),
    querySelector: (sel: string) => (sel === '.ytp-error-content-wrap' && state.error ? {} : null),
    playVideo: () => { played += 1; },
  };
  const app = {
    dispatchEvent: (e: { type: string; detail: { endpoint: { commandMetadata: { webCommandMetadata: { url: string } }; watchEndpoint: Record<string, unknown> } } }) => {
      assert.equal(e.type, 'yt-navigate');
      // Copied out of the page's own object world, so it compares equal to objects made here.
      navigations.push(JSON.parse(JSON.stringify({ url: e.detail.endpoint.commandMetadata.webCommandMetadata.url, watchEndpoint: e.detail.endpoint.watchEndpoint })));
      return true;
    },
  };
  const document = {
    addEventListener: (type: string, fn: (e: unknown) => void) => { (listeners[type] ??= []).push(fn); },
    removeEventListener: (type: string, fn: (e: unknown) => void) => { listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn); },
    querySelector: (sel: string) => (sel === 'ytd-app' ? app : sel === '#movie_player' ? player : null),
  };
  const window: Record<string, unknown> = {};
  if (p.mediaSource) window.MediaSource = function MediaSource() {};
  if (p.managed) window.ManagedMediaSource = function ManagedMediaSource() {};
  window.top = p.frame ? {} : window;
  let now = 1000;
  const context = vm.createContext({
    window,
    document,
    location: { hostname: url.hostname, pathname: url.pathname, search: url.search, href: url.href },
    history: { state: { a: 1 }, replaceState: (_s: unknown, _t: string, to: string) => { replaced.push(to); } },
    URLSearchParams,
    CustomEvent: class { type: string; detail: unknown; constructor(type: string, init: { detail: unknown }) { this.type = type; this.detail = init.detail; } },
    Date: { now: () => now },
    setInterval: (fn: () => void) => { timers.push(fn); return timers.length; },
    clearInterval: (id: number) => { timers[id - 1] = () => {}; },
    setTimeout: (fn: () => void) => { timers.push(fn); return timers.length; },
    Object,
    parseInt,
    encodeURIComponent,
  });
  vm.runInContext(watchAgainScript(), context);
  return {
    navigations,
    replaced,
    state,
    get played() { return played; },
    /** Time passes: every timer installed so far runs once. */
    tick(ms = 250) { now += ms; for (const t of [...timers]) t(); },
    ready() { for (const fn of [...(listeners['yt-navigate-finish'] ?? [])]) fn({}); },
  };
}

const WATCH = 'https://www.youtube.com/watch?v=abc123';

test('the hosts are the site\'s desktop watch hosts', () => {
  assert.deepEqual([...WATCH_AGAIN_HOSTS], ['www.youtube.com', 'youtube.com']);
});

test('when the player has given up and the page is ready, the site is asked to open the same video one second in', () => {
  const p = page({ href: WATCH });
  p.tick();
  assert.equal(p.navigations.length, 0, 'not before the page says it is ready');
  p.ready();
  p.tick(100);
  assert.equal(p.navigations.length, 0, 'not within half a second of that');
  p.tick(500);
  assert.deepEqual(p.navigations, [{ url: '/watch?v=abc123&t=1s', watchEndpoint: { videoId: 'abc123', startTimeSeconds: 1 } }]);
  p.tick();
  p.tick();
  assert.equal(p.navigations.length, 1, 'once per page load');
});

test('after that navigation the address is put back and the video is started', () => {
  const p = page({ href: WATCH });
  p.ready();
  p.tick(600);
  assert.deepEqual(p.replaced, []);
  p.ready();
  assert.deepEqual(p.replaced, [WATCH]);
  p.tick(600);
  assert.equal(p.played, 1);
});

test('a start time and a playlist in the address are kept', () => {
  const p = page({ href: 'https://www.youtube.com/watch?v=abc123&list=PLx&index=3&t=1m30s' });
  p.ready();
  p.tick(600);
  assert.deepEqual(p.navigations, [
    { url: '/watch?v=abc123&list=PLx&index=3&t=91s', watchEndpoint: { videoId: 'abc123', startTimeSeconds: 91, playlistId: 'PLx', index: 2 } },
  ]);
});

test('nothing happens while the player has not given up', () => {
  const p = page({ href: WATCH, error: false });
  p.ready();
  p.tick(600);
  assert.equal(p.navigations.length, 0);
  p.state.error = true;
  p.tick();
  assert.equal(p.navigations.length, 1, 'it does once the player shows its error');
});

test('nothing happens when the embedded data is playable', () => {
  for (const streamingData of [{ hlsManifestUrl: 'https://example.test/a.m3u8' }, { formats: [{ itag: 18 }] }]) {
    const p = page({ href: WATCH, streamingData });
    p.ready();
    p.tick(600);
    p.tick();
    assert.equal(p.navigations.length, 0);
  }
});

test('nothing happens where Media Source exists, on other hosts, on other pages or in a frame', () => {
  const cases: Page[] = [
    { href: WATCH, mediaSource: true },
    { href: WATCH, managed: true },
    { href: 'https://m.youtube.com/watch?v=abc123' },
    { href: 'https://example.com/watch?v=abc123' },
    { href: 'https://www.youtube.com/shorts/abc123' },
    { href: WATCH, frame: true },
  ];
  for (const c of cases) {
    const p = page(c);
    p.ready();
    p.tick(600);
    p.tick();
    assert.equal(p.navigations.length, 0, c.href);
  }
});
