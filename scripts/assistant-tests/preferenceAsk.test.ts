// Asking about food and deliveries at the moment they matter (src/agent/preferenceAsk.ts, MEM-27): which topics are
// open, where the lines appear in the memory section, and the `remember` call that notes a topic as asked. Server-free.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoryPrompt, type Memory, type MemoryStore } from '../../src/agent/memory.ts';
import { askedMarker, ASKED_RESULT, cleanAsked, openAskTopics, preferenceAskPrompt, type AskTopic } from '../../src/agent/preferenceAsk.ts';
import { memoryTool } from '../../src/agent/tools/memory.ts';
import { agentProfileJson } from '../../src/credits/profile.ts';

const memory = (category: Memory['category'], text = 'x', sensitive = false): Memory => ({
  id: `m${category}`,
  text,
  category,
  createdAt: 1,
  updatedAt: 1,
  sensitive,
  label: sensitive ? 'Food allergy' : null,
});

test('a topic is open while nothing is saved in its category and it was not asked', () => {
  assert.deepEqual(openAskTopics([], []), ['food', 'delivery']);
  assert.deepEqual(openAskTopics([memory('food')], []), ['delivery']);
  assert.deepEqual(openAskTopics([memory('shopping')], []), ['food']);
  assert.deepEqual(openAskTopics([], ['food']), ['delivery']);
  assert.deepEqual(openAskTopics([memory('identity')], ['food', 'delivery']), []);
  // A hidden note (an allergy hidden from the AI) counts: the user already said it.
  assert.deepEqual(openAskTopics([memory('food', 'peanuts', true)], ['delivery']), []);
});

test('the memory section tells the assistant to ask only for open topics', () => {
  const both = memoryPrompt([], true, undefined, []);
  assert.match(both, /Getting to know the user/);
  assert.match(both, /category "food" and the text "asked"/);
  assert.match(both, /category "shopping" and the text "asked"/);
  assert.match(both, /just go ahead/);
  const foodKnown = memoryPrompt([memory('food', 'Food: vegetarian')], true, undefined, []);
  assert.doesNotMatch(foodKnown, /what the user eats/);
  assert.match(foodKnown, /how the user likes to pay/);
  assert.doesNotMatch(memoryPrompt([], true, undefined, ['food', 'delivery']), /Getting to know the user/);
  assert.equal(preferenceAskPrompt([]), '');
});

test('never in an incognito conversation, and never without a store that keeps what was asked', () => {
  assert.doesNotMatch(memoryPrompt([], false, undefined, []), /Getting to know the user/);
  assert.doesNotMatch(memoryPrompt([], true), /Getting to know the user/);
  // Unchanged without it: what the section said before.
  assert.equal(memoryPrompt([], true, undefined, ['food', 'delivery']), memoryPrompt([], true));
});

test('the lines stay within a server limit on the section', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ ...memory('general', 'a fact that is fairly long '.repeat(6)), id: `g${i}` }));
  const section = memoryPrompt(many, true, 5000, []);
  assert.ok(section.length <= 5000, String(section.length));
  assert.match(section, /Getting to know the user/);
});

test('the agent profile does not carry the lines (they are per-request context)', () => {
  assert.doesNotMatch(agentProfileJson(), /Getting to know the user/);
});

test('the marker: "asked" with a topic\'s category, nothing else', () => {
  assert.equal(askedMarker('asked', 'food'), 'food');
  assert.equal(askedMarker(' Asked. ', 'shopping'), 'delivery');
  assert.equal(askedMarker('asked', 'general'), null);
  assert.equal(askedMarker('I asked about peanuts', 'food'), null);
  assert.equal(askedMarker(undefined, 'food'), null);
  assert.deepEqual(cleanAsked(['delivery', 'x', 'food', 'food']), ['food', 'delivery']);
  assert.deepEqual(cleanAsked('food'), []);
});

function store(): { store: MemoryStore; added: string[]; asked: AskTopic[] } {
  const added: string[] = [];
  const asked: AskTopic[] = [];
  return {
    added,
    asked,
    store: {
      list: async () => [],
      add: async (text, category) => {
        added.push(text);
        return memory(category, text);
      },
      get: async () => null,
      remove: async () => false,
      asked: async () => asked,
      markAsked: async (topic) => void asked.push(topic),
    },
  };
}

test('remember "asked": the topic is noted and nothing is saved; an answer is saved as usual', async () => {
  const s = store();
  const ctx = { memory: s.store, userTexts: () => ['order me a pizza', "I'm vegetarian"] } as never;
  const noted = await memoryTool('remember', { text: 'asked', category: 'food' }, ctx);
  assert.deepEqual([noted.isError, noted.content], [false, ASKED_RESULT]);
  assert.deepEqual(s.asked, ['food']);
  assert.deepEqual(s.added, []);
  const saved = await memoryTool('remember', { text: 'Food: vegetarian', category: 'food' }, ctx);
  assert.equal(saved.isError, false);
  assert.deepEqual(s.added, ['Food: vegetarian']);
});

test('remember "asked" is refused like any memory in an incognito conversation or with memory off', async () => {
  const s = store();
  const incognito = await memoryTool('remember', { text: 'asked', category: 'food' }, { memory: s.store, privacy: { touchedIncognito: true } } as never);
  assert.equal(incognito.isError, true);
  const off = await memoryTool('remember', { text: 'asked', category: 'food' }, {} as never);
  assert.equal(off.isError, true);
  assert.deepEqual(s.asked, []);
});
