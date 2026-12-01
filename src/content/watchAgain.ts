/**
 * A video site's watch page on a device whose web view has no Media Source Extensions: the iOS build on an Apple Silicon
 * Mac (`DATA-38`; why it has none and what else was tried: `DATA-37`, both in docs/design/03-data-on-the-phone.md).
 *
 * The page's embedded player data then holds only Media Source formats, so the player says it can't play the video.
 * Opened by a click inside the site the same video plays: the site asks for the video data itself and that answer has a
 * stream that needs no Media Source (HLS). So when the player has given up after a fresh load, this script asks the
 * site for its own in-page navigation to the same video (one second later than the address says, which is what makes
 * the player start over), then puts the address back as the user opened it and starts the video as a click would.
 *
 * It runs once per page load, only in the main frame, only on the hosts below, and does nothing where either kind of
 * Media Source exists (iPhone, iPad, Android) or where the embedded data is playable. Found and checked on the Mac
 * itself with a diagnostic build, 1 Dec 2026: plain, timed and playlist addresses.
 */

/** Exact host names the script runs on. */
export const WATCH_AGAIN_HOSTS: readonly string[] = ['www.youtube.com', 'youtube.com'];

/** How long after the site's own "page is ready" event the navigation is asked for, in milliseconds. */
const SETTLE_MS = 500;

/**
 * The start time in a watch address ("90", "90s", "1m30s", "1h2m3s") in seconds, as page JavaScript (also run by the
 * tests, so they test what ships). Anything else is 0.
 */
export const WATCH_START_SECONDS = String.raw`function watchStartSeconds(t) {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return +t;
  var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
}`;

/** The page script: document start, every load; it decides by itself whether it has anything to do. */
export function watchAgainScript(hosts: readonly string[] = WATCH_AGAIN_HOSTS): string {
  return String.raw`(function () {
  if (window.top !== window) return;
  var HOSTS = ${JSON.stringify(hosts)};
  if (HOSTS.indexOf(location.hostname) < 0) return;
  if (typeof window.MediaSource !== 'undefined' || typeof window.ManagedMediaSource !== 'undefined') return;
  if (window.__qutaiWatchAgain) return;
  try { Object.defineProperty(window, '__qutaiWatchAgain', { value: true }); } catch (e) { return; }
  ${WATCH_START_SECONDS}
  var tries = 0, done = false, settledAt = 0;
  // The site's own "page is ready" event; it also fires for the first load.
  document.addEventListener('yt-navigate-finish', function first() {
    document.removeEventListener('yt-navigate-finish', first);
    settledAt = Date.now();
  });
  function check() {
    if (location.pathname !== '/watch') return;
    var app = document.querySelector('ytd-app'), player = document.querySelector('#movie_player'), data = null;
    try { data = player && player.getPlayerResponse && player.getPlayerResponse(); } catch (e) {}
    var s = data && data.streamingData;
    if (!app || !s) return;
    if (s.hlsManifestUrl || (s.formats && s.formats.length)) { done = true; return; }
    // Only once the player has given up and the page has settled does a navigation restart the player.
    if (!player.querySelector('.ytp-error-content-wrap')) return;
    if (!settledAt || Date.now() - settledAt < ${SETTLE_MS}) return;
    done = true;
    var q = new URLSearchParams(location.search), id = q.get('v');
    if (!id) return;
    var original = location.href, start = watchStartSeconds(q.get('t') || q.get('start')) + 1;
    var watch = { videoId: id, startTimeSeconds: start }, url = '/watch?v=' + encodeURIComponent(id);
    var list = q.get('list'), index = parseInt(q.get('index') || '', 10);
    if (list) {
      watch.playlistId = list;
      url += '&list=' + encodeURIComponent(list);
      if (index > 0) { watch.index = index - 1; url += '&index=' + index; }
    }
    url += '&t=' + start + 's';
    document.addEventListener('yt-navigate-finish', function again() {
      document.removeEventListener('yt-navigate-finish', again);
      // The address the user opened, so a reload or a copied link has no added start time.
      try { history.replaceState(history.state, '', original); } catch (e) {}
      // Start it as a click would have; the autoplay rule still decides whether it may.
      setTimeout(function () {
        try { var p = document.querySelector('#movie_player'); if (p && p.playVideo) p.playVideo(); } catch (e) {}
      }, 600);
    });
    app.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint: {
      commandMetadata: { webCommandMetadata: { url: url, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 } },
      watchEndpoint: watch,
    } } }));
  }
  var timer = setInterval(function () {
    if (!done && ++tries <= 160) { try { check(); } catch (e) { done = true; } }
    if (done || tries > 160) clearInterval(timer);
  }, 250);
})();`;
}
