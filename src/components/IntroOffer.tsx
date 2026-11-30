import { useEffect, useRef, useState } from 'react';
import { useAccountState } from '../account';
import { cleanCustomInstructions } from '../agent/systemPrompt';
import { isConfigured, requestTarget } from '../ai/providers';
import { t } from '../i18n';
import { introOfferStep, offerAfterAiChange, type IntroOfferState } from '../intro/offer';
import { readIntroOffer, writeIntroOffer } from '../intro/offerStore';
import { getDb } from '../storage/db';
import { listMemories } from '../storage/memory';
import type { Settings } from '../storage/settings';
import { dialog } from './Dialog';
import { ProfileStepScreen } from './ProfileStep';

type Props = {
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => unknown;
  /** Nothing else is in front (no lock, Settings, tour, running task, open panel). */
  ready: boolean;
  /** An incognito tab is open. */
  incognito: boolean;
  /** The restore offer after a sign-in is settled (ServerRestoreOffer). */
  restoreSettled: boolean;
};

/**
 * "Help me get to know you", once, in the browser (intro/offer.ts, `INTRO-39`): when an AI was set up after setup (an
 * own key saved, or signed in for Qutai Credits) and nothing is known about the user yet, a dialog offers the short
 * introduction. "Not now" and "Let's go" both settle it for good; it never blocks anything and is never shown with
 * memory off or while an incognito tab is open.
 */
export function IntroOffer({ settings, changeSettings, ready, incognito, restoreSettled }: Props) {
  // Qutai Credits count as set up only signed in: the account's state re-renders this.
  useAccountState();
  const aiReady = isConfigured(settings, settings.provider);
  const [state, setState] = useState<IntroOfferState | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const asking = useRef(false);

  useEffect(() => {
    readIntroOffer()
      .then(setState)
      .catch(() => setState(null));
  }, []);

  // An AI became available while Qutai runs: the offer is due (kept, so closing Qutai meanwhile does not lose it).
  const wasReady = useRef(aiReady);
  useEffect(() => {
    if (state === undefined) return;
    const next = offerAfterAiChange(wasReady.current, aiReady, state);
    wasReady.current = aiReady;
    if (next !== state && next) {
      setState(next);
      writeIntroOffer(next).catch(() => {});
    }
  }, [aiReady, state]);

  useEffect(() => {
    if (state !== 'pending' || asking.current) return;
    let live = true;
    void (async () => {
      const known = await getDb()
        .then(listMemories)
        .then((m) => m.length > 0)
        .catch(() => false);
      if (!live || asking.current) return;
      const step = introOfferStep({ state, aiReady, memoryEnabled: settings.memoryEnabled, known, incognito, ready, restoreSettled });
      if (step === 'wait') return;
      const settle = () => {
        setState('done');
        writeIntroOffer('done').catch(() => {});
      };
      if (step === 'settle') return settle();
      asking.current = true;
      const yes = await dialog.confirm({
        title: t('introOffer.title'),
        message: t('introOffer.body'),
        confirmText: t('profile.start'),
        cancelText: t('profile.skipAll'),
      });
      asking.current = false;
      settle();
      if (yes) setOpen(true);
    })();
    return () => {
      live = false;
    };
  }, [state, aiReady, settings.memoryEnabled, incognito, ready, restoreSettled]);

  return (
    <ProfileStepScreen
      brief
      visible={open}
      onClose={() => setOpen(false)}
      ai={aiReady ? requestTarget(settings, settings.provider) : null}
      voice={settings}
      onVoice={(change) => void changeSettings(change)}
      onInstructions={(update) =>
        void changeSettings({ customInstructions: cleanCustomInstructions(update(settings.customInstructions)) })
      }
    />
  );
}
