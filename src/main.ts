// Interface: a commit graph drawn as SVG, action buttons that apply Repo commands, status and reflog.
import { applyStatic, detectLang, lang, onLang, setLang, t } from './i18n';
import * as G from './repo';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing #${id}`);
  return node as T;
};

let repo: G.Repo = G.init();
let lastResult = '';
let lastError = false;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Depth of each commit from the root, used as the row of the graph. */
function layout(r: G.Repo): { rows: Map<string, number>; cols: Map<string, number>; order: G.Commit[] } {
  const all = Object.values(r.commits);
  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    const parents = r.commits[id]?.parents ?? [];
    const d = parents.length ? 1 + Math.max(...parents.map(depthOf)) : 0;
    depth.set(id, d);
    return d;
  };
  all.forEach((c) => depthOf(c.id));
  const order = [...all].sort((a, b) => (depth.get(b.id) ?? 0) - (depth.get(a.id) ?? 0));
  // Column: a commit continues its first parent's lane when that lane is free, otherwise it opens a new one.
  const cols = new Map<string, number>();
  const claimed = new Set<string>();
  let next = 0;
  for (const c of [...all].sort((a, b) => (depth.get(a.id) ?? 0) - (depth.get(b.id) ?? 0))) {
    const parent = c.parents[0];
    if (parent !== undefined && !claimed.has(parent) && cols.has(parent)) {
      cols.set(c.id, cols.get(parent) ?? 0);
      claimed.add(parent);
    } else {
      cols.set(c.id, next++);
    }
  }
  return { rows: depth, cols, order };
}

function labelsFor(r: G.Repo, id: string): string[] {
  const out = Object.entries(r.branches)
    .filter(([, c]) => c === id)
    .map(([b]) => (r.head === b ? `HEAD → ${b}` : b));
  if (r.detached === id) out.push('HEAD');
  return out;
}

function drawGraph(): void {
  const svg = $('graph');
  svg.replaceChildren();
  const { rows, cols, order } = layout(repo);
  const X = (c: number): number => 40 + c * 90;
  const Y = (d: number): number => 30 + d * 60;
  const pos = new Map<string, [number, number]>();
  for (const c of order) pos.set(c.id, [X(cols.get(c.id) ?? 0), Y(rows.get(c.id) ?? 0)]);
  const maxD = Math.max(0, ...[...rows.values()]);
  const maxC = Math.max(0, ...[...cols.values()]);
  svg.setAttribute('viewBox', `0 0 ${Math.max(520, X(maxC) + 320)} ${Math.max(340, Y(maxD) + 50)}`);
  const line = (x1: number, y1: number, x2: number, y2: number): void => {
    const l = document.createElementNS(SVG_NS, 'line');
    l.setAttribute('x1', String(x1));
    l.setAttribute('y1', String(y1));
    l.setAttribute('x2', String(x2));
    l.setAttribute('y2', String(y2));
    l.setAttribute('class', 'edge');
    svg.append(l);
  };
  for (const c of order) {
    const [x, y] = pos.get(c.id) ?? [0, 0];
    for (const p of c.parents) {
      const [px, py] = pos.get(p) ?? [x, y];
      line(x, y, px, py);
    }
  }
  const head = G.headCommit(repo);
  for (const c of order) {
    const [x, y] = pos.get(c.id) ?? [0, 0];
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', c.id === head ? 'node head' : 'node');
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', String(x));
    circle.setAttribute('cy', String(y));
    circle.setAttribute('r', '12');
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = `${c.id} ${c.message}`;
    g.append(circle, title);
    const msg = document.createElementNS(SVG_NS, 'text');
    msg.setAttribute('x', String(x + 20));
    msg.setAttribute('y', String(y + 4));
    msg.textContent = `${c.id}  ${c.message}`;
    g.append(msg);
    labelsFor(repo, c.id).forEach((label, i) => {
      const tag = document.createElementNS(SVG_NS, 'text');
      tag.setAttribute('x', String(x + 20));
      tag.setAttribute('y', String(y - 12 - i * 14));
      tag.setAttribute('class', 'tag');
      tag.textContent = label;
      g.append(tag);
    });
    svg.append(g);
  }
}

function branchSelect(id: string, includeCommits: boolean): void {
  const sel = $<HTMLSelectElement>(id);
  sel.replaceChildren();
  for (const b of Object.keys(repo.branches)) {
    const o = document.createElement('option');
    o.value = b;
    o.textContent = b;
    sel.append(o);
  }
  if (includeCommits) {
    for (const c of Object.values(repo.commits)) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.id} ${c.message}`;
      sel.append(o);
    }
  }
}

function render(): void {
  drawGraph();
  const head = repo.head ? t('headOn', { b: repo.head }) : t('headDetached', { c: G.headCommit(repo) });
  $('status').textContent = head;
  $('result').textContent = lastResult;
  $('result').className = lastError ? 'error' : 'ok';
  const rl = $('reflog');
  rl.replaceChildren(
    ...repo.reflog
      .slice()
      .reverse()
      .map((l) => {
        const li = document.createElement('li');
        li.textContent = l;
        return li;
      }),
  );
  branchSelect('branch', true);
  branchSelect('merge-from', false);
  branchSelect('rebase-onto', false);
  branchSelect('reset-to', true);
  branchSelect('revert-id', true);
  $<HTMLInputElement>('content').value = repo.commits[G.headCommit(repo)]?.files['app.txt'] ?? '';
}

function run(label: string, fn: () => G.Repo | G.MergeResult): void {
  try {
    const out = fn();
    if ('kind' in out) {
      if (out.kind === 'up-to-date') lastResult = t('upToDate');
      else if (out.kind === 'fast-forward') {
        repo = out.repo;
        lastResult = t('fastForward');
      } else if (out.kind === 'merge') {
        repo = out.repo;
        lastResult = t('mergeDone');
      } else {
        repo = out.repo;
        lastResult = t('conflict') + '\n' + out.marked;
      }
    } else {
      repo = out;
      lastResult = t('done');
    }
    lastError = false;
  } catch (e) {
    lastResult = t('error') + (e instanceof Error ? e.message : String(e));
    lastError = true;
  }
  void label;
  render();
}

function bind(): void {
  $('commit-go').addEventListener('click', () => {
    const msg = $<HTMLInputElement>('message').value.trim() || 'update';
    const content = $<HTMLInputElement>('content').value;
    run('commit', () => G.commit(repo, msg, content));
  });
  $('branch-go').addEventListener('click', () => {
    const name = $<HTMLInputElement>('branch-name').value.trim();
    run('branch', () => G.createBranch(repo, name));
  });
  $('switch-go').addEventListener('click', () => run('switch', () => G.checkout(repo, $<HTMLSelectElement>('branch').value)));
  $('merge-go').addEventListener('click', () => run('merge', () => G.merge(repo, $<HTMLSelectElement>('merge-from').value)));
  $('rebase-go').addEventListener('click', () => run('rebase', () => G.rebase(repo, $<HTMLSelectElement>('rebase-onto').value)));
  $('reset-go').addEventListener('click', () =>
    run('reset', () => G.reset(repo, $<HTMLSelectElement>('reset-to').value, 'hard')),
  );
  $('revert-go').addEventListener('click', () => run('revert', () => G.revert(repo, $<HTMLSelectElement>('revert-id').value)));
  $('restart').addEventListener('click', () => {
    repo = G.init();
    lastResult = '';
    lastError = false;
    render();
  });
  $('lang').addEventListener('click', () => setLang(lang() === 'en' ? 'fr' : 'en'));
  onLang(() => {
    applyStatic();
    render();
  });
}

function boot(): void {
  setLang(detectLang());
  applyStatic();
  bind();
  render();
  const dlg = $<HTMLDialogElement>('onboard');
  if (!localStorage.getItem('git-universe:onboarded') && typeof dlg.showModal === 'function') {
    dlg.showModal();
    dlg.addEventListener('close', () => {
      try {
        localStorage.setItem('git-universe:onboarded', '1');
      } catch {
        // ignore blocked storage
      }
    });
  }
  document.body.dataset['ready'] = 'true';
}

boot();
