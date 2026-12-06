import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../../src/repo';

test('the log lists reachable commits newest first and ends at the root', () => {
  let r = G.init();
  r = G.commit(r, 'a', 'a\n');
  r = G.commit(r, 'b', 'b\n');
  const log = G.log(r).map((c) => c.message);
  assert.deepEqual(log, ['b', 'a', 'Initial commit']);
});

test('the reflog records every move of HEAD', () => {
  let r = G.init();
  r = G.commit(r, 'a', 'a\n');
  r = G.createBranch(r, 'x');
  r = G.checkout(r, 'x');
  assert.equal(r.reflog.length, 3);
  assert.match(r.reflog[2] ?? '', /checkout: moving to x/);
});
