import type { Memory, MemoryCategory } from './memory';

/**
 * Asking at the moment it matters (`MEM-27`): first-run setup no longer asks about food or about paying and
 * deliveries (`INTRO-36`). Instead, while nothing is saved in that memory category, the memory section of the prompt
 * tells the assistant to ask once, briefly and warmly, the first time the user asks for something that depends on it
 * (the first food order, the first delivery), and to save the answers with `remember` under the usual rules.
 *
 * Once per topic: before it asks, the assistant calls `remember` with the topic's category and the text "asked". That
 * call saves nothing: Qutai notes the topic as asked (on the device, with the conversations), and the line is never
 * sent again, whatever the user answers ("just order" included). A saved memory in the category ends it as well.
 *
 * Only in the memory section, so never with memory off, and never in an incognito conversation (which cannot
 * remember). The section is the relay's per-request context, not part of the agent profile: the profile is unchanged.
 */

export type AskTopic = 'food' | 'delivery';

export const ASK_TOPICS: AskTopic[] = ['food', 'delivery'];

/** The memory category each topic's answers go to; a memory there means the topic is known. */
export const ASK_CATEGORY: Record<AskTopic, MemoryCategory> = { food: 'food', delivery: 'shopping' };

/** What `remember` is called with to note that the question was asked. */
export const ASKED_TEXT = 'asked';

/** The topic a `remember` call marks as asked, or null when it is an ordinary memory. */
export function askedMarker(text: unknown, category: unknown): AskTopic | null {
  if (typeof text !== 'string' || text.trim().replace(/[."']/g, '').toLowerCase() !== ASKED_TEXT) return null;
  return ASK_TOPICS.find((topic) => ASK_CATEGORY[topic] === category) ?? null;
}

/** Only known topics, each once (what storage holds may be anything). */
export function cleanAsked(value: unknown): AskTopic[] {
  if (!Array.isArray(value)) return [];
  return ASK_TOPICS.filter((topic) => value.includes(topic));
}

/** The topics still to ask about: not asked before, and nothing saved in their category. */
export function openAskTopics(memories: Pick<Memory, 'category'>[], asked: AskTopic[]): AskTopic[] {
  return ASK_TOPICS.filter(
    (topic) => !asked.includes(topic) && !memories.some((m) => m.category === ASK_CATEGORY[topic]),
  );
}

const WHEN: Record<AskTopic, string> = {
  food:
    'You don\'t know yet what the user eats. The first time they ask you to order food or to choose a meal or a ' +
    'restaurant for them, ask before you choose anything: is there something to keep in mind, such as a diet, an ' +
    'allergy or things they don\'t eat?',
  delivery:
    'You don\'t know yet how the user likes to pay and to receive deliveries. The first time they ask you to place an ' +
    'order that is delivered to them (food, shopping, a parcel), ask before you fill in the checkout: how do they ' +
    'like to pay (cash on delivery or card), and is there a note for the courier (call first, don\'t ring the bell, ' +
    'leave it at the door)?',
};

/** The lines for the memory section; '' when nothing is open. */
export function preferenceAskPrompt(open: AskTopic[]): string {
  if (!open.length) return '';
  const lines = open.map(
    (topic) => `
  - ${WHEN[topic]} Just before asking, call remember with category "${ASK_CATEGORY[topic]}" and the text "${ASKED_TEXT}".`,
  );
  return `
- Getting to know the user, once and only when it matters:${lines.join('')}
  That remember call saves nothing: Qutai notes that you asked, so the question comes only once. Then say in a friendly sentence that you don't know them well yet, ask one short question${
    open.length > 1 ? ' (both topics together when the same request needs both)' : ''
  }, and wait for the answer. Save what they tell you with remember, one fact per call (an allergy or a health condition as a fact of its own), and carry on with what they asked. If they would rather not say, or tell you to just go ahead, go ahead at once without it. Never ask when they are only looking something up, and never ask a second time.`;
}

/** What the marking `remember` call answers. */
export const ASKED_RESULT =
  'Noted that you asked (nothing was saved). Now tell the user briefly and warmly that you don\'t know them well ' +
  'yet, ask your short question and wait for the answer. Save what they tell you with remember; if they would ' +
  'rather not say or tell you to go ahead, continue without it.';
