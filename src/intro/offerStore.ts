import { getDb, getJson, setJson } from '../storage/db';
import type { IntroOfferState } from './offer';

/** Where the one-time "Help me get to know you" offer stands (intro/offer.ts, `INTRO-39`); on the device only. */
const KEY = 'intro:offer';

export async function readIntroOffer(): Promise<IntroOfferState> {
  const value = await getJson<unknown>(await getDb(), KEY);
  return value === 'pending' || value === 'done' ? value : null;
}

export async function writeIntroOffer(state: Exclude<IntroOfferState, null>): Promise<void> {
  await setJson(await getDb(), KEY, state);
}

/** Setup showed the get-to-know-you step, or the offer was answered: never offered (again). */
export function markIntroOffered(): Promise<void> {
  return writeIntroOffer('done');
}
