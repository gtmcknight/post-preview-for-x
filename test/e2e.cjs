// End-to-end: loads the extension in Chromium against a mock x.com post box that behaves like X's (read live
// 2026-11-30): attachments > tiles (role=group, Edit then Remove buttons), a 2x2 grid built column by column for
// 2 to 4 photos and a ScrollSnap-List strip for more, React-style props on the tiles (media list, onRemoveMedia,
// onEditMedia), and a file picker that appends what it is given. ?fibers=0 drops the props (the fallback path).
// Run: PW=<path to playwright> node test/e2e.cjs [outDir]
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium } = require(process.env.PW || 'playwright');

const EXT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(EXT, '.shots'));
fs.mkdirSync(OUT, { recursive: true });

const THEMES = {
  dark: { bg: '#000000', text: '#e7e9ea', line: '#2f3336', edge: 'rgb(47, 51, 54)' },
  dim: { bg: '#15202b', text: '#f7f9f9', line: '#38444d', edge: 'rgb(56, 68, 77)' },
  light: { bg: '#ffffff', text: '#0f1419', line: '#eff3f4', edge: 'rgb(207, 217, 222)' },
};

// X's post box in miniature. One media list per post; the toolbar's file picker adds to post 0.
const MOCK = `
const S = window.__x = { posts: [], edits: [], next: 1 };
const fibers = !location.search.includes('fibers=0');
function props(el, chain) { if (!fibers) return; let f = null; for (const p of chain.slice().reverse()) f = { memoizedProps: p, return: f }; el.__reactFiber$mock = f; }
function tile(post, m) {
  const g = document.createElement('div');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', 'Media');
  g.innerHTML = '<div class="pic"><img src="' + m.originalMediaFile.url + '"></div><div class="box"><button aria-label="Edit media">E</button></div><button aria-label="Remove media">x</button>';
  g.querySelector('[aria-label="Edit media"]').onclick = () => S.edits.push(m.originalMediaFile.name);
  g.querySelector('[aria-label="Remove media"]').onclick = () => remove(post, m.id);
  const list = { media: S.posts[post].slice(), onRemoveMedia: (id) => () => remove(post, id), onEditMedia: (id) => () => S.edits.push(S.posts[post].find((x) => x.id === id).originalMediaFile.name), getDraggableIndex: undefined };
  props(g, [{ mediaItem: m, role: 'group' }, list]);
  return g;
}
function render(post) {
  const host = document.querySelector('.eds[data-post="' + post + '"]');
  const media = S.posts[post] || [];
  let att = host.querySelector('[data-testid=attachments]');
  if (!media.length) { if (att) att.remove(); return; }
  if (!att) { att = document.createElement('div'); att.dataset.testid = 'attachments'; host.append(att); }
  const area = document.createElement('div');
  if (media.length > 4) {
    area.innerHTML = '<div style="overflow:hidden"><nav><div data-testid="ScrollSnap-List" role="tablist" style="display:flex;gap:8px;overflow:hidden"></div></nav></div>';
    const list = area.querySelector('[data-testid=ScrollSnap-List]');
    media.forEach((m) => { const t = tile(post, m); t.style.cssText = 'flex:none;width:250px;height:290px'; list.append(t); });
  } else {
    // column by column, like X's _renderColumnWithIndices: 2 = [0][1], 3 = [0][1,2], 4 = [0,2][1,3]
    const cols = media.length === 2 ? [[0], [1]] : media.length === 3 ? [[0], [1, 2]] : media.length === 4 ? [[0, 2], [1, 3]] : [[0]];
    area.style.cssText = 'display:flex;gap:12px;height:290px';
    for (const col of cols) {
      const c = document.createElement('div');
      c.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:12px';
      for (const k of col) { const t = tile(post, media[k]); t.style.cssText = 'flex:1;overflow:hidden'; c.append(t); }
      area.append(c);
    }
  }
  const tags = document.createElement('div');
  tags.className = 'tags';
  tags.textContent = 'Tag people';
  att.replaceChildren(area, tags);
}
function remove(post, id) { S.posts[post] = S.posts[post].filter((m) => m.id !== id); render(post); }
window.__add = async (post, files) => {
  S.posts[post] = S.posts[post] || [];
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode();
    S.posts[post].push({ id: S.next++, originalMediaFile: { name: file.name, url, width: img.naturalWidth, height: img.naturalHeight, isImage: true }, mediaMetadata: {} });
  }
  render(post);
};
document.querySelector('input[type=file]').addEventListener('change', (e) => window.__add(0, [...e.target.files]));
`;

function page(theme, posts) {
  const t = THEMES[theme];
  const post = (k) => `<div class="row"><div class="avatar"></div><div class="eds" data-post="${k}">
    <div data-testid="tweetTextarea_${k}" contenteditable="true" role="textbox" class="ed"></div></div></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>X</title><style>
    body{margin:0;background:${t.bg};color:${t.text};font:15px/20px -apple-system,sans-serif}
    main{width:600px;margin:0 auto;border-left:1px solid ${t.line};border-right:1px solid ${t.line};min-height:100vh}
    .cmp{padding:12px 16px 0;border-bottom:1px solid ${t.line}}
    .row{display:flex;gap:12px;margin-bottom:12px}.avatar{width:40px;height:40px;border-radius:50%;background:#536471;flex:none}
    .eds{flex:1;min-width:0}.ed{min-height:56px;font-size:20px;line-height:28px;padding:8px 0;outline:none}
    [role=group]{position:relative;border-radius:16px;overflow:hidden}[role=group] img{width:100%;height:100%;object-fit:cover;display:block}
    [role=group] .box{position:absolute;left:8px;top:8px}[role=group]>button{position:absolute;right:8px;top:8px}
    .tags{color:rgb(113,118,123);font-size:13px;margin-top:8px}
    .toolbar{display:flex;align-items:center;gap:16px;height:48px;padding-left:52px}.ic{width:20px;height:20px;border-radius:4px;background:rgb(29,155,240);opacity:.6}
    .post{margin-left:auto;height:36px;padding:0 16px;border-radius:9999px;border:0;background:${t.text};color:${t.bg};font-weight:700}
    article{display:block;margin:24px 16px}
  </style></head><body><main data-testid="primaryColumn"><div class="cmp">${Array.from({ length: posts }, (_, k) => post(k)).join('')}
    <div data-testid="toolBar" class="toolbar"><input type="file" data-testid="fileInput" multiple hidden><span class="ic"></span><button data-testid="tweetButtonInline" class="post">Post</button></div></div>
    <article data-testid="tweet"><p>a posted tweet</p><div class="feed" data-post="feed"></div></article></main><script>${MOCK}</script></body></html>`;
}

(async () => {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xpp-'));
  const ctx = await chromium.launchPersistentContext(userDir, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1383, height: 968 },
    deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--mute-audio'],
  });
  const errors = [];
  await ctx.route('https://x.com/**', (route) => {
    const q = new URL(route.request().url()).searchParams;
    return route.fulfill({ contentType: 'text/html', body: page(q.get('theme') || 'dark', Number(q.get('posts') || 1)) });
  });
  const pass = [];
  const ok = (name) => {
    pass.push(name);
    console.log('ok -', name);
  };
  async function open(url) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${url}: ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && errors.push(`${url}: ${m.text()}`));
    await p.goto(url);
    return p;
  }
  // Photos named a, b, c... of the given sizes, through the post box's file picker (or straight to post k).
  const attach = (p, sizes, post = 0) => p.evaluate(async ({ sizes, post }) => {
    const files = await Promise.all(sizes.map(([w, h], k) => new Promise((done) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.fillStyle = ['#808080', '#c0c0c0', '#a04040', '#4060a0', '#40a060'][k % 5];
      x.fillRect(0, 0, w, h - 24); // a see-through band at the foot, like the minesweeper seams
      c.toBlob((b) => done(new File([b], String.fromCharCode(97 + k) + '.png', { type: 'image/png' })), 'image/png');
    })));
    if (post === 'feed') {
      const att = document.createElement('div');
      att.dataset.testid = 'attachments';
      att.innerHTML = files.map((f) => `<div role="group"><img src="${URL.createObjectURL(f)}"><button>x</button></div>`).join('');
      document.querySelector('.feed').append(att);
      return;
    }
    if (post > 0) return window.__add(post, files);
    const input = document.querySelector('input[type=file]');
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, { sizes, post });
  const names = (p) => p.evaluate(() => (window.__x.posts[0] || []).map((m) => m.originalMediaFile.name.replace('.png', '')).join(''));
  const shown = (p) => p.evaluate(() => {
    const url2name = new Map((window.__x.posts[0] || []).map((m) => [m.originalMediaFile.url, m.originalMediaFile.name.replace('.png', '')]));
    return [...document.querySelectorAll('.xpp-card img')].map((i) => url2name.get(i.src) || '?').join('');
  });
  const measure = (p, k = 0) => p.evaluate((k) => {
    const pv = document.querySelectorAll('.xpp')[k];
    if (!pv) return null;
    const att = pv.nextElementSibling;
    const row = pv.querySelector('.xpp-row').getBoundingClientRect();
    const r = [...pv.querySelectorAll('.xpp-card')].map((c) => c.getBoundingClientRect());
    const card = pv.querySelector('.xpp-card');
    return {
      before: att.dataset.testid,
      label: pv.querySelector('.xpp-label span').textContent,
      hint: pv.querySelector('.xpp-hint')?.textContent || null,
      width: att.getBoundingClientRect().width,
      xTiles: att.firstElementChild.getBoundingClientRect().height,
      tags: att.querySelector('.tags').getBoundingClientRect().height,
      height: row.height,
      widths: r.map((b) => b.width),
      gaps: r.slice(1).map((b, i) => b.left - r[i].right),
      edge: getComputedStyle(card).borderTopColor,
      radius: getComputedStyle(card).borderTopLeftRadius,
      behind: getComputedStyle(card).backgroundColor,
    };
  }, k);
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.6, `${msg}: ${a} vs ${b}`);
  const settle = (p) => p.waitForFunction(() => !document.querySelector('.xpp[data-busy]'), null, { timeout: 10000 });

  // 1. Seven tall cards (the minesweeper board): the preview takes the tiles' place at X's tallest row.
  let p = await open('https://x.com/home');
  await attach(p, Array(7).fill([214, 2046]));
  await p.waitForSelector('.xpp-card');
  let m = await measure(p);
  assert.deepStrictEqual([m.before, m.label, m.hint], ['attachments', 'How it shows on x.com', 'Drag to reorder']);
  assert.strictEqual(m.width, 516);
  assert.strictEqual(m.xTiles, 0, "X's cropped tiles step aside");
  assert.ok(m.tags > 0, 'Tag people stays');
  near(m.height, 516 * 1.24446, 'row height is 124.446% of the width');
  m.widths.forEach((w) => near(w, (m.height * 214) / 2046, 'card keeps its shape'));
  m.gaps.forEach((g) => near(g, 4, 'gap'));
  assert.deepStrictEqual([m.edge, m.radius, m.behind], [THEMES.dark.edge, '8px', 'rgba(0, 0, 0, 0)']);
  await p.hover('.xpp-card:nth-child(2)');
  await p.waitForTimeout(250);
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'seven-dark.png') });
  ok("seven tall cards replace X's tiles: full height, own shape, 4px gaps, X edges");

  // 2. Edit and remove press X's own, for the right photo.
  await p.click('.xpp-card:nth-child(3) [data-act=edit]');
  assert.deepStrictEqual(await p.evaluate(() => window.__x.edits), ['c.png']);
  await p.click('.xpp-card:nth-child(2) [data-act=remove]');
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 6);
  assert.strictEqual(await names(p), 'acdefg');
  assert.strictEqual(await shown(p), 'acdefg');
  ok('edit and remove act on the right photo');
  await p.close();

  // 3. Two to four photos: X's grid is built column by column, the preview still reads X's order.
  for (const fibers of [true, false]) {
    p = await open('https://x.com/home' + (fibers ? '' : '?fibers=0'));
    await attach(p, [[800, 1000], [1000, 1000], [1600, 900], [600, 1000]]);
    await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 4);
    assert.strictEqual(await shown(p), 'abcd', fibers ? "X's order from its props" : "X's order from the page");
    m = await measure(p);
    near(m.widths[2] / m.height, 1.17647, 'the wide photo crops like X');
    if (!fibers) {
      await p.click('.xpp-card:nth-child(4) [data-act=edit]');
      assert.deepStrictEqual(await p.evaluate(() => window.__x.edits), ['d.png'], 'without props, X’s own Edit button');
    }
    await p.close();
  }
  ok("2 to 4 photos: X's grid order read right, with and without X's props");

  // 4. Drag to reorder: X re-adds the moved photos in the new order (the same files).
  p = await open('https://x.com/home');
  await attach(p, [[800, 1000], [1000, 1000], [800, 1000], [1000, 1000]]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 4);
  const box = async (k) => p.locator(`.xpp-card:nth-child(${k})`).boundingBox();
  let a = await box(1);
  let c = await box(3);
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  for (let x = a.x + a.width / 2; x <= c.x + c.width * 0.8; x += 20) await p.mouse.move(x, a.y + a.height / 2);
  await p.mouse.up();
  await p.waitForFunction(() => document.querySelector('.xpp[data-busy]') || window.__x.posts[0].length === 4, null, { timeout: 2000 });
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name[0]).join('') === 'bcad', null, { timeout: 8000 });
  await p.waitForFunction(() => {
    const url2name = new Map(window.__x.posts[0].map((m) => [m.originalMediaFile.url, m.originalMediaFile.name[0]]));
    return [...document.querySelectorAll('.xpp-card img')].map((i) => url2name.get(i.src) || '?').join('') === 'bcad';
  }, null, { timeout: 8000 });
  assert.strictEqual(await p.locator('.xpp').count(), 1, 'one preview, held through the move');
  const same = await p.evaluate(async () => {
    const sizes = await Promise.all(window.__x.posts[0].map(async (m) => (await (await fetch(m.originalMediaFile.url)).blob()).size));
    return sizes.every((s) => s > 0);
  });
  assert.ok(same, 'the re-added photos are real files');
  // Keyboard: Shift+Left moves the focused photo one place.
  await p.focus('.xpp-card:nth-child(4)');
  await p.keyboard.press('Shift+ArrowLeft');
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name[0]).join('') === 'bcda', null, { timeout: 8000 });
  await p.waitForFunction(() => document.activeElement && document.activeElement.classList.contains('xpp-card'), null, { timeout: 4000 });
  ok('drag and Shift+arrows reorder, through X’s own file picker');

  await p.close();

  // 5. Two squares fill the width; one photo hands the post box back to X.
  p = await open('https://x.com/home');
  await attach(p, [[1000, 1000], [1000, 1000]]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 2);
  m = await measure(p);
  near(m.height, 516 * 0.5 - 2, 'two squares');
  await p.click('.xpp-card:nth-child(1) [data-act=remove]');
  await p.waitForFunction(() => !document.querySelector('.xpp'));
  const back = await p.evaluate(() => { const att = document.querySelector('[data-testid=attachments]'); return { flag: att.dataset.xpp || null, h: att.firstElementChild.getBoundingClientRect().height }; });
  assert.deepStrictEqual([back.flag, back.h > 100], [null, true], "one photo: X's own tile is back");
  await p.close();
  ok("two squares fill the width; one photo gets X's own tile back");

  // 6. A thread gets a row per post (no reordering there); photos inside a posted tweet get nothing.
  p = await open('https://x.com/home?posts=2');
  await attach(p, [[800, 1000], [800, 1000], [800, 1000]], 0);
  await attach(p, Array(5).fill([1000, 1000]), 1);
  await attach(p, [[800, 1000], [800, 1000]], 'feed');
  await p.waitForFunction(() => document.querySelectorAll('.xpp').length === 2);
  await p.waitForTimeout(400);
  const [r0, r1] = [await measure(p, 0), await measure(p, 1)];
  assert.deepStrictEqual([r0.widths.length, r1.widths.length, r0.hint, r1.hint], [3, 5, null, null]);
  near(r1.height, 516 * 0.68, 'squares row in the second post');
  assert.strictEqual(await p.locator('article .xpp').count(), 0, 'nothing inside a posted tweet');
  await p.close();
  ok('a thread: one row per post; nothing inside a posted tweet');

  // 7. Light and dim: X's photo edge for each.
  for (const theme of ['light', 'dim']) {
    p = await open(`https://x.com/home?theme=${theme}`);
    await attach(p, Array(7).fill([214, 2046]));
    await p.waitForSelector('.xpp-card');
    await p.waitForFunction((edge) => getComputedStyle(document.querySelector('.xpp-card')).borderTopColor === edge, THEMES[theme].edge, { timeout: 4000 });
    await p.locator('.cmp').screenshot({ path: path.join(OUT, `seven-${theme}.png`) });
    await p.close();
  }
  ok("light and dim: X's photo edge for each");

  assert.deepStrictEqual(errors, [], 'no page errors');
  ok('no page errors');
  await ctx.close();
  console.log(`\n${pass.length} checks passed. Screenshots in ${OUT}`);
})().catch((e) => {
  console.error('FAIL:', e.message);
  process.exit(1);
});
