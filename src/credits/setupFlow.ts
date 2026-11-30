/**
 * Setup's AI step in pro mode (Onboarding › QutaiSetup), as a small state machine so its rules are tested in Node
 * (scripts/credits-tests/setup-flow.test.ts):
 *
 *   The choice starts with nothing picked and both sections closed; a tap on a heading opens that section.
 *
 *   choose ──"Continue with Qutai"──▶ (disclosure, unless accepted before) ──▶ signIn (unless signed in) ──▶ account
 *     │                                   │ declined                            │ cancelled / failed
 *     │                                   ▼                                     ▼
 *     │                                 choose + a note                       choose + a note
 *     └──"Use my own AI provider key"──▶ ownKey (the existing key fields) ──"back"──▶ choose
 *
 * Qutai is only picked on `account`, which is reached only signed in; losing the account there (signed out, deleted
 * elsewhere, session ended) goes back to `choose` with a note. Nothing here talks to the server or the stores.
 */
export type SetupNotice = 'declined' | 'signInCancelled' | 'signInFailed' | 'signedOut';

export type SetupState =
  /** `none`: nothing picked yet, both sections closed (the start, `INTRO-41`); otherwise Qutai Credits is the open one. */
  | { screen: 'choose'; none?: true; notice?: SetupNotice; detail?: string; technical?: string }
  | { screen: 'disclosure' }
  | { screen: 'signIn' }
  | { screen: 'account' }
  | { screen: 'ownKey' };

export type SetupEvent =
  | { type: 'chooseQutai'; consented: boolean; signedIn: boolean }
  | { type: 'disclosureAnswered'; accepted: boolean; signedIn: boolean }
  | { type: 'signedIn' }
  | { type: 'signInCancelled' }
  | { type: 'signInFailed'; message: string; details?: string }
  | { type: 'accountLost' }
  /** The Qutai Credits heading was tapped: its section opens (nothing else happens yet). */
  | { type: 'pickQutai' }
  | { type: 'ownKey' }
  | { type: 'back' };

export const SETUP_START: SetupState = { screen: 'choose', none: true };

/** Nothing is picked yet: both sections are closed and the step's button only says "Choose". */
export function setupNothingPicked(state: SetupState): boolean {
  return state.screen === 'choose' && !!state.none;
}

export function setupReducer(state: SetupState, event: SetupEvent): SetupState {
  switch (event.type) {
    case 'pickQutai':
      return state.screen === 'choose' ? { screen: 'choose' } : state;
    case 'chooseQutai':
      // Only with Qutai Credits picked (its section open).
      if (state.screen !== 'choose' || state.none) return state;
      if (!event.consented) return { screen: 'disclosure' };
      return event.signedIn ? { screen: 'account' } : { screen: 'signIn' };
    case 'disclosureAnswered':
      if (state.screen !== 'disclosure') return state;
      if (!event.accepted) return { screen: 'choose', notice: 'declined' };
      return event.signedIn ? { screen: 'account' } : { screen: 'signIn' };
    case 'signedIn':
      return state.screen === 'signIn' ? { screen: 'account' } : state;
    case 'signInCancelled':
      return state.screen === 'signIn' ? { screen: 'choose', notice: 'signInCancelled' } : state;
    case 'signInFailed':
      return state.screen === 'signIn'
        ? { screen: 'choose', notice: 'signInFailed', detail: event.message, ...(event.details ? { technical: event.details } : {}) }
        : state;
    case 'accountLost':
      return state.screen === 'account' ? { screen: 'choose', notice: 'signedOut' } : state;
    case 'ownKey':
      return state.screen === 'choose' ? { screen: 'ownKey' } : state;
    case 'back':
      return state.screen === 'choose' ? state : { screen: 'choose' };
  }
}

/** Qutai Credits is the choice setup saves: only from the account screen (signed in). */
export function setupPicksQutai(state: SetupState): boolean {
  return state.screen === 'account';
}
