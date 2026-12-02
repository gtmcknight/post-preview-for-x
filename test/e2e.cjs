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
const S = window.__x = { posts: [], edits: [], next: 1, ids: {}, toasts: [] };
const fibers = !location.search.includes('fibers=0');
const slow = location.search.includes('slow=1');
function props(el, chain) { if (!fibers) return; let f = null; for (const p of chain.slice().reverse()) f = { memoizedProps: p, return: f }; el.__reactFiber$mock = f; }
function tile(post, m) {
  const g = document.createElement('div');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', 'Media');
  const pic = m.originalMediaFile.isVideo ? '<video muted src="' + m.originalMediaFile.url + '"></video>' : '<img src="' + m.originalMediaFile.url + '">';
  g.innerHTML = '<div class="pic">' + pic + '</div><div class="box"><button aria-label="Edit media">E</button></div><button aria-label="Remove media">x</button>';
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
const isGV = (f) => f.type === 'image/gif' || f.type.startsWith('video/');
// X's page store, as its description editor uses it: rweb/mediaUpload/UPDATE_MEDIA sets a media item's metadata
const store = { getState: () => ({}), dispatch: (a) => {
  if (a && a.type === 'rweb/mediaUpload/UPDATE_MEDIA') for (const post of Object.keys(S.posts)) {
    const m = (S.posts[post] || []).find((x) => x.id === a.payload.id);
    if (m) { m.mediaMetadata = a.payload.mediaMetadata; render(post); }
  }
} };
if (fibers) document.querySelector('.cmp').__reactFiber$mock = { memoizedProps: { className: 'cmp' }, return: { memoizedProps: { store }, return: null } };
window.__add = async (post, files) => {
  S.posts[post] = S.posts[post] || [];
  for (const file of files) {
    const url = URL.createObjectURL(file);
    let w, h;
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video'); v.muted = true; v.src = url;
      await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      w = v.videoWidth; h = v.videoHeight;
    } else { const img = new Image(); img.src = url; await img.decode(); w = img.naturalWidth; h = img.naturalHeight; }
    // like X: the file goes up at once, and its media id comes back (?slow: over ~0.9 s, uploadProgress 0 to 1)
    const uploadId = String(2127000000000000000n + BigInt(S.next * 7919));
    S.ids[uploadId] = file.name;
    const m = { id: S.next++, uploadId, uploading: false, uploadProgress: 1, uploadFailed: false, uploadPromise: Promise.resolve(),
      originalMediaFile: { name: file.name, url, width: w, height: h, type: file.type, isImage: !isGV(file), isGif: file.type === 'image/gif', isVideo: file.type.startsWith('video/') }, mediaMetadata: {} };
    if (slow) {
      Object.assign(m, { uploadId: null, uploading: true, uploadProgress: 0 });
      m.uploadPromise = new Promise((done) => {
        let k = 0;
        const t = setInterval(() => {
          m.uploadProgress = Math.min(1, ++k / 6);
          if (k < 6) return;
          clearInterval(t);
          Object.assign(m, { uploadId, uploading: false });
          done();
        }, 150);
      });
    }
    S.posts[post].push(m);
  }
  render(post);
};
// X's website takes at most 4 GIFs or videos in a post, and says so
document.querySelector('input[type=file]').addEventListener('change', (e) => {
  const files = [...e.target.files];
  const gv = (S.posts[0] || []).filter((m) => !m.originalMediaFile.isImage).length + files.filter(isGV).length;
  if (gv > 4) { S.toasts.push('Please choose up to 4 photos, videos, or GIFs.'); return; }
  window.__add(0, files);
});
// A drop on the post box: X reads it itself, no file picker (read live 2026-12-01), with the same limit
document.querySelector('.cmp').addEventListener('dragover', (e) => e.preventDefault());
document.querySelector('.cmp').addEventListener('drop', (e) => {
  e.preventDefault();
  const files = [...e.dataTransfer.files];
  if (!files.length) return;
  const gv = (S.posts[0] || []).filter((m) => !m.originalMediaFile.isImage).length + files.filter(isGV).length;
  if (gv > 4) { S.toasts.push('Please choose up to 4 photos, videos, or GIFs.'); return; }
  window.__add(0, files);
});
// Post: like x.com, the toolbar's file picker goes while the post is sending (the row redraws), then X sends the
// media ids in its own list's order and empties the post box
document.querySelector('[data-testid=tweetButtonInline]').addEventListener('click', async () => {
  const pick = document.querySelector('[data-testid=fileInput]');
  const spot = pick.nextSibling;
  pick.remove();
  await new Promise((r) => setTimeout(r, 300));
  spot.before(pick);
  const body ={ variables: { tweet_text: '', media: { media_entities: (S.posts[0] || []).map((m) => ({ media_id: m.uploadId, tagged_users: [] })), possibly_sensitive: false } } };
  const res = await fetch('https://x.com/i/api/graphql/mock/CreateTweet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (res.ok) { S.posts[0] = []; render(0); }
});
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
    [data-testid=attachments] [role=group]{position:relative;border-radius:16px;overflow:hidden}[data-testid=attachments] [role=group] img{width:100%;height:100%;object-fit:cover;display:block}
    [role=group] .box{position:absolute;left:8px;top:8px}[role=group]>button{position:absolute;right:8px;top:8px}
    .tags{color:rgb(113,118,123);font-size:13px;margin-top:8px}
    .toolbar{display:flex;align-items:center;gap:16px;height:48px;padding-left:52px}.ic{width:20px;height:20px;border-radius:4px;background:rgb(29,155,240);opacity:.6}
    .post{margin-left:auto;height:36px;padding:0 16px;border-radius:9999px;border:0;background:${t.text};color:${t.bg};font-weight:700}
    article{display:block;margin:24px 16px}
  </style></head><body><main data-testid="primaryColumn"><div class="cmp">${Array.from({ length: posts }, (_, k) => post(k)).join('')}
    <div class="tb-wrap"><div data-testid="toolBar" class="toolbar"><input type="file" data-testid="fileInput" multiple hidden><span class="ic"></span><button data-testid="tweetButtonInline" class="post">Post</button></div></div></div>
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
  const sent = []; // what the post button sent to CreateTweet
  await ctx.route('https://x.com/**', (route) => {
    if (route.request().url().includes('/CreateTweet')) {
      sent.push(JSON.parse(route.request().postData()));
      return route.fulfill({ contentType: 'application/json', body: '{"data":{"create_tweet":{}}}' });
    }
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
  await p.evaluate(() => (window.__x.posts[0][0].mediaMetadata.altText = 'the first photo'));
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
  const altA = await p.evaluate(() => window.__x.posts[0].find((m) => m.originalMediaFile.name === 'a.png').mediaMetadata.altText);
  assert.strictEqual(altA, 'the first photo', 'a moved photo keeps its description');
  assert.strictEqual(await p.locator('.xpp-note').count(), 0, 'nothing to warn about');
  // Keyboard: Shift+Left moves the focused photo one place.
  await p.focus('.xpp-card:nth-child(4)');
  await p.keyboard.press('Shift+ArrowLeft');
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name[0]).join('') === 'bcda', null, { timeout: 8000 });
  await p.waitForFunction(() => document.activeElement && document.activeElement.classList.contains('xpp-card'), null, { timeout: 4000 });
  // Undo puts the last move back
  await p.waitForSelector('.xpp-undo', { timeout: 4000 });
  await p.click('.xpp-undo');
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name[0]).join('') === 'bcad', null, { timeout: 8000 });
  // and Undo again puts the drag back too
  await settle(p);
  await p.click('.xpp-undo');
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name[0]).join('') === 'abcd', null, { timeout: 8000 });
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 4 && !document.querySelector('.xpp-undo:not(.is-out)'), null, { timeout: 8000 });
  ok('drag and Shift+arrows reorder, through X’s own file picker, descriptions kept; Undo steps back one move at a time');

  await p.close();

  // 4b. Fit: photos X would crop say how much (his four tweet screenshots: 916x228, 914x288, 910x272, 902x326), and
  // Fit all pads each to the widest card X shows, in place, keeping the order.
  p = await open('https://x.com/home');
  await attach(p, [[916, 228], [914, 288], [910, 272], [902, 326]]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-fit').length === 4);
  assert.deepStrictEqual(await p.locator('.xpp-fit span').allTextContents(), ['71% cut off', '63% cut off', '65% cut off', '57% cut off']);
  assert.strictEqual(await p.locator('.xpp-fitall').textContent(), 'Fit all');
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'fit-before.png') });
  await p.evaluate(() => {
    window.__row = document.querySelector('.xpp-row');
    window.__x.posts[0][1].mediaMetadata.altText = 'a described photo';
  });
  await p.click('.xpp-fitall');
  await p.waitForFunction(() => window.__x.posts[0].length === 4 && window.__x.posts[0].every((m) => /-fit\.png$/.test(m.originalMediaFile.name)), null, { timeout: 10000 });
  await settle(p);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 4 && !document.querySelector('.xpp-fit'), null, { timeout: 8000 });
  const fitted = await p.evaluate(() => window.__x.posts[0].map((m) => [m.originalMediaFile.name, +(m.originalMediaFile.width / m.originalMediaFile.height).toFixed(3)]));
  assert.deepStrictEqual(fitted.map((f) => f[0]), ['a-fit.png', 'b-fit.png', 'c-fit.png', 'd-fit.png']);
  assert.ok(fitted.every((f) => f[1] <= 1.1765 && f[1] > 1.15), 'each fitted photo is a hair under X\'s widest card: ' + JSON.stringify(fitted));
  await p.waitForSelector('.xpp-undo', { timeout: 4000 });
  const altB = await p.evaluate(() => window.__x.posts[0].map((m) => m.mediaMetadata.altText || '').join('|'));
  assert.strictEqual(altB, '|a described photo||', 'the fitted photo keeps its description');
  assert.strictEqual(await p.locator('.xpp-note').count(), 0);
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'fit-after.png') });
  // Undo: the original files, in place, and the cut-off chips again
  await p.click('.xpp-undo');
  await settle(p);
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name).join() === 'a.png,b.png,c.png,d.png', null, { timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.xpp-fit').length === 4 && !document.querySelector('.xpp-undo'), null, { timeout: 8000 });
  const back4 = await p.evaluate(() => window.__x.posts[0].map((m) => `${m.originalMediaFile.width}x${m.originalMediaFile.height}`).join());
  assert.strictEqual(back4, '916x228,914x288,910x272,902x326', 'Undo brings back the originals');
  assert.ok(await p.evaluate(() => window.__row === document.querySelector('.xpp-row')), 'the row is never redrawn through Fit and Undo (nothing blinks)');
  assert.strictEqual(await p.evaluate(() => window.__x.posts[0][1].mediaMetadata.altText), 'a described photo', 'and Undo gives it back to the original');
  await p.close();
  // Fit one, then another: each Undo steps back one, and Undo stays until there's nothing left to undo
  p = await open('https://x.com/home');
  await attach(p, [[916, 228], [914, 288], [910, 272], [902, 326]]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-fit').length === 4);
  const xNames = () => p.evaluate(() => window.__x.posts[0].map((m) => m.originalMediaFile.name).join());
  const xIs = (v) => p.waitForFunction((v) => window.__x.posts[0].map((m) => m.originalMediaFile.name).join() === v && !document.querySelector('.xpp[data-busy]'), v, { timeout: 10000 });
  await p.click('.xpp-card:nth-child(1) .xpp-fit [data-do=fit]');
  await p.click('.xpp-card:nth-child(2) .xpp-fit [data-do=fit]');
  await xIs('a-fit.png,b-fit.png,c.png,d.png');
  await p.click('.xpp-undo');
  await xIs('a-fit.png,b.png,c.png,d.png');
  assert.strictEqual(await p.locator('.xpp-undo').count(), 1, 'one more step to undo');
  await p.click('.xpp-undo');
  await xIs('a.png,b.png,c.png,d.png');
  await p.waitForFunction(() => !document.querySelector('.xpp-undo:not(.is-out)') && document.querySelectorAll('.xpp-fit').length === 4, null, { timeout: 4000 });
  assert.strictEqual(await xNames(), 'a.png,b.png,c.png,d.png');
  await p.close();
  // one Fit: only that photo changes
  p = await open('https://x.com/home');
  await attach(p, [[1600, 400], [1000, 1000], [800, 1000]]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-fit').length === 1);
  assert.strictEqual(await p.locator('.xpp-fitall').count(), 0, 'Fit all only with two or more cut off');
  await p.click('.xpp-fit [data-do=fit]');
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name).join() === 'a-fit.png,b.png,c.png', null, { timeout: 10000 });
  await settle(p);
  // any other change to the photos ends the Undo
  await p.waitForSelector('.xpp-undo', { timeout: 4000 });
  await p.click('.xpp-card:nth-child(3) [data-act=remove]');
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 2);
  await p.waitForTimeout(300);
  assert.strictEqual(await p.locator('.xpp-undo').count(), 0, 'removing a photo ends the Undo');
  await p.close();
  ok('cut-off photos say how much; Fit and Fit all show them whole, in place, descriptions kept; Undo restores them');

  // 4c. Six GIFs at once. X's website stops at 4 GIFs or videos; the row shows all six in the order picked, X's
  // list never holds more than 4, and the post carries all six media ids in the row's order.
  const FIX = path.join(__dirname, 'fixtures');
  const rowNames = (p) => p.evaluate(() => [...document.querySelectorAll('.xpp-card')].map((c) => (c._want.parked ? c._want.parked.name : ((window.__x.posts[0] || []).find((m) => m.originalMediaFile.url === c._want.key) || { originalMediaFile: { name: '?' } }).originalMediaFile.name)).join());
  p = await open('https://x.com/home');
  await p.setInputFiles('input[type=file]', [1, 2, 3, 4, 5, 6].map((k) => path.join(FIX, `g${k}.gif`)));
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 6 && !document.querySelector('.xpp[data-busy]'), null, { timeout: 20000 });
  assert.strictEqual(await rowNames(p), 'g1.gif,g2.gif,g3.gif,g4.gif,g5.gif,g6.gif');
  assert.ok(await p.evaluate(() => window.__x.posts[0].length <= 4), 'X holds at most 4');
  assert.deepStrictEqual(await p.evaluate(() => window.__x.toasts), [], 'X never says no');
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'six-gifs.png') });
  await p.focus('.xpp-card:nth-child(1)');
  await p.keyboard.press('Shift+ArrowRight');
  await settle(p);
  assert.strictEqual(await rowNames(p), 'g2.gif,g1.gif,g3.gif,g4.gif,g5.gif,g6.gif');
  await p.click('[data-testid=tweetButtonInline]');
  await p.waitForFunction(() => !document.querySelector('.xpp'), null, { timeout: 5000 });
  const postIds = sent.pop().variables.media.media_entities.map((e) => e.media_id);
  assert.strictEqual(await p.evaluate((ids) => ids.map((id) => window.__x.ids[id]).join(), postIds), 'g2.gif,g1.gif,g3.gif,g4.gif,g5.gif,g6.gif');
  await p.close();
  ok('six GIFs: X stops at 4, the row shows all six, and the post carries all six in the row’s order');

  // 4c2. Six GIFs dropped on the post box (X reads a drop itself and turns away more than 4): the same as picked.
  const gifs = [1, 2, 3, 4, 5, 6].map((k) => ({ name: `g${k}.gif`, b64: fs.readFileSync(path.join(FIX, `g${k}.gif`)).toString('base64') }));
  const drop = (p, files) => p.evaluate((files) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(new File([Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0))], f.name, { type: 'image/gif' }));
    const ed = document.querySelector('[data-testid=tweetTextarea_0]');
    for (const t of ['dragenter', 'dragover', 'drop']) ed.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, files);
  p = await open('https://x.com/home');
  await drop(p, gifs);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 6 && !document.querySelector('.xpp[data-busy]'), null, { timeout: 20000 });
  assert.strictEqual(await rowNames(p), 'g1.gif,g2.gif,g3.gif,g4.gif,g5.gif,g6.gif');
  assert.deepStrictEqual(await p.evaluate(() => window.__x.toasts), [], 'X never says no');
  await p.close();
  ok('six GIFs dropped on the post box: taken like six picked, in order, and X never says no');

  // 4c3. While many go up: a card per file from the first second, each with its upload's progress, then the row.
  p = await open('https://x.com/home?slow=1');
  await p.evaluate(() => {
    window.__seen = { cards: 0, up: 0, part: 0, titles: new Set() };
    new MutationObserver(() => {
      const cs = document.querySelectorAll('.xpp-jc');
      window.__seen.cards = Math.max(window.__seen.cards, cs.length);
      for (const c of cs) {
        if (c.dataset.s === 'up') window.__seen.up++;
        const v = parseFloat(c.style.getPropertyValue('--p'));
        if (v > 0 && v < 1) window.__seen.part++;
      }
      const t = document.querySelector('.xpp-title');
      if (t && document.querySelector('.xpp-jrow')) window.__seen.titles.add(t.textContent);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const t0 = Date.now();
  await p.setInputFiles('input[type=file]', [1, 2, 3, 4, 5, 6].map((k) => path.join(FIX, `g${k}.gif`)));
  await p.waitForSelector('.xpp-jrow', { timeout: 3000 });
  const shownIn = Date.now() - t0;
  assert.ok(shownIn < 2000, 'the strip shows within 2 s: ' + shownIn);
  await p.waitForFunction(() => [...document.querySelectorAll('.xpp-jc')].some((c) => c.dataset.s === 'done') && [...document.querySelectorAll('.xpp-jc')].some((c) => c.dataset.s !== 'done'), null, { timeout: 10000 });
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'adding-gifs.png') });
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 6 && !document.querySelector('.xpp-jrow'), null, { timeout: 30000 });
  const seen = await p.evaluate(() => ({ cards: window.__seen.cards, up: window.__seen.up, part: window.__seen.part, titles: [...window.__seen.titles] }));
  assert.strictEqual(seen.cards, 6, 'a card per file');
  assert.ok(seen.up > 0 && seen.part > 0, 'cards show uploads part done: ' + JSON.stringify(seen));
  assert.ok(seen.titles.includes('0 of 6 uploaded') && seen.titles.some((t) => /^[1-5] of 6 uploaded$/.test(t)), 'the count climbs: ' + JSON.stringify(seen.titles));
  assert.strictEqual(await rowNames(p), 'g1.gif,g2.gif,g3.gif,g4.gif,g5.gif,g6.gif');
  await p.close();
  ok('many going up: a card per file within 2 s, each with its progress, the count climbing, then the row');

  // 4d. A video plays in its card, next to a GIF; neither offers Fit.
  p = await open('https://x.com/home');
  await p.setInputFiles('input[type=file]', [path.join(FIX, 'v.mp4'), path.join(FIX, 'g1.gif')]);
  await p.waitForFunction(() => document.querySelectorAll('.xpp-card').length === 2, null, { timeout: 8000 });
  const vid = await p.evaluate(() => ({ video: !!document.querySelector('.xpp-card:first-child video'), fit: document.querySelectorAll('.xpp-fit [data-do]').length }));
  assert.deepStrictEqual(vid, { video: true, fit: 0 });
  await p.close();
  ok('a video plays in its card next to a GIF');

  // 4e. Split: a panorama becomes pieces no wider than X's widest card, in its place; Undo puts it back.
  p = await open('https://x.com/home');
  await attach(p, [[2400, 500], [800, 1000]]);
  await p.waitForSelector('.xpp-fit [data-do=split]');
  await p.click('.xpp-fit [data-do=split]');
  await p.waitForFunction(() => window.__x.posts[0].length > 2 && !document.querySelector('.xpp[data-busy]'), null, { timeout: 10000 });
  const pieces = await p.evaluate(() => window.__x.posts[0].map((m) => [m.originalMediaFile.name, m.originalMediaFile.width, m.originalMediaFile.height]));
  const n = pieces.length - 1;
  assert.deepStrictEqual(pieces.map((x) => x[0]), [...Array.from({ length: n }, (_, i) => `a-${i + 1}of${n}.png`), 'b.png']);
  assert.ok(pieces.slice(0, n).every(([, w, h]) => w / h <= 1.1765 && w / h > 0.9), 'pieces at X’s widest card: ' + JSON.stringify(pieces));
  assert.ok(pieces.slice(0, n).reduce((t, [, w]) => t + w, 0) < 2400, 'the seams are skipped');
  assert.strictEqual(await p.locator('.xpp-card').count(), n + 1);
  await p.locator('.cmp').screenshot({ path: path.join(OUT, 'split.png') });
  await p.click('.xpp-undo');
  await p.waitForFunction(() => window.__x.posts[0].map((m) => m.originalMediaFile.name).join() === 'a.png,b.png' && !document.querySelector('.xpp[data-busy]'), null, { timeout: 10000 });
  assert.strictEqual(await p.locator('.xpp-card').count(), 2);
  await p.close();
  ok('split: a panorama becomes pieces at X’s widest card, seams skipped; Undo puts it back');

  // 4f. A lone panorama: X posts it whole as a thin strip, so a bar over X's own strip offers Split; the pieces
  // then take over as the row. Undo goes back to the strip.
  p = await open('https://x.com/home');
  await attach(p, [[2400, 500]]);
  await p.waitForSelector('.xpp-split', { timeout: 8000 });
  const solo = await p.evaluate(() => ({ title: document.querySelector('.xpp-title').textContent, btn: document.querySelector('.xpp-split').textContent, xTileShown: document.querySelector('[data-testid=attachments]').dataset.xpp !== 'on' }));
  assert.deepStrictEqual(solo, { title: 'Posts as a thin strip', btn: solo.btn, xTileShown: true });
  assert.ok(/^Split into \d+$/.test(solo.btn), solo.btn);
  await p.click('.xpp-split');
  await p.waitForFunction(() => window.__x.posts[0].length > 1 && !document.querySelector('.xpp[data-busy]'), null, { timeout: 10000 });
  const lonePieces = await p.evaluate(() => window.__x.posts[0].map((m) => m.originalMediaFile.name));
  assert.strictEqual(lonePieces.length, Number(solo.btn.match(/\d+/)[0]));
  assert.ok(lonePieces.every((n, i) => n === `a-${i + 1}of${lonePieces.length}.png`), JSON.stringify(lonePieces));
  assert.strictEqual(await p.evaluate(() => document.querySelector('.xpp-title').textContent), 'How it shows on x.com');
  await p.click('.xpp-undo');
  await p.waitForFunction(() => window.__x.posts[0].length === 1 && !document.querySelector('.xpp[data-busy]'), null, { timeout: 10000 });
  await p.waitForSelector('.xpp-split', { timeout: 4000 });
  await p.close();
  ok('a lone panorama: X’s thin strip stays, Split into pieces takes over, Undo goes back');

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
