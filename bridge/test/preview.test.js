import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBody, decodeQuotedPrintable, findTextPart, htmlToText, makePreview } from '../src/preview.js';

test('findTextPart: single part message uses part 1', () => {
  const info = findTextPart({ type: 'text/plain', parameters: { charset: 'UTF-8' }, encoding: '7bit', size: 10 });
  assert.deepEqual(info, { part: '1', type: 'text/plain', encoding: '7bit', charset: 'utf-8' });
});

test('findTextPart: prefers text/plain inside multipart/alternative', () => {
  const info = findTextPart({
    type: 'multipart/alternative',
    childNodes: [
      { part: '1', type: 'text/html', encoding: 'base64', size: 50 },
      { part: '2', type: 'text/plain', encoding: 'quoted-printable', size: 30 },
    ],
  });
  assert.equal(info.part, '2');
});

test('findTextPart: skips attachments and oversized parts', () => {
  const info = findTextPart({
    type: 'multipart/mixed',
    childNodes: [
      { part: '1', type: 'text/plain', disposition: 'attachment', size: 10 },
      { part: '2', type: 'text/plain', size: 10_000_000 },
      { part: '3', type: 'text/html', size: 100 },
    ],
  });
  assert.equal(info.part, '3');
  assert.equal(findTextPart({ type: 'image/png', size: 5 }), null);
  assert.equal(findTextPart(null), null);
});

test('decodeQuotedPrintable handles soft line breaks and UTF-8 bytes', () => {
  assert.equal(decodeQuotedPrintable('Caf=C3=A9 =\r\nau lait').toString('utf8'), 'Café au lait');
});

test('decodeBody handles base64 + legacy charsets and falls back to UTF-8', () => {
  const b64 = Buffer.from('Café crème', 'latin1').toString('base64');
  assert.equal(decodeBody(Buffer.from(b64), 'base64', 'iso-8859-1'), 'Café crème');
  assert.equal(decodeBody(Buffer.from('Bonjour'), '7bit', 'x-unknown-charset'), 'Bonjour');
});

test('htmlToText drops scripts, styles, tags and decodes entities', () => {
  const text = htmlToText('<style>p{color:red}</style><p>Bonjour&nbsp;&amp; bienvenue&#33;</p><script>alert(1)</script>');
  assert.match(text, /Bonjour & bienvenue!/);
  assert.doesNotMatch(text, /color|alert/);
});

test('makePreview removes quotes, reply headers and signatures, then truncates', () => {
  const text = 'Salut,\n\nMerci pour le document.\n> ancien message\n-- \nSignature';
  assert.equal(makePreview(text), 'Salut, Merci pour le document.');
  assert.equal(makePreview('Réponse\nLe 3 mars 2026, Alice a écrit :\n> blabla'), 'Réponse');
  const long = makePreview('a'.repeat(500), 50);
  assert.equal(long.length, 50);
  assert.ok(long.endsWith('…'));
});
