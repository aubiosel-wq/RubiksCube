import assert from 'node:assert/strict';
import test from 'node:test';
import { calibrateStickers, identifyCenter, rankColors, readStickerGrid, trackCameraFrame } from '../dist/scanner.js';
import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS } from '../dist/solver.js';

const warmCenters = {
  U: [250, 220, 60], R: [255, 150, 40], F: [60, 170, 90],
  D: [244, 228, 190], L: [225, 60, 35], B: [42, 107, 180],
};

function exposure(rgb, factor) {
  return rgb.map((channel) => Math.round(channel * factor));
}

function frame(center, factor = 1) {
  const colors = [warmCenters.D, warmCenters.F, warmCenters.U, warmCenters.R, center,
    warmCenters.B, warmCenters.L, warmCenters.D, warmCenters.B];
  return colors.map((rgb) => ({ rgb: exposure(rgb, factor), spread: 0 }));
}

test('calibrated chromaticity separates warm red and orange across exposure changes', () => {
  for (const factor of [0.45, 0.65, 0.85, 1]) {
    assert.equal(rankColors(exposure([230, 80, 45], factor), warmCenters)[0].face, 'L');
    assert.equal(rankColors(exposure([250, 155, 55], factor), warmCenters)[0].face, 'R');
    assert.equal(rankColors(exposure([248, 231, 205], factor), warmCenters)[0].face, 'D');
    assert.equal(rankColors(exposure([250, 217, 65], factor), warmCenters)[0].face, 'U');
  }
});

test('first capture independently rejects a stable wrong center, dim light, and ambiguous colors', () => {
  assert.deepEqual(identifyCenter([225, 60, 35]), { face: 'L' });
  assert.deepEqual(identifyCenter([255, 150, 40]), { face: 'R' });
  assert.deepEqual(identifyCenter([220, 86, 31]), { reason: 'unclear' });
  assert.deepEqual(identifyCenter([40, 40, 45]), { reason: 'dark' });
  for (let attempt = 0; attempt < 10; attempt++) {
    const attemptResult = trackCameraFrame(frame(warmCenters.L), 'R');
    assert.deepEqual(attemptResult, { reason: 'wrong', detected: 'L' });
  }
  const darkCorner = frame(warmCenters.R);
  darkCorner[0].rgb = [17, 15, 10];
  assert.deepEqual(trackCameraFrame(darkCorner, 'R'), { reason: 'dark' });
  const glare = frame(warmCenters.R);
  glare[3].spread = 45;
  assert.deepEqual(trackCameraFrame(glare, 'R'), { reason: 'glare' });
});

test('center calibration tolerates exposure changes and restarts when stickers move', () => {
  let previous;
  const factors = [0.61, 0.90, 0.72, 1, 0.57, 0.85];
  for (const [index, factor] of factors.entries()) {
    previous = trackCameraFrame(frame(warmCenters.R, factor), 'R', {}, previous);
    assert.equal(previous.count, index + 1);
    assert.equal(previous.ready, index === factors.length - 1);
  }
  assert.equal(rankColors(previous.centerRgb, warmCenters)[0].face, 'R');
  const shifted = frame(warmCenters.R);
  shifted[1] = { rgb: warmCenters.B, spread: 0 };
  assert.equal(trackCameraFrame(shifted, 'R', {}, previous).count, 1);
});

test('final calibration reclassifies raw stickers and marks collisions for review', () => {
  const expected = formatFacelets(applyMoves(parseFacelets(SOLVED_FACELETS), "R U2 F' L D B2 R' U"));
  const faces = Object.fromEntries([...'URFDLB'].map((face, index) => [face,
    [...expected.slice(index * 9, index * 9 + 9)].map((letter, cell) => ({
      face: cell === 4 ? letter : null,
      rgb: exposure(warmCenters[letter], 0.51 + index * 0.08),
      fixed: cell === 4,
    })),
  ]));
  assert.deepEqual(calibrateStickers(faces), []);
  assert.equal(Object.values(faces).flat().map(({ face }) => face).join(''), expected);
  assert.equal(Object.values(faces).flat().some(({ uncertain }) => uncertain), false);

  faces.R[4].rgb = faces.L[4].rgb;
  assert.deepEqual(calibrateStickers(faces), [['R', 'L']]);
  assert.equal(faces.R[4].uncertain, true);
  assert.equal(faces.L[4].uncertain, true);
});

test('region medians ignore small white highlights', () => {
  const width = 72;
  const height = 72;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rgb = x % 24 === 12 && y % 24 >= 9 && y % 24 <= 14 ? [255, 255, 255] : warmCenters.R;
      data.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  assert.deepEqual(readStickerGrid({ data, width, height }).map(({ rgb }) => rgb), Array(9).fill(warmCenters.R));
});
