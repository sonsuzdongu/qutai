/**
 * Global Privacy Control (DATA-36 in docs/design/03-data-on-the-phone.md): with the setting on, every page and frame
 * reads `navigator.globalPrivacyControl === true`, the signal consent tools look for ("do not sell or share my data").
 * Installed at document start, before the page's own scripts. Pure: tested with node:test
 * (scripts/useragent-tests/privacySignal.test.ts).
 *
 * The matching request header (`Sec-GPC: 1`) is not sent: neither system web view lets an app add a header to every
 * request, and sending it on some requests only would tell sites two different things.
 */
export const GPC_SCRIPT = `(function () {
  try {
    var proto = window.Navigator && window.Navigator.prototype;
    if (!proto || navigator.globalPrivacyControl === true) return;
    Object.defineProperty(proto, 'globalPrivacyControl', {
      get: function () { return true; }, enumerable: true, configurable: true
    });
  } catch (e) {}
})();`;

/** The script for a tab's document start: the signal when the setting is on, nothing otherwise. */
export function privacySignalScript(globalPrivacyControl: boolean): string {
  return globalPrivacyControl ? GPC_SCRIPT : '';
}
