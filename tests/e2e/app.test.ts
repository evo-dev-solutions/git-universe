import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import type { Server } from 'node:http';
import { launch, startServer } from './harness';

let server: Server;
let base: string;
let browser: Browser;

before(async () => {
  const s = await startServer();
  server = s.server;
  base = s.url;
  browser = await launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(query = ''): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => localStorage.setItem('git-universe:onboarded', '1'));
  await page.goto(base + query);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 15000 });
  return { page, errors };
}

test('boots on a repository with one commit and no errors', async () => {
  const { page, errors } = await open();
  assert.equal(await page.locator('#graph .node').count(), 1);
  assert.match((await page.textContent('#status')) ?? '', /main/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('commit, branch and fast-forward merge in the browser', async () => {
  const { page } = await open();
  await page.fill('#content', 'changed\n');
  await page.click('#commit-go');
  await page.fill('#branch-name', 'feature');
  await page.click('#branch-go');
  await page.selectOption('#branch', 'feature');
  await page.click('#switch-go');
  await page.fill('#content', 'feature line\n');
  await page.click('#commit-go');
  await page.selectOption('#branch', 'main');
  await page.click('#switch-go');
  await page.selectOption('#merge-from', 'feature');
  await page.click('#merge-go');
  assert.match((await page.textContent('#result')) ?? '', /Fast-forward/);
  assert.equal(await page.locator('#graph .node').count(), 3);
  await page.close();
});

test('a conflicting merge shows the markers', async () => {
  const { page } = await open();
  await page.fill('#branch-name', 'other');
  await page.click('#branch-go');
  await page.fill('#content', 'from main\n');
  await page.click('#commit-go');
  await page.selectOption('#branch', 'other');
  await page.click('#switch-go');
  await page.fill('#content', 'from other\n');
  await page.click('#commit-go');
  await page.selectOption('#branch', 'main');
  await page.click('#switch-go');
  await page.selectOption('#merge-from', 'other');
  await page.click('#merge-go');
  assert.match((await page.textContent('#result')) ?? '', /<<<<<<< HEAD/);
  await page.close();
});

test('the French switch translates the page and persists', async () => {
  const { page } = await open();
  await page.click('#lang');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  assert.match((await page.textContent('#s-reflog')) ?? '', /Reflog/);
  await page.reload();
  await page.waitForSelector('body[data-ready="true"]');
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  await page.close();
});
