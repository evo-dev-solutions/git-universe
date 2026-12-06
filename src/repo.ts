// A teaching model of Git: commits form a DAG, branches and HEAD are pointers, and each command returns a new repository.
// Hashes are short deterministic strings so that tests and the interface agree.

export interface Commit {
  id: string;
  parents: string[];
  message: string;
  /** file name -> content, for the single tracked file of the lesson */
  files: Record<string, string>;
}

export interface Repo {
  commits: Record<string, Commit>;
  branches: Record<string, string>;
  /** branch name when attached, or null when detached */
  head: string | null;
  /** commit id when detached, otherwise unused */
  detached: string | null;
  reflog: string[];
  counter: number;
}

export function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

export function init(): Repo {
  const root: Commit = { id: hash('root'), parents: [], message: 'Initial commit', files: { 'app.txt': 'hello\n' } };
  return {
    commits: { [root.id]: root },
    branches: { main: root.id },
    head: 'main',
    detached: null,
    reflog: [`${root.id} HEAD@{0}: commit (initial): Initial commit`],
    counter: 0,
  };
}

/** Commit id that HEAD currently points at. */
export function headCommit(r: Repo): string {
  return r.head ? (r.branches[r.head] ?? '') : (r.detached ?? '');
}

function move(r: Repo, target: string, message: string): Repo {
  const next: Repo = { ...r, reflog: [...r.reflog, message] };
  if (r.head) next.branches = { ...r.branches, [r.head]: target };
  else next.detached = target;
  return next;
}

export function commit(r: Repo, message: string, content: string): Repo {
  const parent = headCommit(r);
  const counter = r.counter + 1;
  const id = hash(`${parent}|${message}|${content}|${counter}`);
  const c: Commit = {
    id,
    parents: parent ? [parent] : [],
    message,
    files: { ...(r.commits[parent]?.files ?? {}), 'app.txt': content },
  };
  const next = move({ ...r, commits: { ...r.commits, [id]: c }, counter }, id, `${id} HEAD@{0}: commit: ${message}`);
  return next;
}

export function createBranch(r: Repo, name: string): Repo {
  if (!name || r.branches[name]) throw new Error(`branch "${name}" already exists or is invalid`);
  return { ...r, branches: { ...r.branches, [name]: headCommit(r) } };
}

export function checkout(r: Repo, target: string): Repo {
  if (r.branches[target]) {
    return {
      ...r,
      head: target,
      detached: null,
      reflog: [...r.reflog, `${r.branches[target]} HEAD@{0}: checkout: moving to ${target}`],
    };
  }
  if (r.commits[target]) {
    return { ...r, head: null, detached: target, reflog: [...r.reflog, `${target} HEAD@{0}: checkout: moving to ${target}`] };
  }
  throw new Error(`unknown branch or commit "${target}"`);
}

export function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop() as string;
    if (!cur || seen.has(cur) || !r.commits[cur]) continue;
    seen.add(cur);
    stack.push(...(r.commits[cur]?.parents ?? []));
  }
  return seen;
}

export function isAncestor(r: Repo, maybe: string, of: string): boolean {
  return ancestors(r, of).has(maybe);
}

export type MergeResult =
  | { kind: 'up-to-date' }
  | { kind: 'fast-forward'; repo: Repo }
  | { kind: 'merge'; repo: Repo }
  | { kind: 'conflict'; repo: Repo; marked: string };

/** Merges `branch` into the current branch. Conflicts occur when both sides changed the file. */
export function merge(r: Repo, branch: string): MergeResult {
  const other = r.branches[branch];
  if (!other) throw new Error(`no branch "${branch}"`);
  const ours = headCommit(r);
  if (isAncestor(r, other, ours)) return { kind: 'up-to-date' };
  if (isAncestor(r, ours, other)) {
    return { kind: 'fast-forward', repo: move(r, other, `${other} HEAD@{0}: merge ${branch}: Fast-forward`) };
  }
  const base = mergeBase(r, ours, other);
  const baseText = r.commits[base]?.files['app.txt'] ?? '';
  const a = r.commits[ours]?.files['app.txt'] ?? '';
  const b = r.commits[other]?.files['app.txt'] ?? '';
  const changedOurs = a !== baseText;
  const changedTheirs = b !== baseText;
  const counter = r.counter + 1;
  if (changedOurs && changedTheirs && a !== b) {
    const marked = `<<<<<<< HEAD\n${a}=======\n${b}>>>>>>> ${branch}\n`;
    return { kind: 'conflict', marked, repo: { ...r, counter, reflog: [...r.reflog, `merge ${branch}: conflict`] } };
  }
  const content = changedTheirs ? b : a;
  const id = hash(`${ours}|${other}|merge|${counter}`);
  const c: Commit = { id, parents: [ours, other], message: `Merge branch '${branch}'`, files: { 'app.txt': content } };
  const next = move({ ...r, counter, commits: { ...r.commits, [id]: c } }, id, `${id} HEAD@{0}: merge ${branch}: Merge made`);
  return { kind: 'merge', repo: next };
}

/** Nearest common ancestor (by depth from the tips, sufficient for the lesson's linear and simple DAGs). */
export function mergeBase(r: Repo, x: string, y: string): string {
  const ax = ancestors(r, x);
  const queue = [y];
  const seen = new Set<string>();
  while (queue.length) {
    const cur = queue.shift() as string;
    if (seen.has(cur)) continue;
    seen.add(cur);
    if (ax.has(cur)) return cur;
    queue.push(...(r.commits[cur]?.parents ?? []));
  }
  return '';
}

/** Rebase the current branch onto `onto`: replays its own commits on top of it, with new hashes. */
export function rebase(r: Repo, onto: string): Repo {
  const target = r.branches[onto] ?? onto;
  if (!r.commits[target]) throw new Error(`unknown target "${onto}"`);
  const cur = headCommit(r);
  const base = mergeBase(r, cur, target);
  const mine: string[] = [];
  let walk = cur;
  while (walk && walk !== base) {
    mine.unshift(walk);
    walk = r.commits[walk]?.parents[0] ?? '';
  }
  let tip = target;
  let counter = r.counter;
  const commits = { ...r.commits };
  for (const id of mine) {
    const old = commits[id];
    if (!old) continue;
    counter += 1;
    const nid = hash(`${tip}|${old.message}|rebased|${counter}`);
    commits[nid] = {
      id: nid,
      parents: [tip],
      message: old.message,
      files: { ...(commits[tip]?.files ?? {}), 'app.txt': old.files['app.txt'] ?? '' },
    };
    tip = nid;
  }
  const next: Repo = { ...r, commits, counter, reflog: [...r.reflog, `rebase: onto ${onto}`] };
  if (r.head) next.branches = { ...r.branches, [r.head]: tip };
  else next.detached = tip;
  return next;
}

export function reset(r: Repo, to: string, mode: 'soft' | 'hard' = 'hard'): Repo {
  const target = to === 'HEAD~' ? (r.commits[headCommit(r)]?.parents[0] ?? '') : (r.branches[to] ?? to);
  if (!r.commits[target]) throw new Error(`unknown commit "${to}"`);
  const next = move(r, target, `${target} HEAD@{0}: reset: moving to ${to} (${mode})`);
  return next;
}

/** Undo by creating a new commit that reverts the change of `id` (the original commit stays in history). */
export function revert(r: Repo, id: string): Repo {
  const c = r.commits[id];
  if (!c) throw new Error(`unknown commit "${id}"`);
  const parent = c.parents[0] ?? '';
  const before = r.commits[parent]?.files['app.txt'] ?? '';
  return commit(r, `Revert "${c.message}"`, before);
}

/** Commits reachable from HEAD, newest first, for the log. */
export function log(r: Repo): Commit[] {
  const out: Commit[] = [];
  const seen = new Set<string>();
  const stack = [headCommit(r)];
  while (stack.length) {
    const id = stack.pop() as string;
    if (!id || seen.has(id) || !r.commits[id]) continue;
    seen.add(id);
    out.push(r.commits[id] as Commit);
    stack.push(...(r.commits[id]?.parents ?? []));
  }
  return out;
}
