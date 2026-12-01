import { BLOB_KEEP_SCRIPT } from '../browser/pageScript';
import { PageDownload, pageDownloadFrom } from '../browser/downloadRequests';
import { ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Browser } from '../browser/Browser';
import type { SearchEngineId } from '../browser/search';
import { CONTEXT_MENU_SCRIPT, ContextTarget, parseContextTarget } from '../browser/contextMenu';
import { parseSelection, SELECTION_SCRIPT } from '../browser/selection';
import { adBlockScript, COOKIE_BANNER_SCRIPT, isAdUrl, isHostIn } from '../content';
import { AD_HOSTS } from '../content/adBlock';
import { PageRule, siteRulesScript } from '../content/siteRules';
import { VIDEO_AD_RULES, videoAdScript } from '../content/videoAds';
import { watchAgainScript } from '../content/watchAgain';
import { PageStyle, userStylesScript } from '../content/userStyles';
import { keptScriptsReadyScript } from '../content/userScripts';
import { keptScripts } from '../browser/keptScripts';
import { pageStyleState } from '../browser/pageStyleState';
import { iosStoreKey } from '../device/cookieStore';
import { siteKey } from '../agent/sitePolicy';
import { allowInsecure, upgradeToHttps } from '../browser/httpsOnly';
import {
  desktopModeUserAgent,
  DESKTOP_VIEWPORT_SCRIPT,
  SAFARI_APPLICATION_NAME,
  textZoomScript,
} from '../browser/desktopMode';
import { isAppLinkError, linkTarget, toLoadError } from '../browser/navigation';
import { certificateExceptionsFor, mayBypassCertificate, noteValidCertificate } from '../browser/certificateExceptions';
import { isLocalUrl } from '../browser/localNetwork';
import { endLaunchChain, mayOfferExternal, noteUserGesture, touchedRecently } from '../browser/externalGuard';
import { isUserTap, windowOpensInFront } from '../browser/pendingNavigation';
import { closesOnWindowClose, closesRefusedPopup, planPopupOpen } from '../browser/popups';
import { releasePopup } from '../device/popupWindows';
import { HttpAuthQueue, httpAuthDialogParts, parseHttpAuthRequest, type HttpAuthRequest } from '../browser/httpAuth';
import { answerHttpAuth, cancelHttpAuth } from '../device/httpAuth';
import { parseShareMessage, shareDoneScript, webShareScript } from '../browser/webShare';
import { parseCopyMessage, pageCopyScript } from '../browser/pageCopy';
import { linkOpenScript, parseLinkOpenMessage } from '../browser/linkOpen';
import { offersTabStrip } from '../ui/tabStrip';
import * as Clipboard from 'expo-clipboard';
import { shareFromPage } from '../device/link';
import { FORM_ANSWER_IDLE, formAnswer } from '../browser/formResubmission';
import { parseScrollMessage, restoreScrollScript, SCROLL_MEMORY_SCRIPT } from '../browser/scrollMemory';
import { FORCE_ZOOM_SCRIPT } from '../browser/forceZoom';
import { PLAIN_TEXT_THEME_SCRIPT } from '../browser/plainTextTheme';
import { geolocationScript } from '../browser/geolocation';
import { FILE_CAPTURE_SCRIPT, handleFileCaptureMessage } from '../browser/fileCapture';
import { mediaCaptureScript } from '../browser/mediaCapture';
import { playbackScript } from '../browser/playback';
import { autoplayGuardScript } from '../browser/autoplay';
import { openExternal } from '../browser/openExternal';
import { takeSignInLink } from './AccountLinks';
import { PULL_STATE_SCRIPT } from '../browser/pullToRefresh';
import { handleUserAgentMessage, USER_AGENT_SCRIPT, useChromeUserAgent } from '../browser/userAgent';
import { tabUserAgent } from '../browser/customUserAgent';
import { privacySignalScript } from '../browser/privacySignal';
import type { Tab } from '../browser/Tab';
import { t } from '../i18n';
import { usePalette } from '../ui/theme';
import { dialog } from './Dialog';
import { CrashPage, ErrorPage } from './ErrorPage';
import type { LibraryTab } from './LibraryScreen';
import { NewTabPage } from './NewTabPage';
import { tabInspectable } from '../browser/devTools';
import { isIosAppOnMac, stripDevice } from '../device/macDevice';
import { baseZoomFor, pageZoomTextSize, textSizeByPageZoom, webViewPageZoom } from '../browser/pageZoom';
import { viewportZoomScript } from '../browser/viewportZoom';
import { useSiteZoomLevel } from '../browser/siteZoom';
import { ReaderPrefs, ReaderView } from './ReaderView';


/** iOS: the page zoom that shows pages at their normal size (a Mac: Safari's size, UI-84). */
const IOS_BASE_PAGE_ZOOM = baseZoomFor(stripDevice);
// A video site's watch page where the web view has no Media Source (the iOS build on a Mac): DATA-38. iOS only; the
// script itself does nothing on iPhone and iPad, where Media Source exists.
const WATCH_AGAIN_SCRIPT = Platform.OS === 'ios' ? watchAgainScript() : '';
/** iPhone: the Settings text size is text-size-adjust; a Mac and an iPad ignore that, so it is page zoom there. */
const IOS_TEXT_SIZE_ADJUST = Platform.OS === 'ios' && !textSizeByPageZoom(stripDevice);
/** A Mac and an iPad zoom pages through the viewport (UI-84); iPhone and Android don't. */
const IOS_VIEWPORT_ZOOM = Platform.OS === 'ios' && textSizeByPageZoom(stripDevice);
/**
 * Renders every tab's WebView stacked on top of each other. Hidden tabs stay
 * mounted and laid out (only made invisible) so they keep their state and the
 * agent can still read and click in a tab the user isn't looking at.
 */
export type TabActions = {
  /** Open http:// pages over https:// (asking before falling back). */
  httpsOnly: boolean;
  /** Android: block third-party cookies (iOS always does). */
  blockThirdPartyCookies: boolean;
  /** "Allow developer tools" (WPERM-20). */
  devTools: boolean;
  /** Dark theme is on. */
  darkMode: boolean;
  blockAds: boolean;
  /**
   * Sites where ad and tracker blocking is off ("Don't block on this site"), with their subdomains; read natively
   * on every request (Android) or navigation (iOS), so a change applies from the next load.
   */
  blockingOffSites: string[];
  /**
   * Sites where the page's own JavaScript is off (WPERM-22), with their subdomains; read natively when a page starts
   * loading, so a change applies from the next load.
   */
  javaScriptOffSites: string[];
  /** "Tell sites not to sell or share my data": pages read navigator.globalPrivacyControl as true (DATA-36). */
  globalPrivacyControl: boolean;
  /** iOS: the compiled WebKit content rule lists to attach (see blocking.ts); empty until lists are compiled. */
  contentRuleLists: string[];
  hideCookieBanners: boolean;
  /** "Block video ads" (content/videoAds.ts): off by default; not on "Block ads and trackers here" off sites. */
  blockVideoAds: boolean;
  /**
   * The user's own hiding rules (content/siteRules.ts), enabled ones only; each page applies those that match its
   * address. Not on "Don't block on this site" sites, and none while blockAds is off.
   */
  siteRules: PageRule[];
  /** Domains the user blocks with their own rules, also caught by the page script blocker. */
  userBlockedHosts: string[];
  /**
   * The user's kept styles (content/userStyles.ts), enabled ones only; each page applies those whose scope matches.
   * Not ad blocking: they apply whatever the blocking switches say, in incognito tabs too (as hide rules do).
   */
  userStyles: PageStyle[];
  /**
   * Whether kept scripts may run (the setting is on and some are switched on): normal tabs then get the small "ready"
   * script, and browser/keptScripts.ts decides which scripts run on each page (docs/page-customisation.md).
   */
  keptScripts: boolean;
  /** A link or image was long-pressed in this tab. */
  onContextMenu: (tab: Tab, target: ContextTarget) => void;
  /** A link clicked with ⌘ or the middle button: opens in a new tab, behind unless `front` (UI-100). */
  onOpenLink: (tab: Tab, url: string, front: boolean) => void;
  /** The text selection in this tab changed ("" when cleared). */
  onSelection: (tab: Tab, text: string) => void;
  /** The page offered a file the WebView can't show (a download; on Android with what the WebView knows). */
  onDownload: (tab: Tab, download: PageDownload) => void;
  /** Page text size in percent. */
  textZoom: number;
  /** Pinch-zoom pages that turn zooming off. */
  forceZoom: boolean;
  /** The user's own User-Agent for tabs ('' is the default; DATA-35). */
  userAgent: string;
  /** "Keep playing in the background" (iOS: videos paused by WebKit on leaving the app play on as sound). */
  backgroundPlayback: boolean;
  /** "Let sites play videos with sound automatically": off, the autoplay guard holds sound back (autoplay.ts). */
  autoplaySound: boolean;
  /** Short notice for the user, e.g. when no app can open a link. */
  onNotice: (message: string) => void;
  /**
   * A page opened a window while the user wasn't on it, or without a touch: it opened behind the tab on screen
   * (never taking the screen from what the user is doing), and the user is told, with a way to switch to it.
   */
  onOpenedInBackground: (opened: Tab) => void;
  searchEngine: SearchEngineId;
  onAsk: (text: string) => void;
  /** "My apps" on the new tab page: asks the assistant for a first app (a draft, not sent). */
  onAskForApp: () => void;
  onOpenLibrary: (tab: LibraryTab) => void;
  /** Reader mode look (the text size is textZoom). */
  reader: Omit<ReaderPrefs, 'textZoom'>;
  onOpenReaderSettings: () => void;
};

export function BrowserView({
  browser,
  newTabActions,
}: {
  browser: Browser;
  newTabActions: TabActions;
}) {
  return (
    <View style={styles.container}>
      {/* Sleeping tabs have no WebView until they are woken. */}
      {browser.tabs
        .filter((tab) => !tab.asleep)
        .map((tab) => (
          <TabWebView
            key={tab.id}
            tab={tab}
            browser={browser}
            active={tab.id === browser.activeId}
            newTabActions={newTabActions}
          />
        ))}
      {/* The working glow and the action marker are drawn at screen level (App.tsx, docs/working-mode.md). */}
    </View>
  );
}

/** Asks the user for a site's user name and password and answers the waiting load (Cancel: the site's 401 page). */
async function askHttpAuth(req: HttpAuthRequest, incognito: boolean): Promise<void> {
  const parts = httpAuthDialogParts(req);
  const message = parts.lines
    .map((line) => (line.key === 'httpAuth.realm' ? t(line.key, { realm: line.realm }) : t(line.key)))
    .join('\n\n');
  const result = await dialog.show({
    title: t(parts.title.key, { host: parts.title.host }),
    message,
    input: { label: t('httpAuth.user'), kind: 'username', maxLength: 256 },
    // Incognito: the phone's password manager neither fills nor offers to save (nothing is remembered).
    password: { label: t('httpAuth.password'), private: incognito },
    buttons: [{ text: t('common.cancel'), style: 'cancel' }, { text: t('httpAuth.signIn') }],
  });
  if (result.button === 1) answerHttpAuth(req.id, result.text.trim(), result.password);
  else cancelHttpAuth(req.id);
}

function TabWebView({
  tab,
  browser,
  active,
  newTabActions,
}: {
  tab: Tab;
  browser: Browser;
  active: boolean;
  newTabActions: TabActions;
}) {
  // On iOS `incognito` gives each tab a non-persistent data store. On Android the
  // same prop calls CookieManager.removeAllCookies(), which logs the user out of
  // every normal tab and still shares cookies, so it is deliberately not used there:
  // incognito tabs get the incognito session's WebView profile instead (tab.profile,
  // see webviewProfile.ts), or share the default one where the WebView is too old.
  const iosIncognito = tab.incognito && Platform.OS === 'ios';
  const androidIncognito = tab.incognito && Platform.OS === 'android';
  const { textZoom, blockAds, blockingOffSites } = newTabActions;
  // Page zoom on a Mac and an iPad (UI-84): the device's base zoom (a Mac shows pages at Safari's size) times the site's
  // ⌘+/⌘− level, through the page's viewport (viewportZoomScript). The Settings text size: text-size-adjust on iPhone,
  // part of the zoom on an iPad; on a Mac the menu's Zoom replaces it.
  const zoomLevel = useSiteZoomLevel(siteKey(tab.url), tab.incognito);
  const pageZoom = IOS_VIEWPORT_ZOOM
    ? webViewPageZoom(zoomLevel, IOS_BASE_PAGE_ZOOM, pageZoomTextSize(stripDevice, textZoom))
    : 1;
  const zoomName = `__qutaiZoom${tab.messageNonce}`;
  const zoomScript = IOS_VIEWPORT_ZOOM ? viewportZoomScript(pageZoom, zoomName) : '';
  // The page script blocker (complements the native one: it catches what scripts add later) skips off sites itself.
  const { siteRules, userBlockedHosts } = newTabActions;
  const adScript = useMemo(
    () => (blockAds ? adBlockScript([...AD_HOSTS, ...userBlockedHosts], blockingOffSites) : ''),
    [blockAds, blockingOffSites, userBlockedHosts],
  );
  // "Block video ads": the ad plan taken out of the player's data before the player reads it. Every frame
  // (embedded players too); the script itself does nothing on other hosts or on off sites. Incognito tabs too.
  const videoScript = useMemo(
    () => (newTabActions.blockVideoAds ? videoAdScript(VIDEO_AD_RULES, blockingOffSites) : ''),
    [newTabActions.blockVideoAds, blockingOffSites],
  );
  // The user's own hiding rules; installed (empty) even while blocking is off, so turning rules off reaches open pages.
  const rulesScript = useMemo(
    () => siteRulesScript(blockAds ? siteRules : [], blockingOffSites),
    [blockAds, siteRules, blockingOffSites],
  );
  // The user's kept styles, unless "Styles off for this page" is on for this tab (pageStyleState).
  const stylesOff = useSyncExternalStore(pageStyleState.subscribe, () => pageStyleState.off(tab.id));
  const stylesScript = useMemo(() => userStylesScript(newTabActions.userStyles, stylesOff), [newTabActions.userStyles, stylesOff]);
  // Kept scripts never run in incognito tabs; the page only reports when it is ready (keptScripts decides).
  const keptReady = newTabActions.keptScripts && !tab.incognito ? keptScriptsReadyScript(tab.messageNonce) : '';
  const offSitesProp = useMemo(() => blockingOffSites.join('\n'), [blockingOffSites]);
  const javaScriptOffProp = useMemo(() => newTabActions.javaScriptOffSites.join('\n'), [newTabActions.javaScriptOffSites]);
  // Global Privacy Control (DATA-36): every frame, at document start.
  const privacyScript = privacySignalScript(newTabActions.globalPrivacyControl);
  const ruleListsProp = useMemo(() => newTabActions.contentRuleLists.join('\n'), [newTabActions.contentRuleLists]);
  // Navigations and windows the app itself blocks (built-in list) are let through on off sites.
  const scriptBlocking = () => blockAds && !isHostIn(siteKey(tab.url), blockingOffSites);
  // The page's navigator.geolocation goes through the app (per-site permission); installed in every frame
  // (frames are always refused). Android runs it in the main frame only and leaves native geolocation off.
  const geoScript = geolocationScript(tab.geolocation.nonce);
  // Runs before the page's own scripts: request blocking and banner hiding (no flash of the banner), main frame
  // only, and the geolocation bridge.
  // Also keeps blobs a page creates readable for its downloads (BLOB_KEEP_SCRIPT).
  const mainFrameEarly = [
    zoomScript,
    adScript,
    rulesScript,
    stylesScript,
    newTabActions.hideCookieBanners ? COOKIE_BANNER_SCRIPT : '',
    BLOB_KEEP_SCRIPT,
  ].join('\n');
  // getUserMedia asks the app (per-site permission) before the WebView's own capture may run; the native
  // mediaCaptureGrant prop below is what enforces it. Every frame on iOS (frames are refused), main frame on Android.
  const mediaScript = mediaCaptureScript(tab.media.nonce);
  // Watches the page's media (audible tab, background playback, media controls); every frame on iOS, main frame on
  // Android. See playback.ts.
  // iOS: with "Keep playing in the background" on, a video WebKit pauses when the app leaves plays on as sound.
  const playScript = playbackScript(
    tab.playback.nonce,
    tab.incognito,
    t('playback.privateTab'),
    Platform.OS === 'ios' && newTabActions.backgroundPlayback,
  );
  // Qutai's page script (browser/agentScript.ts), main frame only: installed before the page's own scripts (iOS; on
  // Android as early as the WebView runs this), under the tab's secret name; commands then send only the call.
  // Off ("Let sites play videos with sound automatically"): sound waits for the user's first touch, every frame at
  // document start; before the playback script, which keeps the real play() for Qutai's own controls.
  const autoplayScript = newTabActions.autoplaySound ? '' : autoplayGuardScript(tab.playback.nonce);
  const agentScript = tab.agentInstallScript;
  // navigator.share for pages (Android's WebView has none; iOS keeps WebKit's own): main frame, at document start.
  const shareScript = webShareScript(tab.messageNonce);
  // A page's "copy" on a Mac, where the web view's own copy never reaches the clipboard (DATA-39). Every frame.
  const copyScript = isIosAppOnMac ? pageCopyScript(tab.messageNonce) : '';
  // ⌘-click and middle-click on a link, where a keyboard or mouse is usual: a Mac and an iPad (UI-100).
  const linkScript = offersTabStrip(stripDevice) ? linkOpenScript(tab.messageNonce) : '';
  const earlyScript = [
    privacyScript,
    agentScript,
    shareScript,
    copyScript,
    linkScript,
    videoScript,
    WATCH_AGAIN_SCRIPT,
    geoScript,
    mediaScript,
    autoplayScript,
    playScript,
    mainFrameEarly.trim() ? `if (window.top === window) (function () {\n${mainFrameEarly}\n})();` : '',
    keptReady,
    // Answers touches while the page is still loading (main frame only; installed once).
    Platform.OS === 'android' ? PULL_STATE_SCRIPT : '',
  ].join('\n');
  // Runs after every page load: long-press menu, text selection, desktop viewport (Android) and text size (iOS).
  const pageSetupScript = [
    // Again after load: Android may have run the early script for the previous page (a no-op when installed).
    agentScript,
    // Android may run the early script too soon for the new page; installing again is a no-op otherwise.
    // (Video ads: too late for the first player data, but later navigations, ad boxes and the skip fallback work.)
    Platform.OS === 'android' ? videoScript : '',
    Platform.OS === 'android' ? geoScript : '',
    Platform.OS === 'android' ? mediaScript : '',
    Platform.OS === 'android' ? autoplayScript : '',
    Platform.OS === 'android' ? playScript : '',
    Platform.OS === 'android' ? FILE_CAPTURE_SCRIPT : '',
    Platform.OS === 'android' ? BLOB_KEEP_SCRIPT : '',
    // Again after load (main frame): Android may have run the early script for the previous page.
    `if (window.top === window) (function () {\n${rulesScript}\n})();`,
    `if (window.top === window) (function () {\n${stylesScript}\n})();`,
    keptReady,
    CONTEXT_MENU_SCRIPT,
    SELECTION_SCRIPT,
    tab.desktop && Platform.OS === 'android' ? DESKTOP_VIEWPORT_SCRIPT : '',
    Platform.OS === 'android' ? PULL_STATE_SCRIPT : '',
    Platform.OS === 'android' ? USER_AGENT_SCRIPT : '',
    IOS_TEXT_SIZE_ADJUST && textZoom !== 100 ? textZoomScript(textZoom) : '',
    // Where the page was scrolled, so a woken tab comes back there (incognito tabs never sleep).
    tab.incognito ? '' : SCROLL_MEMORY_SCRIPT,
    newTabActions.forceZoom ? FORCE_ZOOM_SCRIPT : '',
    // A JSON or text file stays readable in dark theme (UI-69).
    PLAIN_TEXT_THEME_SCRIPT,
  ].join('\n');

  const palette = usePalette();
  // Android: Chrome's own user agent instead of the WebView's "embedded browser" one (fewer bot checks).
  const chromeUserAgent = useChromeUserAgent();
  // The user's own (Settings › Privacy and security) replaces it, except on a tab in desktop-site mode (DATA-35).
  const userAgent = tabUserAgent({
    desktop: tab.desktop,
    desktopUserAgent: desktopModeUserAgent(chromeUserAgent),
    custom: newTabActions.userAgent,
    platformDefault: Platform.OS === 'android' ? chromeUserAgent : undefined,
  });
  // Downloads started outside the WebView's listener (long-press menu, the assistant) send the same user agent.
  useEffect(() => {
    tab.setUserAgent(userAgent);
  }, [tab, userAgent]);
  // Android pull to refresh: the patched WebView turns it off for each touch the page says would scroll
  // (pullToRefresh.ts, RNCWebViewPull.java).
  const [refreshing, setRefreshing] = useState(false);
  // Android: the answer to the WebView's "send the form again?" question (formResubmission.ts).
  const [formResubmission, setFormResubmission] = useState(FORM_ANSWER_IDLE);

  // A site's request for a user name and password (httpAuth.ts): asked with Qutai's dialog, one at a time and only
  // while this tab is on screen. The answer goes straight to the WebView; nothing keeps the password.
  const httpAuth = useRef(new HttpAuthQueue());
  const [httpAuthWaiting, setHttpAuthWaiting] = useState(0);
  useEffect(() => {
    const req = httpAuth.current.next(active);
    if (!req) return;
    void askHttpAuth(req, tab.incognito).then(() => {
      httpAuth.current.done(req.id);
      setHttpAuthWaiting((n) => n + 1);
    });
  }, [active, httpAuthWaiting, tab.incognito]);

  // Changed rules (saved, switched, removed, an "off" site) reach the page already open at once.
  const firstRules = useRef(true);
  useEffect(() => {
    if (firstRules.current) {
      firstRules.current = false;
      return;
    }
    tab.webview?.injectJavaScript(`if (window.top === window) (function () {\n${rulesScript}\n})(); true;`);
  }, [tab, rulesScript]);

  // Changed styles (kept, switched, edited, deleted, "Styles off for this page") reach the page already open at once.
  const firstStyles = useRef(true);
  useEffect(() => {
    if (firstStyles.current) {
      firstStyles.current = false;
      return;
    }
    tab.webview?.injectJavaScript(`if (window.top === window) (function () {\n${stylesScript}\n})(); true;`);
  }, [tab, stylesScript]);

  // A new zoom reaches the page already on screen (the script installed at its start then only changes the zoom).
  const firstZoom = useRef(true);
  useEffect(() => {
    if (firstZoom.current) {
      firstZoom.current = false;
      return;
    }
    if (IOS_VIEWPORT_ZOOM) tab.webview?.injectJavaScript(`${viewportZoomScript(pageZoom, zoomName)} true;`);
  }, [tab, pageZoom, zoomName]);

  // iOS: apply a new text size to the page already on screen too.
  useEffect(() => {
    if (IOS_TEXT_SIZE_ADJUST) tab.webview?.injectJavaScript(textZoomScript(textZoom));
  }, [tab, textZoom]);

  // The camera / microphone grant reached the WebView: the page may now call the real getUserMedia.
  const mediaGrant = tab.media.grant;
  useEffect(() => {
    tab.media.applied(mediaGrant);
  }, [tab, mediaGrant]);

  // Capture is paused while another tab is shown (and while the app is in the background).
  useEffect(() => {
    tab.media.setShown(active);
  }, [tab, active]);

  return (
    <View
      ref={(ref) => tab.setContainer(ref)}
      collapsable={false}
      style={[StyleSheet.absoluteFill, active ? styles.visible : styles.hidden]}
      // A full-page capture scrolls the page itself; touches would get in its way.
      pointerEvents={active && !tab.capturing ? 'auto' : 'none'}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!active}
      // Touches inside the page land here too; they let the page ask to open another app.
      onTouchStart={() => noteUserGesture(tab)}
    >
      {tab.isNewTab ? (
        <NewTabPage
          incognito={tab.incognito}
          darkMode={newTabActions.darkMode}
          active={active}
          onNavigate={(url) => tab.loadUrl(url)}
          onAskForApp={newTabActions.onAskForApp}
          onOpenLibrary={newTabActions.onOpenLibrary}
        />
      ) : (
        <PullToRefresh
          enabled={!tab.capturing}
          refreshing={refreshing}
          tint={palette.tint}
          background={palette.surface}
          onRefresh={() => {
            setRefreshing(true);
            tab.reload();
            // In case the page never reports finishing.
            setTimeout(() => setRefreshing(false), 10000);
          }}
        >
          {/* Android: an ended page process leaves its WebView unusable; a new key gives the tab a new one. */}
          {Platform.OS === 'android' && tab.crashed ? null : (
          <WebView
            key={tab.webviewKey}
            ref={(ref) => tab.setWebView(ref)}
            // A Mac has a real keyboard: no iPad-style bar (form arrows, shortcut buttons) under a focused page field
            // (UI-77). iPad and iPhone keep it.
            hideKeyboardAccessoryView={isIosAppOnMac}
            source={tab.source}
            style={styles.flex}
            onMessage={(e) => {
              // A page's navigator.share (webShare.ts): only on the tab on screen, right after the user touched it.
              const share = parseShareMessage(e.nativeEvent.data, tab.messageNonce);
              if (share) {
                const done = (ok: boolean) => tab.webview?.injectJavaScript(shareDoneScript(tab.messageNonce, share.id, ok));
                if (!active || !touchedRecently(tab)) return done(false);
                shareFromPage(share).then(done, () => done(false));
                return;
              }
              // A link clicked with ⌘ or the middle button (linkOpen.ts): only from the tab on screen.
              const link = parseLinkOpenMessage(e.nativeEvent.data, tab.messageNonce);
              if (link) {
                if (active) newTabActions.onOpenLink(tab, link.url, link.front);
                return;
              }
              // What a page copied on a Mac (pageCopy.ts): only from the tab on screen.
              const copied = parseCopyMessage(e.nativeEvent.data, tab.messageNonce);
              if (copied !== null) {
                if (active) Clipboard.setStringAsync(copied).catch(() => {});
                return;
              }
              if (tab.handleMessage(e.nativeEvent.data)) return;
              if (keptScripts.handleMessage(tab, e.nativeEvent.data)) return;
              if (tab.geolocation.handleMessage(e.nativeEvent.data)) return;
              if (tab.media.handleMessage(e.nativeEvent.data)) return;
              if (tab.playback.handleMessage(e.nativeEvent.data)) return;
              if (handleFileCaptureMessage(tab, e.nativeEvent.data)) return;
              if (handleUserAgentMessage(e.nativeEvent.data)) return;
              const scrolled = parseScrollMessage(e.nativeEvent.data);
              if (scrolled !== null) return tab.noteScroll(scrolled);
              const selection = parseSelection(e.nativeEvent.data);
              if (selection !== null) return newTabActions.onSelection(tab, selection);
              const target = parseContextTarget(e.nativeEvent.data);
              // Never during a pull to refresh: the long press under the finger was the start of the pull (TABS-32).
              if (target && active && !refreshing) newTabActions.onContextMenu(tab, target);
            }}
            onLoadStart={(e) => {
              tab.handleLoadStart(e.nativeEvent.url, e.nativeEvent.loading);
              // A style tried but not kept belongs to the page it was approved on.
              pageStyleState.pageLoaded(tab.id);
            }}
            // The WebView's own progress reaching 100 % also ends a load: a page's soft navigation (react.dev's
            // client-side routing) goes 10 % → 100 % on Android with no load end after its start.
            onLoadProgress={(e) => tab.handleLoadProgress(e.nativeEvent.progress)}
            onLoadEnd={(e) => {
              tab.handleWebViewLoadEnd(e.nativeEvent.url);
              // A page has loaded: a tab opened from another app no longer counts its redirects as the user's tap.
              if (/^https?:/i.test(e.nativeEvent.url)) endLaunchChain(tab);
              // A woken tab back on its page: where it was scrolled.
              const y = tab.takeScrollRestore(e.nativeEvent.url);
              if (y !== null) tab.webview?.injectJavaScript(restoreScrollScript(y));
              // An https page that is still on screen without an error a moment later had a valid certificate
              // (Android reports a load end before the error of a failed load).
              const loaded = e.nativeEvent.url;
              if (/^https:/i.test(loaded)) {
                setTimeout(() => {
                  if (!tab.loadError && !tab.loading && tab.url === loaded) noteValidCertificate(loaded, tab.incognito);
                }, 1500);
              }
              setRefreshing(false);
              // Is this page an article? (reader mode indicator)
              tab.probeReaderSoon();
            }}
            pullToRefreshEnabled={!tab.capturing}
            // Scrollbars would be drawn on every piece of a full-page capture.
            showsVerticalScrollIndicator={!tab.capturing}
            showsHorizontalScrollIndicator={!tab.capturing}
            onNavigationStateChange={(nav) => {
              tab.handleNavigationStateChange(nav);
              if (!nav.loading) browser.notifyVisit(tab);
            }}
            // Links opened from an incognito tab stay incognito.
            onOpenWindow={(e) => {
              // A real pop-up (popups.ts): the new tab's WebView takes the page's waiting window, which keeps
              // window.opener (sign-in and payment windows post their result back and close themselves).
              const plan = planPopupOpen(e.nativeEvent.targetUrl, e.nativeEvent.popupId, (url) => scriptBlocking() && isAdUrl(url));
              if (plan.kind === 'refuse') {
                if (plan.release) releasePopup(plan.release);
                return;
              }
              // A window the page opens joins the page's tab group (pages that open several windows
              // stay together, and the assistant can manage and close them as one). It comes to the front only when
              // the user just touched this page and is still on it: a window that arrives late (a slow site) or that
              // the page opens on its own goes behind, so it never takes the screen from the tab the user is on
              // (20 Nov 2026 report: a slow load seemed to land in the tab opened meanwhile).
              const front = windowOpensInFront(active && browser.activeId === tab.id, touchedRecently(tab));
              const opened = browser.openTab(plan.url, {
                incognito: tab.incognito,
                openerId: tab.id,
                group: true,
                activate: front,
                popupId: plan.popupId,
              });
              if (!front) newTabActions.onOpenedInBackground(opened);
            }}
            // A site asks for a user name and password: Qutai's dialog (not the assistant's to answer).
            httpAuthPrompt
            onHttpAuthRequest={(e) => {
              const req = parseHttpAuthRequest(e.nativeEvent);
              if (!req) {
                if (typeof e.nativeEvent.id === 'string') cancelHttpAuth(e.nativeEvent.id);
                return;
              }
              httpAuth.current.add(req);
              setHttpAuthWaiting((n) => n + 1);
            }}
            // The page's pop-up this tab was opened for: its WebView takes it over instead of loading the source.
            popupId={tab.popupId}
            // The page closed its own window (a sign-in or payment window that is done): back to the opener.
            onCloseWindow={() => {
              if (closesOnWindowClose(tab)) browser.closeTab(tab.id);
            }}
            // Every URL reaches onShouldStartLoadWithRequest; the default allowlist would hand other
            // schemes to canOpenURL, which silently drops links to apps the OS doesn't let us see.
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={(request) => {
              // Ad and tracker pages, frames and redirects never load. A pop-up whose first page is one closes (Android
              // only learns a window.open's address here).
              if (scriptBlocking() && isAdUrl(request.url)) {
                if (closesRefusedPopup(tab, request.isTopFrame !== false)) setTimeout(() => browser.closeTab(tab.id), 0);
                return false;
              }
              // The sign-in email's link (its website page, or the app link that page opens): handled by the account,
              // never loaded, so its token stays out of the tab and the history. Pro builds only (null otherwise).
              if (request.isTopFrame !== false && takeSignInLink(request.url)) return false;
              if (request.isTopFrame !== false) {
                const secure = upgradeToHttps(request.url, newTabActions.httpsOnly);
                if (secure !== request.url) {
                  tab.markHttpsUpgrade(request.url);
                  tab.loadUrl(secure);
                  return false;
                }
              }
              if (request.isTopFrame !== false && request.navigationType === 'formresubmit' && Date.now() > tab.allowResubmitUntil) {
                // iOS: going back to, or reloading, the result of a sent form would send it again (an order, a
                // payment). Asked first; Android's WebView never sends it again and doesn't say so (no JavaScript hook).
                dialog.alert(t('nav.resubmitTitle'), t('nav.resubmitBody'), [
                  { text: t('common.cancel'), style: 'cancel' },
                  {
                    text: t('nav.resubmitSend'),
                    onPress: () => {
                      tab.allowResubmitUntil = Date.now() + 5000;
                      if (tab.lastAppAction === 'back') tab.historyBack();
                      else if (tab.lastAppAction === 'forward') tab.historyForward();
                      else tab.reload();
                    },
                  },
                ]);
                tab.nav.end('stopped');
                return false;
              }
              if (linkTarget(request.url) === 'web' && request.isTopFrame !== false) {
                // The pending navigation starts now (the progress line moves before the site answers). A user's tap:
                // iOS says so; Android doesn't, so a touch on this page a moment ago counts.
                const type = request.navigationType;
                const tapped = isUserTap(Platform.OS, type, touchedRecently(tab));
                tab.noteNavigationRequest(request.url, tapped, type === 'backforward' || type === 'reload' ? 'app' : 'page');
              }
              if (linkTarget(request.url) !== 'external') return true;
              // Only the page itself may hand off to another app, frames (often ads) can't, and only
              // when the user just touched it or the tab was just opened from another app (its first
              // load's redirects, DL-18): no prompts from redirects on load otherwise.
              const clicked = request.navigationType === 'click';
              if (request.isTopFrame !== false && mayOfferExternal(tab, request.url, clicked)) {
                openExternal(request.url, tab, newTabActions.onNotice);
              }
              return false;
            }}
            onError={(e) => {
              // A link for another app that the WebView tried to load itself (any scheme, DL-18): no error page; the
              // tab goes back to where it was (or to the new tab page, when it was opened just for that link).
              if (isAppLinkError(e.nativeEvent.url)) {
                e.preventDefault();
                tab.nav.end('stopped');
                if (tab.canGoBack) tab.historyBack();
                else tab.showNewTab();
                return;
              }
              tab.handleError(e.nativeEvent);
              const insecure = tab.takeHttpsUpgrade();
              if (!insecure) return;
              dialog.alert(t('https.failedTitle'), t('https.failedBody', { url: insecure }), [
                { text: t('common.cancel'), style: 'cancel' },
                {
                  text: t('https.continue'),
                  style: 'destructive',
                  onPress: () => {
                    allowInsecure(insecure);
                    tab.loadUrl(insecure);
                  },
                },
              ]);
            }}
            renderError={(_domain, code, description) => {
              const error = toLoadError(code, description);
              const url = tab.url;
              const local = isLocalUrl(url);
              const fingerprint = error.fingerprint;
              return (
                <ErrorPage
                  error={error}
                  url={url}
                  local={local}
                  incognito={tab.incognito}
                  onRetry={() => tab.reload()}
                  onBack={() => (tab.canGoBack ? tab.historyBack() : tab.showNewTab())}
                  // Android only (the patch reports the certificate); never for a host whose certificate was
                  // valid earlier this session.
                  onContinue={
                    Platform.OS === 'android' && error.kind === 'cert' && fingerprint && mayBypassCertificate(url, fingerprint)
                      ? () => tab.continuePastCertificate(url, fingerprint)
                      : undefined
                  }
                  // A local server that doesn't speak https (most development servers): offer http, not secure.
                  onOpenHttp={
                    error.kind === 'ssl' && local && /^https:/i.test(url)
                      ? () => {
                          const insecure = url.replace(/^https:/i, 'http:');
                          allowInsecure(insecure);
                          tab.loadUrl(insecure);
                        }
                      : undefined
                  }
                />
              );
            }}
            userAgent={userAgent}
            // iOS: Safari's own ending for this device and system ("Version/26.0 … Safari/…"), which WKWebView leaves out;
            // without it Gmail called Qutai an unsupported browser (DATA-33). Never a Qutai string (DATA-23).
            applicationNameForUserAgent={SAFARI_APPLICATION_NAME}
            // Safari's Web Inspector / Chrome's DevTools on a connected computer, when allowed; never an incognito tab on
            // iOS (WPERM-20).
            webviewDebuggingEnabled={tabInspectable(newTabActions.devTools, tab.incognito, Platform.OS === 'ios' ? 'ios' : 'android')}
            contentMode={tab.desktop ? 'desktop' : 'recommended'}
            thirdPartyCookiesEnabled={!newTabActions.blockThirdPartyCookies}
            // Videos can go full screen (Android) and play in the page (iOS; also a page's camera preview).
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            // iOS: the system player's picture-in-picture, never for incognito tabs (read when the WebView is created).
            allowsPictureInPictureMediaPlayback={!tab.incognito}
            // Android (patched react-native-webview): the playback script's reports also reach the background playback
            // service natively, which keeps working while React Native is paused. "private": no title or site shown.
            mediaPlayback={Platform.OS === 'android' ? `${tab.playback.nonce}${tab.incognito ? ' private' : ''}` : undefined}
            // Pages may start media without a tap; whether it may have sound is the autoplay setting's, enforced by
            // the autoplay guard (autoplay.ts), which never holds back a camera preview. iOS reads this only when the
            // WebView is created.
            mediaPlaybackRequiresUserAction={false}
            injectedJavaScript={pageSetupScript}
            injectedJavaScriptBeforeContentLoaded={earlyScript}
            // iOS: the geolocation script must reach frames too, so they can't use WebKit's own location prompt.
            injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
            // Android (patched react-native-webview): Qutai's page script at document start, before the page's own
            // scripts (WebViewCompat.addDocumentStartJavaScript); the early and after-load scripts stay as fallbacks
            // for WebViews without that feature. iOS already runs the early script at document start.
            // "Block video ads" goes there too (every frame: the WebView adds it to frames, and it runs only on its hosts).
            documentStartScript={Platform.OS === 'android' ? [privacyScript, agentScript, shareScript, autoplayScript, videoScript].filter(Boolean).join('\n') : undefined}
            // Android: native geolocation would grant every site once Qutai has the permission; the script handles it.
            geolocationEnabled={false}
            // Camera and microphone (patched react-native-webview): refused unless this names the requesting
            // origin and kind, which it does only while a request the user allowed is answered. See mediaCapture.ts.
            mediaCaptureGrant={mediaGrant}
            // Android (patched react-native-webview): "host:port sha256" certificates the user chose to continue past
            // on the error page this session; the WebView proceeds past a certificate error only for these.
            certificateExceptions={Platform.OS === 'android' ? certificateExceptionsFor(tab) : undefined}
            // iOS until the grant is first set (and if the patch were missing): WebKit refuses without a prompt.
            mediaCapturePermissionGrantType="deny"
            textZoom={newTabActions.textZoom}
            // The app shows its own long-press menu for links and images.
            allowsLinkPreview={false}
            // Both platforms (patched react-native-webview on Android): Qutai downloads the file itself.
            onFileDownload={(e) => {
              // iOS: the navigation that turned into this file reported a start and will never finish.
              tab.handleDownloadStart();
              newTabActions.onDownload(tab, pageDownloadFrom(e.nativeEvent));
            }}
            // The page's web process crashed or was killed (Android) / terminated (iOS): no load end will come.
            // Android (patched react-native-webview): the WebView asks before sending a form again; the same question
            // as iOS. Not answered within 30 s (the dialog left open), the form is not sent again.
            formResubmissionAnswer={Platform.OS === 'android' ? formResubmission : undefined}
            onFormResubmission={(e) => {
              const id = e.nativeEvent.id;
              const answer = (resend: boolean) => {
                if (!resend) tab.nav.end('stopped');
                setFormResubmission(formAnswer(id, resend));
              };
              dialog.alert(t('nav.resubmitTitle'), t('nav.resubmitBody'), [
                { text: t('common.cancel'), style: 'cancel', onPress: () => answer(false) },
                { text: t('nav.resubmitSend'), onPress: () => answer(true) },
              ]);
            }}
            onRenderProcessGone={() => tab.handleProcessGone(active)}
            onContentProcessDidTerminate={() => tab.handleProcessGone(active)}
            allowsBackForwardNavigationGestures
            javaScriptEnabled
            domStorageEnabled
            incognito={iosIncognito}
            // Android (patched react-native-webview): the incognito session's own cookies and site data. Read only
            // when the WebView is created, before it loads anything; a tab's profile never changes. iOS (patched): a
            // key naming this WebView's own data store, for the cookie list (device/cookieStore.ts).
            webviewProfile={Platform.OS === 'ios' ? iosStoreKey(tab) : tab.profile}
            // Network ad and tracker blocking (patched react-native-webview). Android: every request but the page's
            // own document is checked natively against the filter lists' domains; iOS: the compiled WebKit rule lists
            // are attached. Not on sites where the user turned it off. Incognito tabs block the same way.
            contentBlocking={blockAds}
            contentBlockingOffSites={offSitesProp}
            // Sites where the user turned the page's own JavaScript off (patched react-native-webview, WPERM-22).
            // Android: the WebView's JavaScript setting is switched as each page starts, so Qutai's own page scripts
            // stop there too. iOS: WebKit's allowsContentJavaScript per navigation; Qutai's scripts are still added,
            // but their event listeners don't fire there (seen in the simulator: no long-press menu).
            javaScriptOffSites={javaScriptOffProp}
            contentRuleLists={ruleListsProp}
            onContentBlocked={(e) => tab.handleContentBlocked(e.nativeEvent.blocked)}
            cacheEnabled={!androidIncognito}
            saveFormDataDisabled={androidIncognito}
          />
          )}
        </PullToRefresh>
      )}
      {tab.crashed && !tab.isNewTab && (
        <CrashPage
          url={tab.crashed.url}
          incognito={tab.incognito}
          onReload={() => tab.recoverFromCrash()}
          onClose={() => browser.closeTab(tab.id)}
        />
      )}
      {/* Until the site answers, the new tab page (its first address was just opened) or a woken tab's last picture
          stays on screen instead of a blank white page. */}
      {!tab.isNewTab && tab.cover === 'newTab' && (
        <View style={StyleSheet.absoluteFill}>
          <NewTabPage
            incognito={tab.incognito}
            darkMode={newTabActions.darkMode}
            active={active}
            onNavigate={(url) => tab.loadUrl(url)}
            onAskForApp={newTabActions.onAskForApp}
            onOpenLibrary={newTabActions.onOpenLibrary}
          />
        </View>
      )}
      {!tab.isNewTab && tab.cover === 'thumbnail' && tab.thumbnail && (
        <Image
          source={{ uri: tab.thumbnail }}
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          accessible={false}
        />
      )}
      {tab.reader && !tab.isNewTab && (
        <ReaderView
          key={tab.reader.pageKey}
          tab={tab}
          prefs={{ ...newTabActions.reader, textZoom }}
          dark={newTabActions.darkMode || tab.incognito}
          onOpenSettings={newTabActions.onOpenReaderSettings}
          onSelection={newTabActions.onSelection}
          onNotice={newTabActions.onNotice}
        />
      )}
    </View>
  );
}

/**
 * Android only: a non-scrolling ScrollView around the page, whose RefreshControl catches the pull.
 * iOS uses the WebView's own pullToRefreshEnabled and gets the page as is.
 */
function PullToRefresh({
  enabled,
  refreshing,
  tint,
  background,
  onRefresh,
  children,
}: {
  enabled: boolean;
  refreshing: boolean;
  tint: string;
  background: string;
  onRefresh: () => void;
  children: ReactNode;
}) {
  if (Platform.OS !== 'android') return children;
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.flex}
      scrollEnabled={false}
      refreshControl={
        <RefreshControl
          enabled={enabled}
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[tint]}
          progressBackgroundColor={background}
        />
      }
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  visible: { opacity: 1, zIndex: 1 },
  hidden: { opacity: 0, zIndex: 0 },
});
