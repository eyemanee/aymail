import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filenameFrom } from '../src/api.js';

test('filenameFrom parses RFC 5987 and quoted filenames safely', () => {
  assert.equal(filenameFrom("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf"), 'résumé.pdf');
  assert.equal(filenameFrom('attachment; filename="facture 2026.pdf"'), 'facture 2026.pdf');
  assert.equal(filenameFrom('attachment; filename="../../etc/passwd"'), '.._.._etc_passwd');
  assert.equal(filenameFrom(null, 'fichier'), 'fichier');
});
