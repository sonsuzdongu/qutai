import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
import {
  cleanUserAgent,
  customUserAgentToSave,
  MAX_USER_AGENT_CHARS,
  userAgentProblem,
} from '../browser/customUserAgent';
import { SAFARI_APPLICATION_NAME } from '../browser/desktopMode';
import { useChromeUserAgent } from '../browser/userAgent';
import { t } from '../i18n';
import { Button } from '../ui/Button';
import { GroupItem, SettingsSection } from '../ui/SettingsRows';
import { common, makeStyles, radii, usePalette } from '../ui/theme';

const PROBE_HTML = '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>';
const PROBE_SCRIPT = 'window.ReactNativeWebView.postMessage(String(navigator.userAgent)); true;';

/**
 * Reads the default User-Agent of a browser tab from a web view set up as a tab's is by default (the same
 * user agent and Safari ending as BrowserView gives one), showing an empty page of Qutai's own: no site is
 * loaded and no web page is asked, so no page can put words of its own into what the user then saves (DATA-34's
 * concern). Invisible, and removed once it has answered.
 */
function DefaultUserAgentProbe({ userAgent, onRead }: { userAgent: string | undefined; onRead: (userAgent: string) => void }) {
  return (
    <View style={styles.probe} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        source={{ html: PROBE_HTML, baseUrl: '' }}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(request) => /^about:/i.test(request.url) || request.url.startsWith('data:') || request.url === ''}
        userAgent={userAgent}
        applicationNameForUserAgent={SAFARI_APPLICATION_NAME}
        javaScriptEnabled
        domStorageEnabled={false}
        cacheEnabled={false}
        incognito={Platform.OS === 'ios'}
        thirdPartyCookiesEnabled={false}
        sharedCookiesEnabled={false}
        geolocationEnabled={false}
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        injectedJavaScript={PROBE_SCRIPT}
        onMessage={(e) => {
          const read = cleanUserAgent(e.nativeEvent.data);
          if (read && !userAgentProblem(read)) onRead(read);
        }}
      />
    </View>
  );
}

/**
 * Settings › Privacy and security › User agent (DATA-35): shows the User-Agent browser tabs send (the default until
 * changed), lets the user edit it, and returns to the default with one button. Saved only with "Save", so a half-typed
 * string is never sent; empty or the default itself saves as "the default".
 */
export function UserAgentSetting({ value, onSave }: { value: string; onSave: (userAgent: string) => void }) {
  const styles = useStyles();
  const palette = usePalette();
  // Android: what tabs are given by default (Chrome's form, DATA-34). iOS, or Android before that is known: read from
  // a web view (the probe).
  const chrome = useChromeUserAgent();
  const known = Platform.OS === 'android' ? chrome : undefined;
  const [read, setRead] = useState<string | undefined>(undefined);
  const fallback = known ?? read;
  /** null: untouched, the field follows what is in use. */
  const [typed, setTyped] = useState<string | null>(null);

  const shown = typed ?? (value || fallback || '');
  const problem = userAgentProblem(shown);
  const next = customUserAgentToSave(shown, fallback);
  const changed = typed !== null && !problem && next !== value;
  const save = () => {
    if (!changed) return;
    onSave(next);
    setTyped(null);
  };
  const reset = () => {
    if (value) onSave('');
    setTyped(null);
  };

  return (
    <SettingsSection title={t('settings.userAgent')}>
      <GroupItem>
        <Text style={styles.hint}>{t('settings.userAgentHint')}</Text>
        <TextInput
          style={[styles.input, !!problem && styles.inputError]}
          value={shown}
          onChangeText={setTyped}
          placeholder={fallback ? undefined : t('settings.userAgentReading')}
          placeholderTextColor={palette.textSecondary}
          accessibilityLabel={t('settings.userAgent')}
          multiline
          textAlignVertical="top"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          keyboardType={Platform.OS === 'ios' ? 'ascii-capable' : 'default'}
          // Room to see that it is too long; the message says how long it may be.
          maxLength={MAX_USER_AGENT_CHARS + 100}
        />
        {problem ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {problem === 'long' ? t('settings.userAgentProblemLong', { max: MAX_USER_AGENT_CHARS }) : t('settings.userAgentProblemChars')}
          </Text>
        ) : (
          <Text style={styles.state}>{t(value ? 'settings.userAgentIsCustom' : 'settings.userAgentIsDefault')}</Text>
        )}
        <View style={styles.buttons}>
          <Button label={t('settings.userAgentReset')} variant="secondary" onPress={reset} disabled={!value && typed === null} style={styles.button} />
          <Button label={t('common.save')} onPress={save} disabled={!changed} style={styles.button} />
        </View>
        <Text style={styles.hint}>{t('settings.userAgentApplies')}</Text>
      </GroupItem>
      {fallback === undefined && <DefaultUserAgentProbe userAgent={known} onRead={setRead} />}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  probe: { position: 'absolute', left: -20000, top: 0, width: 320, height: 480, opacity: 0 },
});

const useStyles = makeStyles((c) => ({
  hint: common(c).hint,
  input: {
    color: c.text,
    minHeight: 96,
    maxHeight: 180,
    borderRadius: radii.control,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: c.sunken,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    fontSize: 14,
    marginTop: 8,
  },
  inputError: { borderColor: c.danger },
  state: { ...common(c).hint, color: c.text, marginTop: 6 },
  error: { ...common(c).hint, color: c.danger, marginTop: 6 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 10 },
  button: { flexGrow: 1 },
}));
