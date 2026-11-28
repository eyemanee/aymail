import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messageMatchesQuery, parseSearchQuery, sortThreads, threadMatches } from '../src/lib/filters.js';

test('parseSearchQuery understands operators and quoted text', () => {
  const q = parseSearchQuery('from:alice "projet x" is:unread has:attachment after:2026-01-01 subject:"budget 2027"');
  assert.deepEqual(q.from, ['alice']);
  assert.deepEqual(q.subject, ['budget 2027']);
  assert.equal(q.text, 'projet x');
  assert.equal(q.unread, true);
  assert.equal(q.hasAttachment, true);
  assert.equal(q.after, '2026-01-01');
  assert.equal(q.serverQuery, 'projet x');
  assert.equal(parseSearchQuery('').empty, true);
  assert.equal(parseSearchQuery('from:bob').serverQuery, 'bob');
});

test('messageMatchesQuery refines locally', () => {
  const m = { subject: 'Budget 2027', from: [{ name: 'Alice', address: 'alice@ex.com' }], to: [], cc: [], seen: false, flagged: false, hasAttachments: true, date: '2026-03-01T10:00:00Z', preview: '' };
  assert.ok(messageMatchesQuery(m, parseSearchQuery('from:alice is:unread has:attachment after:2026-01-01')));
  assert.ok(!messageMatchesQuery(m, parseSearchQuery('is:read')));
  assert.ok(!messageMatchesQuery(m, parseSearchQuery('before:2026-01-01')));
  assert.ok(!messageMatchesQuery(m, parseSearchQuery('introuvable')));
  assert.ok(messageMatchesQuery(m, parseSearchQuery('introuvable'), { serverMatched: true }));
});

test('threadMatches and sortThreads', () => {
  const a = { date: '2026-01-02', unread: 0, flagged: true, hasAttachments: false, labels: ['perso'], participants: ['Zoé'], subject: 'B' };
  const b = { date: '2026-01-03', unread: 2, flagged: false, hasAttachments: true, labels: [], participants: ['Alice'], subject: 'Re: A' };
  assert.ok(threadMatches(a, { filter: 'flagged' }));
  assert.ok(!threadMatches(a, { filter: 'unread' }));
  assert.ok(threadMatches(a, { label: 'perso' }));
  assert.ok(!threadMatches(b, { label: 'perso' }));
  assert.deepEqual(sortThreads([a, b]).map((t) => t.subject), ['Re: A', 'B']);
  assert.deepEqual(sortThreads([b, a], 'date-asc').map((t) => t.subject), ['B', 'Re: A']);
  assert.deepEqual(sortThreads([a, b], 'sender').map((t) => t.subject), ['Re: A', 'B']);
  assert.deepEqual(sortThreads([b, a], 'subject').map((t) => t.subject), ['Re: A', 'B']);
  assert.deepEqual(sortThreads([a, b], 'unread-first')[0].subject, 'Re: A');
});
