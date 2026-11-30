// node --test test/carousel.test.cjs
// Every case below is a real post as x.com drew it on 2026-11-30 (desktop Chrome, read from the post's own
// media props and the row's padding-bottom and aspect-ratio styles). 28 live posts matched; these cover each branch.
const test = require('node:test');
const assert = require('node:assert');
require('../src/carousel.js');
const C = globalThis.X_CAROUSEL;

const many = (a, n) => Array(n).fill(a);
const LIVE = [
  ['18 tall CD spines (davidpukhaa)', many(1 / 14, 18), '124.446%'],
  ['20 tall swatches (taybotfyi)', many(214 / 2046, 20), '124.446%'],
  ['20 squares', many(1, 20), '68%'],
  ['10 frames at 16:9', many(16 / 9, 10), '68%'],
  ['2 squares', [1, 1], 'calc(50% - 2px)'],
  ['2 at 7:8', [0.875, 0.875], 'calc(57.1429% - 2.286px)'],
  ['2 at 4:5', [0.8, 0.8], 'calc(62.5% - 2.5px)'],
  ['a wide photo and a 9:16 video', [1.513333, 0.5625], 'calc(48.1734% - 1.927px)'],
  ['4 at 4:5: the row peeks', many(0.8, 4), 'calc(74.8503% - 2.994px)'],
  ['8 at 1055x1491', many(1055 / 1491, 8), 'calc(84.627% - 3.385px)'],
  ['10 at 0.64', many(0.64, 10), 'calc(93.5629% - 3.743px)'],
  ['20 GIFs at 0.717', many(0.716981, 20), 'calc(83.5172% - 3.341px)'],
];

for (const [name, aspects, pb] of LIVE) {
  test(`matches x.com: ${name}`, () => assert.strictEqual(C.layout(aspects).paddingBottom, pb));
}

test('matches x.com: a quoted post with 11 tall photos (compact)', () => {
  assert.strictEqual(C.layout(many(0.075195, 11), { compact: true }).paddingBottom, '66%');
});

test('wide photos are held at 0.8 of the width: 16:9 shows at 1.17647', () => {
  const l = C.layout(many(16 / 9, 10));
  assert.ok(Math.abs(l.items[0] - 1.17647) < 1e-5);
});

test('the 7-card minesweeper board: full height, no swipe, each card its own shape', () => {
  const a = 214 / 2046;
  const s = C.sized(many(a, 7), 566);
  assert.strictEqual(s.paddingBottom, '124.446%');
  assert.strictEqual(s.overflows, false);
  assert.ok(Math.abs(s.height - 704.36) < 0.01);
  assert.ok(s.widths.every((w) => Math.abs(w - 704.36 * a) < 0.01));
  assert.ok(s.widths.reduce((x, y) => x + y, 0) + 6 * s.gap < 566);
});

test('unknown shapes count as squares', () => {
  assert.deepStrictEqual(C.layout([null, 1]).items, [1, 1]);
});
