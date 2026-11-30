// "Help me get to know you", offered once outside setup (src/intro/offer.ts, INTRO-39). Server-free.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { introOfferStep, offerAfterAiChange, type IntroOfferFacts } from '../../src/intro/offer.ts';

const DUE: IntroOfferFacts = {
  state: 'pending',
  aiReady: true,
  memoryEnabled: true,
  known: false,
  incognito: false,
  ready: true,
  restoreSettled: true,
};

test('the offer becomes due when an AI is set up while Qutai runs, once', () => {
  assert.equal(offerAfterAiChange(false, true, null), 'pending');
  // Already set up when Qutai started (setup, or an install from before): nothing becomes due.
  assert.equal(offerAfterAiChange(true, true, null), null);
  assert.equal(offerAfterAiChange(false, false, null), null);
  // Settled before (setup showed the step, or the question was answered): never again.
  assert.equal(offerAfterAiChange(false, true, 'done'), 'done');
  assert.equal(offerAfterAiChange(true, false, 'pending'), 'pending');
});

test('asked only when it is due and nothing is in the way', () => {
  assert.equal(introOfferStep(DUE), 'ask');
  assert.equal(introOfferStep({ ...DUE, state: null }), 'wait');
  assert.equal(introOfferStep({ ...DUE, state: 'done' }), 'wait');
  assert.equal(introOfferStep({ ...DUE, ready: false }), 'wait');
  assert.equal(introOfferStep({ ...DUE, aiReady: false }), 'wait');
});

test('the restore offer comes first; what a backup brought means nothing is asked', () => {
  assert.equal(introOfferStep({ ...DUE, restoreSettled: false }), 'wait');
  assert.equal(introOfferStep({ ...DUE, restoreSettled: false, known: true }), 'wait');
  assert.equal(introOfferStep({ ...DUE, known: true }), 'settle');
  // Known also settles it with memory off or an incognito tab open: there is nothing left to ask.
  assert.equal(introOfferStep({ ...DUE, known: true, memoryEnabled: false, incognito: true }), 'settle');
});

test('never with memory off or while an incognito tab is open (it waits)', () => {
  assert.equal(introOfferStep({ ...DUE, memoryEnabled: false }), 'wait');
  assert.equal(introOfferStep({ ...DUE, incognito: true }), 'wait');
});
