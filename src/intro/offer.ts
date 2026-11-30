/**
 * "Help me get to know you", offered once outside setup (`INTRO-39`): setup shows the get-to-know-you step only when
 * an AI was set up there, so a user who sets one up later (an own key saved, or signed in for Qutai Credits) is asked
 * once in the browser, after the account's restore offer was settled (`BACK-21`: a restored backup brings what is
 * known, and then nothing is asked). Pure: the screen reads storage and shows the dialog (components/IntroOffer.tsx).
 *
 * The state is kept on the device: 'pending' from the moment an AI becomes available until the question was answered
 * (so closing Qutai in between does not lose it), 'done' after an answer either way, after setup's own step, or when
 * something is already known. Never asked twice; "Introduce yourself" stays on the Memory screen.
 */
export type IntroOfferState = 'pending' | 'done' | null;

/** An AI just became available (it was not before, in this run of the app): the offer is due, unless settled before. */
export function offerAfterAiChange(wasReady: boolean, isReady: boolean, state: IntroOfferState): IntroOfferState {
  return !wasReady && isReady && state === null ? 'pending' : state;
}

export type IntroOfferFacts = {
  state: IntroOfferState;
  /** An AI is set up now (it may have been removed again). */
  aiReady: boolean;
  /** Memory is on: the introduction only fills memory. */
  memoryEnabled: boolean;
  /** Something is already known about the user: any saved memory (typed, said to the assistant, or restored). */
  known: boolean;
  /** An incognito tab is open: the introduction is not offered then (`INTRO-17`). */
  incognito: boolean;
  /** Nothing else is in front (no lock, Settings, tour, running task, open panel). */
  ready: boolean;
  /** The restore offer after a sign-in was answered or is not due (no account, no backup, own key). */
  restoreSettled: boolean;
};

/** 'ask': show the question now; 'settle': mark as done without asking; 'wait': nothing yet. */
export function introOfferStep(f: IntroOfferFacts): 'ask' | 'settle' | 'wait' {
  if (f.state !== 'pending') return 'wait';
  // The restore offer comes first: what a backup brings must be there before "known" is judged.
  if (!f.restoreSettled) return 'wait';
  if (f.known) return 'settle';
  if (!f.aiReady || !f.memoryEnabled || f.incognito || !f.ready) return 'wait';
  return 'ask';
}
