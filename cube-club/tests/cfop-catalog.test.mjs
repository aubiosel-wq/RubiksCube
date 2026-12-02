import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Cube, invertMoves, parseMoves, turnStickers } from '../dist/cube.js';
import { catalogColors, catalogGoalReached, prepareCatalog } from '../dist/catalog-data.js';
import { ollCatalog } from '../dist/oll-catalog.js';
import { pllCatalog } from '../dist/pll-catalog.js';
import { faceletsToStickers, parseFacelets, SOLVED_FACELETS, stickersToFacelets } from '../dist/solver.js';

const libraries = { oll: prepareCatalog(ollCatalog, 'oll'), pll: prepareCatalog(pllCatalog, 'pll') };

function ollKey(corners, edges) {
  return Array.from({ length: 4 }, (_, offset) =>
    corners.map((_, index) => corners[(index + offset) % 4]).join('') +
    edges.map((_, index) => edges[(index + offset) % 4]).join(''))
    .sort()[0];
}

function pllKey(corners, edges) {
  const keys = [];
  for (let position = 0; position < 4; position += 1) {
    for (let piece = 0; piece < 4; piece += 1) {
      // U turns rotate destination slots. Starting with U turns also cycles the piece IDs.
      const rotate = (order) => order.map((_, index) => (order[(index + position) % 4] + piece) % 4).join('');
      keys.push(rotate(corners) + rotate(edges));
    }
  }
  return keys.sort()[0];
}

function perms(values) {
  if (values.length === 0) return [[]];
  return values.flatMap((value, index) => perms(values.filter((_, other) => index !== other))
    .map((tail) => [value, ...tail]));
}

function parity(values) {
  return values.reduce((count, value, index) => count + values.slice(index + 1).filter((other) => other < value).length, 0) % 2;
}

test('the 57 OLL numbers cover every non-skip orientation orbit exactly once', () => {
  assert.deepEqual(libraries.oll.map(({ number }) => number), Array.from({ length: 57 }, (_, i) => i + 1));
  const expected = new Set();
  for (let co = 0; co < 27; co += 1) {
    const a = co % 3;
    const b = Math.floor(co / 3) % 3;
    const c = Math.floor(co / 9);
    for (let eo = 0; eo < 8; eo += 1) {
      const x = eo & 1;
      const y = (eo >> 1) & 1;
      const z = (eo >> 2) & 1;
      expected.add(ollKey([a, b, c, (9 - a - b - c) % 3], [x, y, z, x ^ y ^ z]));
    }
  }
  expected.delete('00000000');
  assert.equal(expected.size, 57);
  const actual = new Set(libraries.oll.map(({ facelets }) => {
    const { co, eo } = parseFacelets(facelets);
    return ollKey([...co.slice(0, 4)], [...eo.slice(0, 4)]);
  }));
  assert.deepEqual(actual, expected);
});

test('the 21 named PLL cases cover every non-skip permutation orbit including AUF', () => {
  assert.deepEqual(libraries.pll.map(({ id }) => id).sort(), 'aa ab e f ga gb gc gd h ja jb na nb ra rb t ua ub v y z'.split(' '));
  const expected = new Set();
  const permutations = perms([0, 1, 2, 3]);
  for (const corners of permutations) {
    for (const edges of permutations) if (parity(corners) === parity(edges)) expected.add(pllKey(corners, edges));
  }
  expected.delete(pllKey([0, 1, 2, 3], [0, 1, 2, 3]));
  assert.equal(expected.size, 21);
  const actual = new Set(libraries.pll.map(({ facelets }) => {
    const { cp, ep } = parseFacelets(facelets);
    return pllKey([...cp.slice(0, 4)], [...ep.slice(0, 4)]);
  }));
  assert.deepEqual(actual, expected);
});

test('wide, middle, and whole-cube turns follow their conventional directions', () => {
  assert.deepEqual(parseMoves("Rw U2′ l' M x2"), ['r', 'U2', "l'", 'M', 'x2']);
  const state = turnStickers(faceletsToStickers(SOLVED_FACELETS, catalogColors), "R' U F2 L D' B");
  const geometry = (moves) => turnStickers(state, moves).map(({ position, normal, color }) => `${position}/${normal}/${color}`).sort();
  for (const [move, reference] of Object.entries({
    r: "R M'", l: 'L M', u: "U E'", d: 'D E', f: 'F S', b: "B S'",
    x: "R M' L'", y: "U E' D'", z: "F S B'",
  })) assert.deepEqual(geometry(move), geometry(reference), `${move} direction`);
  const x = turnStickers(faceletsToStickers(SOLVED_FACELETS, catalogColors), 'x');
  const backCenter = x.find(({ position }) => position.join() === '0,0,-1');
  assert.equal(backCenter.color, 'yellow', 'x moves the top center to the back');
});

const originalRaf = globalThis.requestAnimationFrame;
const originalMatchMedia = globalThis.matchMedia;
let time = 0;
before(() => {
  globalThis.requestAnimationFrame = (render) => queueMicrotask(() => render(time += 90));
  globalThis.matchMedia = () => ({ matches: false });
});
after(() => {
  if (originalRaf) globalThis.requestAnimationFrame = originalRaf;
  else delete globalThis.requestAnimationFrame;
  if (originalMatchMedia) globalThis.matchMedia = originalMatchMedia;
  else delete globalThis.matchMedia;
});

function renderProbe() {
  let frames = 0;
  const coordinates = (...args) => {
    if (args.some((value) => !Number.isFinite(value))) throw new Error('Non-finite projected coordinate');
  };
  const gradient = { addColorStop(offset) { coordinates(offset); } };
  const context = new Proxy({
    clearRect() { frames += 1; },
    createLinearGradient(...points) { coordinates(...points); return gradient; },
    createRadialGradient(...points) { coordinates(...points); return gradient; },
  }, { get(target, method) { return target[method] || coordinates; } });
  const canvas = { getContext: () => context, getBoundingClientRect: () => ({ width: 320, height: 260 }) };
  return { canvas, frames: () => frames };
}

for (const [kind, entries] of Object.entries(libraries)) {
  for (const { name, facelets, moves } of entries) {
    test(`${name}: displayed start and animated formula reach the ${kind.toUpperCase()} goal`, async () => {
      const { canvas, frames } = renderProbe();
      const cube = new Cube(canvas, { interactive: false });
      cube.loadStickers(faceletsToStickers(facelets, catalogColors), { orientation: 'yellowUp' });
      const start = parseFacelets(facelets);
      assert.equal(stickersToFacelets(cube.getStickers()), facelets);
      assert.equal(catalogGoalReached(cube.getStickers(), kind), false);
      assert.ok(start.cp.slice(4).every((id, offset) => id === offset + 4));
      assert.ok(start.ep.slice(4).every((id, offset) => id === offset + 4));
      assert.ok(start.co.slice(4).every((twist) => twist === 0));
      assert.ok(start.eo.slice(4).every((flip) => flip === 0));
      if (kind === 'pll') assert.ok(facelets.startsWith('UUUUUUUUU'));
      const firstFrame = frames();
      assert.equal(await cube.play(moves, { duration: 200 }), true);
      assert.ok(frames() >= firstFrame + 4 * moves.length, 'rendered intermediate and committed 3D frames');
      assert.equal(catalogGoalReached(cube.getStickers(), kind), true);
      assert.equal(cube.isSolved(), kind === 'pll');
      assert.equal(await cube.play(invertMoves(moves), { duration: 0 }), true);
      assert.equal(stickersToFacelets(cube.getStickers()), facelets, 'reverse playback restores the card state');
      cube.dispose();
    });
  }
}
