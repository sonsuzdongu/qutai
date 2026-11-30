import { ComponentRef, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { noteSetupFinished } from '../analytics';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cleanCustomInstructions } from '../agent/systemPrompt';
import { accountSession } from '../account';
import { isConfigured, requestTarget } from '../ai/providers';
import { creditsEnabled } from '../config/features';
import { creditsConsented } from '../credits';
import { providerToSave } from '../credits/gate';
import { SETUP_START, setupReducer, type SetupEvent } from '../credits/setupFlow';
import { SEARCH_ENGINE_ORDER, SEARCH_ENGINES } from '../browser/search';
import { backgroundTasksSupported } from '../device/backgroundTask';
import { ensureNotificationPermission } from '../device/notifications';
import { openSettingsOrExplain } from '../device/settings';
import { getLanguage, LANGUAGE_INFO, LANGUAGES, t, type Language } from '../i18n';
import { chooseSetupLanguage, setupLanguageAvailable, setupLanguageStart } from '../i18n/appLanguage';
import { noteAcceptedLegalVersion } from '../legal/accepted';
import { LEGAL_VERSION, LegalKind } from '../legal/documents';
import type { Settings } from '../storage/settings';
import { Aurora } from '../ui/Aurora';
import { GradientButton, GradientText } from '../ui/BrandGradient';
import { Icon, IconName } from '../ui/Icon';
import { QutaiMark } from '../ui/QutaiMark';
import { makeStyles, usePalette, radii, common } from '../ui/theme';
import { Radio } from '../ui/Radio';
import { ThemedSwitch } from '../ui/ThemedSwitch';
import { AiProviderFields, cleanAiChoice } from './AiProviderFields';
import { askCreditsDisclosure } from './CreditsDisclosure';
import { ensureAiConsent } from './AiConsent';
import { QutaiSetup } from './QutaiSetup';
import { KeyboardAwareScrollView } from './KeyboardAware';
import { DialogHost } from './Dialog';
import { markAssistantIntroSeen } from './AssistantIntro';
import { BackupScreen } from './BackupScreen';
import { useServerRestoreOffer } from './ServerRestoreOffer';
import { PermissionsStep } from './PermissionsStep';
import { ProfileStep } from './ProfileStep';
import { LegalScreen } from './LegalScreen';

type Step = 'language' | 'welcome' | 'legal' | 'ai' | 'permissions' | 'profile' | 'background' | 'protection';
const ALL_STEPS: Step[] = [
  'language',
  'welcome',
  'legal',
  'ai',
  'permissions',
  'profile',
  'background',
  'protection',
];

/**
 * How far the system's larger text sizes grow the welcome and legal screens' text (as the screen headers do). Past it
 * the text stays readable and the screens scroll; the button and the acceptance checkbox stay pinned at the bottom.
 */
const FIT_FONT_SCALE = 1.4;

type Props = {
  settings: Settings;
  /** Only the privacy policy and terms changed: ask for those, skip the rest. */
  legalOnly?: boolean;
  onDone: (settings: Settings) => void;
};

/**
 * First-run setup: the app's language (the same setting as Settings › Language; src/i18n/appLanguage.ts), what Qutai is, privacy policy and terms (must be accepted), the AI provider and
 * key (can be skipped; in pro mode Qutai Credits leads, with sign-in, the balance and buying credits, and the own key
 * is a separate path: QutaiSetup), the phone permissions the assistant can use (each optional, asked only when its switch is
 * turned on; PermissionsStep), "Let me get to know you" (optional, only with memory on; ProfileStep: "Tell me about
 * yourself" by voice or typing, or the typed questions),
 * whether tasks keep working in the background (Android, with a build that has it; turning it on asks for
 * notifications), and protection against ads and trackers. Making Qutai the default browser is not a setup step
 * (`INTRO-30`); it stays in Settings.
 */
export function Onboarding({ settings, legalOnly = false, onDone }: Props) {
  const styles = useStyles();
  const palette = usePalette();
  // Memory is on unless turned off; the questions only fill memory, so without it they are left out.
  const steps = legalOnly
    ? (['legal'] as Step[])
    : ALL_STEPS.filter(
        (s) =>
          (s !== 'profile' || settings.memoryEnabled) &&
          (s !== 'background' || backgroundTasksSupported()) &&
          (s !== 'language' || setupLanguageAvailable()),
      );
  const profileBack = useRef<(() => boolean) | null>(null);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Step changes blur the whole screen out and back into focus. On Android the blur needs a
  // BlurTargetView holding what it blurs.
  const targetRef = useRef<ComponentRef<typeof View>>(null);
  const [switching, setSwitching] = useState(false);
  const reduceMotion = useReducedMotion();
  const blur = useSharedValue(0);
  const blurProps = useAnimatedProps(() => ({ intensity: blur.value }));
  // The layer fades in with the blur rather than appearing at once (that jump read as a flicker).
  const blurStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, blur.value / 12),
  }));
  const show = (to: number) => {
    setIndex(to);
    // Each step starts at its top.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  /** Blurs out, makes the change at the blurriest moment, and comes back into focus (also the questions' pages). */
  const transition = (change: () => void) => {
    if (switching) return;
    // The keyboard closes first, so it does not slide away under the blur while the page changes.
    Keyboard.dismiss();
    if (reduceMotion) return change();
    setSwitching(true);
    blur.set(withTiming(BLUR_MAX, { duration: BLUR_OUT_MS }));
    setTimeout(() => {
      change();
      blur.set(withTiming(0, { duration: BLUR_IN_MS }));
      setTimeout(() => setSwitching(false), BLUR_IN_MS);
    }, BLUR_OUT_MS);
  };
  const go = (to: number) => transition(() => show(to));
  const [draft, setDraft] = useState(settings);
  // The language step opens on the language Qutai is already in; a pick switches everything at once.
  const [languageStart] = useState(setupLanguageStart);
  const language = getLanguage();
  const pickLanguage = (to: Language) => {
    if (to !== language) chooseSetupLanguage(to, languageStart);
  };
  const [accepted, setAccepted] = useState(false);
  const [reading, setReading] = useState<LegalKind | null>(null);
  const step = steps[index];
  const last = index === steps.length - 1;
  // Small phones (about 360 x 640) and landscape get tighter type and spacing on the text-heavy first screens.
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const compact = landscape || height < 760;
  // When a step is taller than the screen, the scroll bar shows briefly so there is visibly more below.
  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.flashScrollIndicators(), 450);
    return () => clearTimeout(timer);
  }, [index, width, height]);
  const hasKey = isConfigured(cleanAiChoice(draft), draft.provider);
  // Pro mode: the AI step's own screens (src/credits/setupFlow.ts). Without pro mode it is never used.
  const [setup, dispatchSetupRaw] = useReducer(setupReducer, SETUP_START);
  const dispatchSetup = useCallback(
    (event: SetupEvent) => transition(() => {
      dispatchSetupRaw(event);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [switching, reduceMotion],
  );
  const proAi = creditsEnabled && step === 'ai';
  const signedIn = () => accountSession()?.getState().status === 'signedIn';

  /** "Continue with Qutai": the disclosure (unless accepted before), then sign-in (unless signed in). */
  const startQutai = async () => {
    const consented = creditsConsented();
    // Accepted before: straight to the next screen. Otherwise the choice stays on screen under the disclosure.
    if (consented) return dispatchSetup({ type: 'chooseQutai', consented, signedIn: signedIn() });
    dispatchSetupRaw({ type: 'chooseQutai', consented, signedIn: signedIn() });
    const accepted = await askCreditsDisclosure();
    dispatchSetup({ type: 'disclosureAnswered', accepted, signedIn: signedIn() });
  };

  const leaveAiStep = async () => {
    const ai = cleanAiChoice(draft);
    if (!(await ensureAiConsent({ provider: ai.provider, endpoint: ai.customBaseUrl || undefined }))) return;
    advance();
  };

  /** Set once setup is handed back: a second tap on the last step's button must not finish it twice. */
  const finished = useRef(false);
  // Returns startQutai's promise, so the button stays busy while the credits disclosure is open (UI-28).
  const next = () => {
    // Accepted, by going on from the legal step with the box ticked: noted now, not only when setup's settings are
    // saved at its end, because signing in to a Qutai account comes before that and sends the accepted version (ACC-59).
    if (step === 'legal' && accepted) noteAcceptedLegalVersion(LEGAL_VERSION);
    if (proAi && (setup.screen === 'choose' || setup.screen === 'disclosure')) return startQutai();
    if (proAi && setup.screen === 'account') {
      // Qutai Credits is picked only here, signed in.
      setDraft((d) => ({ ...d, provider: 'qutai' }));
      return go(index + 1);
    }
    // "Connect your AI" with an own key: the consent screen for that provider or host before going on (AI-32);
    // Cancel stays on this step. Returned, so the button stays busy while it is open.
    if (step === 'ai' && hasKey && draft.provider !== 'qutai') return leaveAiStep();
    advance();
  };
  const advance = () => {
    if (!last) return go(index + 1);
    if (finished.current) return;
    finished.current = true;
    // Product analytics (pro builds): sent only if the user later allows it (src/analytics, SRV-31).
    noteSetupFinished();
    onDone(finalSettings());
  };
  /** The settings setup hands back (also saved with a restore from setup); `provider` overrides the draft's. */
  const finalSettings = (override?: Pick<Settings, 'provider'>): Settings => {
    const ai = cleanAiChoice(override ? { ...draft, ...override } : draft);
    return {
      ...ai,
      // No answer-style line is added: short answers are the assistant's own rule (INTRO-34).
      // Never Qutai Credits without an account (signed out again before the end of setup).
      provider: providerToSave(ai.provider, signedIn(), settings.provider),
      onboarded: true,
      legalAcceptedVersion: LEGAL_VERSION,
    };
  };
  // Signed in to a Qutai account on the AI step: the account's server backup is offered here, before the questions
  // (BACK-21). Restoring ends setup: the restore saves setup's settings with the restored ones and the app starts
  // again in the browser; the intro and the remaining steps are skipped. "Not now" goes on with setup and the offer
  // does not come again after it; leaving the account screen before the dialog shows leaves the offer for the browser.
  const [restoreJob, closeRestore] = useServerRestoreOffer(proAi && setup.screen === 'account' && !legalOnly);
  const restoreFromSetup = {
    prepare: () => finalSettings({ provider: 'qutai' }),
    afterRestore: markAssistantIntroSeen,
  };
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setDraft((d) => ({ ...d, [key]: value }));
  /** The notification permission, asked when background tasks are turned on (their progress shows there). */
  const [notifications, setNotifications] = useState<'granted' | 'denied' | 'blocked' | null>(null);
  const setBackgroundTasks = async (on: boolean) => {
    set('backgroundTasks', on);
    if (!on) return;
    setNotifications(await ensureNotificationPermission().catch(() => 'denied' as const));
  };

  const primary =
    step === 'welcome'
      ? t('onboarding.start')
      : step === 'legal'
        ? t('onboarding.accept')
        : proAi && (setup.screen === 'choose' || setup.screen === 'disclosure')
          ? t('setup.continueQutai')
          : proAi && setup.screen === 'account'
            ? t('onboarding.continue')
            : step === 'ai' && !hasKey
          ? t('onboarding.skipForNow')
          : last
            ? t('onboarding.finish')
            : t('onboarding.continue');
  const primaryDisabled = (step === 'legal' && !accepted) || (proAi && setup.screen === 'disclosure');
  // While signing in, the sign-in buttons are the way on (or back to the choice).
  const primaryHidden = proAi && setup.screen === 'signIn';

  // The provider and key fields: the whole AI step without pro mode, the own key's section of the choice with it.
  const aiFields = (
    <AiProviderFields
      hideCredits={creditsEnabled}
      value={draft}
      onChange={(ai) =>
        setDraft((d) => ({
          ...d,
          provider: ai.provider,
          apiKeys: ai.apiKeys,
          models: ai.models,
          customBaseUrl: ai.customBaseUrl,
          customImages: ai.customImages,
          customHeaders: ai.customHeaders,
        }))
      }
    />
  );

  return (
    <View style={styles.root}>
      <BlurTargetView ref={targetRef} style={StyleSheet.absoluteFill}>
        <Aurora base={palette.bg} dark={palette.dark} />
        <SafeAreaView style={styles.flex}>
          <View style={styles.flex}>
            <View style={[styles.top, landscape && styles.topLandscape]}>
              {index > 0 ? (
                <Pressable
                  onPress={() => {
                    // Inside the questions, back goes to the previous question first.
                    if (step === 'profile' && profileBack.current?.()) return;
                    // Inside the AI step's own screens (pro mode), back goes to its choice first.
                    // (The own key is a section of the choice, not a screen of its own: back leaves the step.)
                    if (proAi && setup.screen !== 'choose' && setup.screen !== 'ownKey') return dispatchSetup({ type: 'back' });
                    go(index - 1);
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t('address.back')}
                >
                  <Icon name="back" size={22} color={palette.text} />
                </Pressable>
              ) : (
                <View style={styles.topSpacer} />
              )}
              {steps.length > 1 && (
                <View
                  style={styles.dots}
                  accessible
                  accessibilityLabel={t('onboarding.progress', {
                    step: index + 1,
                    total: steps.length,
                  })}
                >
                  {steps.map((s, i) => (
                    <View key={s} style={[styles.dot, i === index && styles.dotActive]} />
                  ))}
                </View>
              )}
              <View style={styles.topSpacer} />
            </View>

            {step === 'profile' ? (
              // Its own pages and buttons, every page skippable. "Tell me about yourself" sends what was said to the
              // AI chosen in the step before (one request, two with follow-up answers); without one, the questions.
              <ProfileStep
                ai={hasKey ? requestTarget(cleanAiChoice(draft), draft.provider) : null}
                voice={draft}
                onVoice={(change) => setDraft((d) => ({ ...d, ...change }))}
                transition={transition}
                onInstructions={(update) =>
                  setDraft((d) => ({
                    ...d,
                    customInstructions: cleanCustomInstructions(update(d.customInstructions)),
                  }))
                }
                onDone={() => go(index + 1)}
                registerBack={(handler) => {
                  profileBack.current = handler;
                }}
              />
            ) : (
              <KeyboardAwareScrollView
                ref={scrollRef}
                contentContainerStyle={styles.content}
                footer={
                  primaryHidden ? null : (
                    <View style={[styles.bottom, compact && styles.bottomCompact]}>
                      {step === 'legal' && (
                        // Next to the button it enables, so it never has to be found by scrolling.
                        <Pressable
                          onPress={() => {
                            // Unticked again (after coming back to this step): what was accepted before setup stands.
                            if (accepted) noteAcceptedLegalVersion(settings.legalAcceptedVersion);
                            setAccepted(!accepted);
                          }}
                          style={[styles.checkRow, compact && styles.checkRowCompact]}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: accepted }}
                        >
                          <View style={[styles.checkbox, accepted && styles.checkboxOn]}>
                            {accepted && <Icon name="check" size={16} color="#ffffff" />}
                          </View>
                          <Text
                            style={[styles.checkText, compact && styles.checkTextCompact]}
                            maxFontSizeMultiplier={FIT_FONT_SCALE}
                          >
                            {t('onboarding.acceptCheck')}
                          </Text>
                        </Pressable>
                      )}
                      <GradientButton
                        label={primary}
                        onPress={next}
                        disabled={primaryDisabled || switching}
                        style={[styles.primary, compact && styles.primaryCompact]}
                        textStyle={styles.primaryText}
                        maxFontSizeMultiplier={FIT_FONT_SCALE}
                      />
                    </View>
                  )
                }
              >
                <View style={[styles.step, (step === 'welcome' || step === 'legal') && compact && styles.stepCompact]}>
                  {step === 'language' && (
                    <>
                      <Text
                        style={[styles.legalTitle, compact && styles.legalTitleCompact]}
                        accessibilityRole="header"
                        maxFontSizeMultiplier={FIT_FONT_SCALE}
                      >
                        {t('onboarding.languageTitle')}
                      </Text>
                      <Text style={styles.legalLead} maxFontSizeMultiplier={FIT_FONT_SCALE}>
                        {t('onboarding.languageLead')}
                      </Text>
                      <View style={styles.card} accessibilityRole="radiogroup">
                        {LANGUAGES.map((id) => (
                          <Pressable
                            key={id}
                            style={[styles.option, compact && styles.optionCompact]}
                            onPress={() => pickLanguage(id)}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: language === id }}
                            accessibilityLanguage={LANGUAGE_INFO[id].locale}
                          >
                            <Radio selected={language === id} />
                            {/* Each name written in its own language, so it can be found whatever is showing. */}
                            <Text style={styles.optionText} maxFontSizeMultiplier={FIT_FONT_SCALE}>
                              {LANGUAGE_INFO[id].name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )}

                  {step === 'welcome' && (
                    <>
                      <View style={[styles.hero, compact && styles.heroCompact, landscape && styles.heroRow]}>
                        <QutaiMark size={landscape ? 36 : compact ? 48 : 60} alwaysSparkle />
                        <GradientText style={[styles.wordmark, compact && styles.wordmarkCompact]}>Qutai</GradientText>
                      </View>
                      <Text
                        style={[styles.tagline, compact && styles.taglineCompact]}
                        maxFontSizeMultiplier={FIT_FONT_SCALE}
                      >
                        {t('onboarding.tagline')}
                      </Text>
                      <Feature
                        compact={compact}
                        icon="summarize"
                        title={t('onboarding.f1Title')}
                        body={t('onboarding.f1Body')}
                      />
                      <Feature
                        compact={compact}
                        icon="assistant"
                        title={t('onboarding.f2Title')}
                        body={t('onboarding.f2Body')}
                      />
                      <Feature
                        compact={compact}
                        icon="shield"
                        title={t('onboarding.f3Title')}
                        body={t(creditsEnabled ? 'onboarding.f3BodyPro' : 'onboarding.f3Body')}
                      />
                    </>
                  )}

                  {step === 'legal' && (
                    <>
                      <Text
                        style={[styles.legalTitle, compact && styles.legalTitleCompact]}
                        accessibilityRole="header"
                        maxFontSizeMultiplier={FIT_FONT_SCALE}
                      >
                        {t(legalOnly ? 'onboarding.legalUpdatedTitle' : 'onboarding.legalTitle')}
                      </Text>
                      <Text style={styles.legalLead} maxFontSizeMultiplier={FIT_FONT_SCALE}>
                        {t('onboarding.legalLead')}
                      </Text>
                      <View style={styles.card}>
                        {/* Pro mode: the summary of its own documents (src/legal/proDocuments.ts). */}
                        <Bullet compact={compact} text={t(creditsEnabled ? 'onboarding.legal1Pro' : 'onboarding.legal1')} />
                        <Bullet compact={compact} text={t(creditsEnabled ? 'onboarding.legal2Pro' : 'onboarding.legal2')} />
                        <Bullet compact={compact} text={t(creditsEnabled ? 'onboarding.legal3Pro' : 'onboarding.legal3')} />
                        <Bullet compact={compact} text={t('onboarding.legal4')} />
                      </View>
                      <View style={styles.linkRow}>
                        <Pressable
                          onPress={() => setReading('privacy')}
                          style={styles.linkUnderline}
                          accessibilityRole="link"
                          hitSlop={6}
                        >
                          <Text style={styles.legalLink} maxFontSizeMultiplier={FIT_FONT_SCALE}>
                            {t('settings.privacyPolicy')}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setReading('terms')}
                          style={styles.linkUnderline}
                          accessibilityRole="link"
                          hitSlop={6}
                        >
                          <Text style={styles.legalLink} maxFontSizeMultiplier={FIT_FONT_SCALE}>
                            {t('settings.terms')}
                          </Text>
                        </Pressable>
                      </View>
                    </>
                  )}

                  {proAi && (
                    <QutaiSetup
                      state={setup}
                      compact={compact}
                      dispatch={dispatchSetup}
                      toggle={(event) => {
                        // The own key path starts from an own-key provider, never from Qutai Credits.
                        if (event.type === 'ownKey' && draft.provider === 'qutai') {
                          set('provider', providerToSave('qutai', false, settings.provider));
                        }
                        // Opening a section changes the step in place: no blur, and the page stays where it is.
                        dispatchSetupRaw(event);
                      }}
                      onSkip={() => go(index + 1)}
                      ownKeyFields={aiFields}
                    />
                  )}

                  {step === 'ai' && !creditsEnabled && (
                    <>
                      <Text style={styles.title} accessibilityRole="header">
                        {t('onboarding.aiTitle')}
                      </Text>
                      <Text style={styles.lead}>{t('onboarding.aiLead')}</Text>
                      {aiFields}
                    </>
                  )}

                  {step === 'permissions' && (
                    <>
                      <Text style={styles.title} accessibilityRole="header">
                        {t('permissions.title')}
                      </Text>
                      <Text style={styles.lead}>{t('permissions.lead')}</Text>
                      <PermissionsStep />
                      <Text style={styles.hint}>{t('permissions.later')}</Text>
                    </>
                  )}

                  {step === 'background' && (
                    <>
                      <Text style={styles.title} accessibilityRole="header">
                        {t('onboarding.backgroundTitle')}
                      </Text>
                      <Text style={styles.lead}>{t('onboarding.backgroundLead')}</Text>
                      <View style={styles.card}>
                        <Toggle
                          title={t('settings.backgroundTasks')}
                          body={t('onboarding.backgroundHint')}
                          value={draft.backgroundTasks}
                          onChange={setBackgroundTasks}
                        />
                      </View>
                      {draft.backgroundTasks && notifications !== null && notifications !== 'granted' && (
                        <>
                          <Text style={styles.hint}>{t('settings.backgroundTasksNoNotifications')}</Text>
                          {notifications === 'blocked' && (
                            <Pressable
                              onPress={openSettingsOrExplain}
                              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
                              accessibilityRole="button"
                            >
                              <Icon name="openInNew" size={18} color={palette.tintText} />
                              <Text style={styles.secondaryText}>{t('settings.openSystem')}</Text>
                            </Pressable>
                          )}
                        </>
                      )}
                      <Text style={styles.hint}>{t('onboarding.backgroundLater')}</Text>
                    </>
                  )}

                  {step === 'protection' && (
                    <>
                      <Text style={styles.title} accessibilityRole="header">
                        {t('onboarding.protectionTitle')}
                      </Text>
                      <Text style={styles.lead}>{t('onboarding.protectionLead')}</Text>
                      <View style={styles.card}>
                        <Toggle
                          title={t('settings.blockAds')}
                          body={t('onboarding.blockAdsHint')}
                          value={draft.blockAds}
                          onChange={(v) => set('blockAds', v)}
                        />
                        {/* Android only (BLK-32): WebKit always blocks them. */}
                        {Platform.OS === 'android' && (
                          <Toggle
                            title={t('settings.thirdPartyCookies')}
                            body={t('onboarding.trackersHint')}
                            value={draft.blockThirdPartyCookies}
                            onChange={(v) => set('blockThirdPartyCookies', v)}
                          />
                        )}
                        <Toggle
                          title={t('settings.hideCookieBanners')}
                          body={t('onboarding.cookieBannersHint')}
                          value={draft.hideCookieBanners}
                          onChange={(v) => set('hideCookieBanners', v)}
                        />
                        <Toggle
                          title={t('settings.blockVideoAds')}
                          body={t('settings.blockVideoAdsHint')}
                          value={draft.blockVideoAds}
                          onChange={(v) => set('blockVideoAds', v)}
                        />
                        <Toggle
                          title={t('settings.httpsOnly')}
                          body={t('onboarding.httpsOnlyHint')}
                          value={draft.httpsOnly}
                          onChange={(v) => set('httpsOnly', v)}
                        />
                      </View>
                      <Text style={styles.label}>{t('settings.search')}</Text>
                      <View style={styles.card}>
                        {SEARCH_ENGINE_ORDER.map((id) => (
                          <Pressable
                            key={id}
                            style={styles.option}
                            onPress={() => set('searchEngine', id)}
                            accessibilityRole="radio"
                            accessibilityState={{
                              checked: draft.searchEngine === id,
                            }}
                          >
                            <Radio selected={draft.searchEngine === id} />
                            <Text style={styles.optionText}>{SEARCH_ENGINES[id].name}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )}
                </View>
              </KeyboardAwareScrollView>
            )}
          </View>
        </SafeAreaView>
      </BlurTargetView>
      <AnimatedBlur
        blurTarget={targetRef}
        blurMethod="dimezisBlurViewSdk31Plus"
        animatedProps={blurProps}
        tint="default"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, blurStyle]}
      />
      <LegalScreen kind={reading} onClose={() => setReading(null)} />
      <BackupScreen job={restoreJob} appLock={false} onClose={closeRestore} setup={restoreFromSetup} />
      {/* The browser's root host isn't mounted during setup; the questions' and settings' dialogs show here. */}
      <DialogHost root />
    </View>
  );
}

const AnimatedBlur = Animated.createAnimatedComponent(BlurView);
const BLUR_MAX = 45;
const BLUR_OUT_MS = 220;
const BLUR_IN_MS = 380;

function Feature({ icon, title, body, compact }: { icon: IconName; title: string; body: string; compact: boolean }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View style={[styles.feature, compact && styles.featureCompact]}>
      <View style={[styles.featureIcon, compact && styles.featureIconCompact]}>
        <Icon name={icon} size={compact ? 18 : 20} color={palette.tintText} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.featureHead, compact && styles.featureHeadCompact]} maxFontSizeMultiplier={FIT_FONT_SCALE}>
          {title}
        </Text>
        <Text style={[styles.featureBody, compact && styles.featureBodyCompact]} maxFontSizeMultiplier={FIT_FONT_SCALE}>
          {body}
        </Text>
      </View>
    </View>
  );
}

function Bullet({ text, compact }: { text: string; compact: boolean }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View style={[styles.bullet, compact && styles.bulletCompact]}>
      <Icon name="check" size={compact ? 16 : 17} color={palette.tintText} />
      <Text style={[styles.bulletText, compact && styles.bulletTextCompact, styles.flex]} maxFontSizeMultiplier={FIT_FONT_SCALE}>
        {text}
      </Text>
    </View>
  );
}

function Toggle({
  title,
  body,
  value,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.toggle}>
      <View style={styles.flex}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.hint}>{body}</Text>
      </View>
      <ThemedSwitch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.bg },
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: 48,
  },
  topLandscape: { height: 40 },
  topSpacer: { width: 22 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.border },
  dotActive: { width: 18, backgroundColor: c.tint },
  step: { gap: 14 },
  stepCompact: { gap: 10 },
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  // The welcome and legal screens: smaller type than the later steps, so the whole text fits on most phones.
  hero: { alignItems: 'center', gap: 8, marginTop: 12, marginBottom: 2 },
  heroCompact: { gap: 4, marginTop: 0, marginBottom: 0 },
  heroRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  wordmark: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  wordmarkCompact: { fontSize: 26 },
  tagline: { color: c.textSecondary, fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 4 },
  taglineCompact: { fontSize: 14, lineHeight: 19.5, marginBottom: 0 },
  legalTitle: { color: c.text, fontSize: 23, fontWeight: '700', letterSpacing: -0.3, marginTop: 6 },
  legalTitleCompact: { fontSize: 20, marginTop: 0 },
  legalLead: { color: c.textSecondary, fontSize: 14, lineHeight: 19 },
  legalLink: { color: c.tintText, fontSize: 14, fontWeight: '600' },
  title: {
    color: c.text,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginTop: 12,
  },
  lead: {
    color: c.textSecondary,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'left',
  },
  label: { color: c.text, fontSize: 15, fontWeight: '600', marginTop: 8 },
  hint: { color: c.textSecondary, fontSize: 13.5, lineHeight: 19 },
  feature: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  featureCompact: { paddingVertical: 0, gap: 10 },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
  },
  featureIconCompact: { width: 32, height: 32, borderRadius: 10 },
  featureHead: { color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 1 },
  featureHeadCompact: { fontSize: 14 },
  featureBody: { color: c.textSecondary, fontSize: 13, lineHeight: 18 },
  featureBodyCompact: { fontSize: 12.5, lineHeight: 17 },
  featureTitle: {
    color: c.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  card: {
    backgroundColor: c.surface,
    borderRadius: radii.card,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  bullet: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  bulletCompact: { gap: 8, paddingVertical: 4 },
  bulletText: { color: c.text, fontSize: 14, lineHeight: 19.5 },
  bulletTextCompact: { fontSize: 13, lineHeight: 18 },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    flexWrap: 'wrap',
    marginVertical: 4,
  },
  // A drawn underline: the text's own underline sits too close and its offset can't be set.
  linkUnderline: {
    paddingBottom: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: c.tintText,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  checkRowCompact: { paddingVertical: 4 },
  checkbox: common(c).checkbox,
  checkboxOn: { backgroundColor: c.tint, borderColor: c.tint },
  checkText: { flex: 1, color: c.text, fontSize: 14, lineHeight: 19.5 },
  checkTextCompact: { fontSize: 13.5, lineHeight: 18.5 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 12,
  },
  optionCompact: { paddingVertical: 6 },
  optionText: { color: c.text, fontSize: 15, flexShrink: 1 },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    paddingVertical: 8,
    borderRadius: radii.button,
    borderWidth: 1.5,
    borderColor: c.tint,
    backgroundColor: c.surface,
    marginTop: 8,
  },
  secondaryText: { color: c.tintText, fontSize: 16, fontWeight: '600' },
  bottom: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    gap: 6,
  },
  bottomCompact: { paddingTop: 4, paddingBottom: 8, gap: 2 },
  // A minimum, not a fixed height: a label that wraps at a large text size makes the button taller instead of clipping.
  primary: { minHeight: 52, borderRadius: radii.button, paddingVertical: 8, paddingHorizontal: 18 },
  primaryCompact: { minHeight: 46, borderRadius: radii.button },
  primaryText: { fontSize: 17 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
}));
