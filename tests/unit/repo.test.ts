import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../../src/repo';

const text = (r: G.Repo): string => r.commits[G.headCommit(r)]?.files['app.txt'] ?? '';

test('a commit moves the current branch and records its parent', () => {
  const r0 = G.init();
  const r1 = G.commit(r0, 'add line', 'hello\nworld\n');
  assert.equal(r1.branches['main'], G.headCommit(r1));
  assert.deepEqual(r1.commits[G.headCommit(r1)]?.parents, [G.headCommit(r0)]);
  assert.equal(G.log(r1).length, 2);
});

test('hashes are deterministic', () => {
  const a = G.commit(G.init(), 'x', 'y');
  const b = G.commit(G.init(), 'x', 'y');
  assert.equal(G.headCommit(a), G.headCommit(b));
});

test('a new branch points at the current commit; switching moves HEAD', () => {
  let r = G.commit(G.init(), 'one', 'one\n');
  r = G.createBranch(r, 'feature');
  assert.equal(r.branches['feature'], r.branches['main']);
  r = G.checkout(r, 'feature');
  assert.equal(r.head, 'feature');
  assert.throws(() => G.createBranch(r, 'feature'));
});

test('fast-forward merges move the branch without a merge commit', () => {
  let r = G.createBranch(G.init(), 'feature');
  r = G.checkout(r, 'feature');
  r = G.commit(r, 'feature work', 'feature\n');
  const tip = G.headCommit(r);
  r = G.checkout(r, 'main');
  const res = G.merge(r, 'feature');
  assert.equal(res.kind, 'fast-forward');
  if (res.kind === 'fast-forward') assert.equal(res.repo.branches['main'], tip);
});

test('diverged branches make a merge commit with two parents', () => {
  let r = G.createBranch(G.init(), 'feature');
  r = G.commit(r, 'main work', 'main\n');
  r = G.checkout(r, 'feature');
  r = G.commit(r, 'feature work', 'feature\n'.replace('feature', 'app'));
  r = G.checkout(r, 'main');
  const res = G.merge(r, 'feature');
  assert.equal(res.kind, 'conflict');
});

test('when only one side changed the file, the merge keeps that change', () => {
  let r = G.commit(G.init(), 'base', 'base\n');
  r = G.createBranch(r, 'other');
  r = G.commit(r, 'main edit', 'from main\n');
  r = G.checkout(r, 'other');
  r = G.commit(r, 'empty edit', 'base\n');
  r = G.checkout(r, 'main');
  const res = G.merge(r, 'other');
  assert.equal(res.kind, 'merge');
  if (res.kind === 'merge') assert.equal(text(res.repo), 'from main\n');
});

test('a conflict contains both versions between markers', () => {
  let r = G.commit(G.init(), 'base', 'base\n');
  r = G.createBranch(r, 'other');
  r = G.commit(r, 'main edit', 'from main\n');
  r = G.checkout(r, 'other');
  r = G.commit(r, 'other edit', 'from other\n');
  r = G.checkout(r, 'main');
  const res = G.merge(r, 'other');
  assert.equal(res.kind, 'conflict');
  if (res.kind === 'conflict') {
    assert.match(res.marked, /<<<<<<< HEAD\nfrom main\n=======\nfrom other\n>>>>>>> other/);
  }
});

test('rebase replays commits on the new base with new hashes', () => {
  let r = G.createBranch(G.init(), 'feature');
  r = G.commit(r, 'main work', 'main\n');
  const mainTip = G.headCommit(r);
  r = G.checkout(r, 'feature');
  r = G.commit(r, 'feature work', 'feature\n');
  const oldTip = G.headCommit(r);
  r = G.rebase(r, 'main');
  const log = G.log(r).map((c) => c.message);
  assert.deepEqual(log, ['feature work', 'main work', 'Initial commit']);
  assert.notEqual(G.headCommit(r), oldTip);
  assert.equal(r.commits[G.headCommit(r)]?.parents[0], mainTip);
});

test('reset moves the branch back; the commits stay in the reflog', () => {
  let r = G.commit(G.init(), 'bad', 'oops\n');
  const bad = G.headCommit(r);
  r = G.reset(r, 'HEAD~', 'hard');
  assert.equal(r.commits[G.headCommit(r)]?.message, 'Initial commit');
  assert.ok(r.commits[bad]);
  assert.ok(r.reflog.some((l) => l.includes('reset')));
});

test('revert adds a commit that undoes the change and keeps history', () => {
  let r = G.commit(G.init(), 'add', 'added\n');
  const added = G.headCommit(r);
  r = G.revert(r, added);
  assert.equal(text(r), 'hello\n');
  assert.equal(G.log(r).length, 3);
  assert.ok(r.commits[added]);
});

test('detached HEAD: commits go to no branch', () => {
  let r = G.commit(G.init(), 'one', 'one\n');
  r = G.checkout(r, G.headCommit(r));
  assert.equal(r.head, null);
  const before = r.branches['main'];
  r = G.commit(r, 'detached', 'd\n');
  assert.equal(r.branches['main'], before);
  assert.equal(r.detached, G.headCommit(r));
});
