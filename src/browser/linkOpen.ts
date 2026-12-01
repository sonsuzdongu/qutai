/**
 * A link clicked with ⌘ held, or with the middle mouse button, opens in a new tab behind the one on screen, as in
 * desktop browsers (UI-100; a Mac, and an iPad with a keyboard or mouse). The web view itself reports neither the
 * key nor the button with a navigation, so a page script, in every frame at document start, sees the click first,
 * keeps the page from following the link, and hands the address to the app.
 *
 * Only http(s) addresses, only for a real click (trusted input), and the app opens the tab only from the tab on
 * screen. Plain ES5 in a string, like the page script. The message carries the tab's nonce, which only this script
 * knows.
 */

/** Longest address passed on. */
export const LINK_OPEN_LIMIT = 8192;

export function linkOpenScript(nonce: string): string {
  return String.raw`(function () {
  var MARK = '__qutaiLinkOpenInstalled';
  if (window[MARK]) return;
  try { Object.defineProperty(window, MARK, { value: true }); } catch (e) { return; }
  // Called directly, never through Function.prototype.call / .apply: a page can replace those and read what passes
  // through them (the nonce in a message to the app), or make a call do nothing.
  var apply = window.Reflect && window.Reflect.apply;
  if (typeof apply !== 'function') return;
  var NONCE = ${JSON.stringify(nonce)};
  var LIMIT = ${LINK_OPEN_LIMIT};
  var bridge = window.ReactNativeWebView;
  var post = bridge && bridge.postMessage;
  if (!post) return;
  var stringify = JSON.stringify;
  function linkOf(node) {
    for (var n = node, i = 0; n && i < 12; n = n.parentNode, i++) {
      if (n.tagName && String(n.tagName).toLowerCase() === 'a' && n.href) return n;
    }
    return null;
  }
  function onClick(e) {
    if (!e.isTrusted) return;
    // The main button with ⌘ (and no other key), or the middle button.
    var wanted = (e.button === 0 && e.metaKey && !e.ctrlKey && !e.altKey) || e.button === 1;
    if (!wanted) return;
    var a = linkOf(e.target);
    if (!a) return;
    var url = String(a.href);
    if (!/^https?:\/\//i.test(url) || url.length > LIMIT) return;
    e.preventDefault();
    e.stopPropagation();
    try { apply(post, bridge, [stringify({ __qutaiOpenLink: NONCE, url: url, front: !!e.shiftKey })]); } catch (err) {}
  }
  window.addEventListener('click', onClick, true);
  window.addEventListener('auxclick', onClick, true);
})();
`;
}

/** The link a page handed over, if `data` is that message from this tab's script; null otherwise. */
export function parseLinkOpenMessage(data: string, nonce: string): { url: string; front: boolean } | null {
  if (!data.startsWith('{"__qutaiOpenLink"')) return null;
  let msg: unknown;
  try {
    msg = JSON.parse(data);
  } catch {
    return null;
  }
  if (!msg || typeof msg !== 'object') return null;
  const m = msg as Record<string, unknown>;
  if (m.__qutaiOpenLink !== nonce || typeof m.url !== 'string') return null;
  if (!/^https?:\/\//i.test(m.url) || m.url.length > LINK_OPEN_LIMIT) return null;
  return { url: m.url, front: m.front === true };
}
