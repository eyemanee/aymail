import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReply, forwardSubject, quoteText, replySubject } from '../src/lib/quote.js';

const original = {
  subject: 'Projet',
  messageId: '<m2@ex.com>',
  references: ['<m1@ex.com>'],
  date: '2026-11-20T09:00:00Z',
  from: [{ name: 'Alice', address: 'alice@ex.com' }],
  replyTo: [],
  to: [{ name: 'Moi', address: 'me@ex.com' }, { name: 'Bob', address: 'bob@ex.com' }],
  cc: [{ name: '', address: 'carol@ex.com' }, { name: 'Alice bis', address: 'ALICE@ex.com' }],
  text: 'Bonjour\n> ancien',
};

test('subjects', () => {
  assert.equal(replySubject('Hello'), 'Re: Hello');
  assert.equal(replySubject('RE: Hello'), 'RE: Hello');
  assert.equal(forwardSubject('Hello'), 'Fwd: Hello');
  assert.equal(forwardSubject('TR: Hello'), 'TR: Hello');
});

test('quoteText prefixes every line', () => {
  assert.equal(quoteText('a\n> b\n'), '> a\n>> b');
});

test('reply targets the sender and threads correctly', () => {
  const r = buildReply('reply', original, { self: ['me@ex.com'], locale: 'en' });
  assert.deepEqual(r.to, [{ name: 'Alice', address: 'alice@ex.com' }]);
  assert.deepEqual(r.cc, []);
  assert.equal(r.subject, 'Re: Projet');
  assert.equal(r.inReplyTo, '<m2@ex.com>');
  assert.equal(r.references, '<m1@ex.com> <m2@ex.com>');
  assert.match(r.body, /> Bonjour\n>> ancien/);
});

test('reply-all excludes self and duplicates', () => {
  const r = buildReply('replyAll', original, { self: ['me@ex.com'] });
  assert.deepEqual(r.cc.map((a) => a.address), ['bob@ex.com', 'carol@ex.com']);
});

test('reply honours Reply-To and forward clears recipients', () => {
  const r = buildReply('reply', { ...original, replyTo: [{ name: '', address: 'list@ex.com' }] }, { self: ['me@ex.com'] });
  assert.deepEqual(r.to.map((a) => a.address), ['list@ex.com']);
  const f = buildReply('forward', original, { locale: 'fr' });
  assert.deepEqual(f.to, []);
  assert.equal(f.subject, 'Fwd: Projet');
  assert.match(f.body, /Message transféré/);
});
