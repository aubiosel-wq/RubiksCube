import { invertMoves, parseMoves, turnStickers } from './cube.js';
import { faceletsToStickers, stickersToFacelets, SOLVED_FACELETS } from './solver.js';

export const catalogColors = Object.freeze({
  U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue',
});

const solved = faceletsToStickers(SOLVED_FACELETS, catalogColors);
// Leave a three-edge cycle unsolved after OLL so the OLL goal is visibly distinct from PLL.
const oriented = turnStickers(solved, "R U' R U R U R U' R' U' R2");
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function centers(stickers) {
  return stickers.filter(({ position, normal }) => dot(position, position) === 1 && dot(position, normal) === 1);
}

function rotateIntoFrame(stickers, frame) {
  const directions = ['orange', 'yellow', 'green'].map((color) => frame.find((center) => center.color === color).normal);
  const rotate = (vector) => directions[0].map((_, axis) => directions[0][axis] * vector[0]
    + directions[1][axis] * vector[1] + directions[2][axis] * vector[2]);
  return stickers.map(({ position, normal, color }) => ({ position: rotate(position), normal: rotate(normal), color }));
}

export function catalogGoalReached(stickers, kind) {
  const frame = centers(stickers);
  const faceColors = new Map(frame.map(({ normal, color }) => [normal.join(), color]));
  const up = frame.find(({ color }) => color === 'yellow').normal;
  return stickers.every(({ position, normal, color }) => {
    const check = kind === 'pll' || dot(position, up) < 1 || dot(normal, up) === 1;
    return !check || faceColors.get(normal.join()) === color;
  });
}

export function prepareCatalog(entries, kind) {
  return entries.map(({ algorithm, ...entry }) => {
    const moves = parseMoves(algorithm);
    // A slice, wide turn, or regrip can change where the centers finish. Orient
    // the goal accordingly before applying the inverse to get the start state.
    const endingFrame = turnStickers(centers(solved), moves);
    const endingStickers = rotateIntoFrame(kind === 'oll' ? oriented : solved, endingFrame);
    const startingStickers = turnStickers(endingStickers, invertMoves(moves));
    const facelets = stickersToFacelets(startingStickers);
    return { ...entry, moves, facelets };
  });
}
