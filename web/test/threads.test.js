import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildThreads, findThread, hasReplyPrefix, normalizeSubject } from '../src/lib/threads.js';

const msg = (key, extra) => ({
  key, accountId: 'a1', subject: '', date: '2026-11-01T10:00:00Z', messageId: null, inReplyTo: null,
  seen: true, flagged: false, hasAttachments: false, from: [{ name: key, address: `${key}@ex.com` }], labels: [], ...extra,
});

test('normalizeSubject strips reply/forward prefixes', () => {
  assert.equal(normalizeSubject('RE: Fwd: Re[2]:  Hello   World'), 'hello world');
  assert.ok(hasReplyPrefix('TR: test'));
  assert.ok(!hasReplyPrefix('Retour'));
});

test('buildThreads groups by In-Reply-To, then by subject for orphan replies', () => {
  const threads = buildThreads([
    msg('a', { subject: 'Hello', messageId: '<a@x>', date: '2026-11-01T10:00:00Z' }),
    msg('b', { subject: 'Re: Hello', messageId: '<b@x>', inReplyTo: '<a@x>', date: '2026-11-02T10:00:00Z', seen: false }),
    msg('c', { subject: 'RE: hello', messageId: '<c@x>', inReplyTo: '<missing@x>', date: '2026-11-03T10:00:00Z', flagged: true }),
    msg('d', { subject: 'Autre sujet', messageId: '<d@x>', date: '2026-11-04T10:00:00Z' }),
    msg('e', { subject: 'Hello', messageId: '<e@x>', accountId: 'a2', date: '2026-11-05T10:00:00Z' }),
  ]);
  assert.equal(threads.length, 3);
  assert.equal(threads[0].accountId, 'a2');
  const hello = threads.find((t) => t.id === 'a');
  assert.deepEqual(hello.messages.map((m) => m.key), ['a', 'b', 'c']);
  assert.equal(hello.unread, 1);
  assert.equal(hello.flagged, true);
  assert.equal(hello.latest.key, 'c');
  assert.equal(findThread(threads, 'b'), hello);
});

test('buildThreads removes duplicates of the same Message-ID', () => {
  const threads = buildThreads([
    msg('x1', { subject: 'Dup', messageId: '<same@x>' }),
    msg('x2', { subject: 'Dup', messageId: '<same@x>' }),
  ]);
  assert.equal(threads.length, 1);
  assert.equal(threads[0].messages.length, 1);
});
