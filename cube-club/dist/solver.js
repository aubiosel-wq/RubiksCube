// Coordinate conventions and two-phase search follow Herbert Kociemba's description.
// https://kociemba.org/twophase.htm
// The exact search uses Richard Korf's pattern-database lower bounds and IDA*.
// https://www.cs.princeton.edu/courses/archive/fall06/cos402/papers/korfrubik.pdf
const FACES = 'URFDLB';
const MOVES = [...FACES].flatMap((face) => [face, `${face}2`, `${face}'`]);
const ALL_TURNS = MOVES.map((_, index) => index);
const PHASE_TWO_TURNS = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const CORNERS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const faceletIndex = (facelet) => 9 * FACES.indexOf(facelet[0]) + Number(facelet[1]) - 1;
const CORNER_FACELETS = [
  ['U9', 'R1', 'F3'], ['U7', 'F1', 'L3'], ['U1', 'L1', 'B3'], ['U3', 'B1', 'R3'],
  ['D3', 'F9', 'R7'], ['D1', 'L9', 'F7'], ['D7', 'B9', 'L7'], ['D9', 'R9', 'B7'],
].map((piece) => piece.map(faceletIndex));
const EDGE_FACELETS = [
  ['U6', 'R2'], ['U8', 'F2'], ['U4', 'L2'], ['U2', 'B2'], ['D6', 'R8'], ['D2', 'F8'],
  ['D4', 'L8'], ['D8', 'B8'], ['F6', 'R4'], ['F4', 'L6'], ['B6', 'L4'], ['B4', 'R6'],
].map((piece) => piece.map(faceletIndex));
export const SOLVED_FACELETS = [...FACES].map((face) => face.repeat(9)).join('');

const identity = (length) => Uint8Array.from({ length }, (_, index) => index);
function solvedCubies() {
  return { cp: identity(8), co: new Uint8Array(8), ep: identity(12), eo: new Uint8Array(12) };
}

function parity(permutation) {
  let value = 0;
  for (let index = 1; index < permutation.length; index++) {
    for (let earlier = 0; earlier < index; earlier++) value ^= Number(permutation[earlier] > permutation[index]);
  }
  return value;
}

export function parseFacelets(facelets) {
  if (typeof facelets !== 'string' || !/^[URFDLB]{54}$/.test(facelets)) {
    throw new Error('Enter all 54 stickers before solving.');
  }
  const totals = Object.fromEntries([...FACES].map((face) => [face, 0]));
  for (const face of facelets) totals[face]++;
  if (Object.values(totals).some((total) => total !== 9)) {
    throw new Error('Each center color needs exactly nine stickers. Review the scanned colors.');
  }
  if ([...FACES].some((face, index) => facelets[index * 9 + 4] !== face)) {
    throw new Error('Each face needs a distinct center. Review the center colors and scan order.');
  }
  const state = solvedCubies();
  for (const [position, indices] of CORNER_FACELETS.entries()) {
    const stickers = indices.map((index) => facelets[index]);
    const orientation = stickers.findIndex((color) => color === 'U' || color === 'D');
    const piece = CORNERS.indexOf(stickers.slice(orientation).concat(stickers.slice(0, orientation)).join(''));
    if (orientation < 0 || piece < 0) throw new Error('A corner has a color combination the cube cannot have. Check the face orientation and corner colors.');
    state.cp[position] = piece;
    state.co[position] = orientation;
  }
  for (const [position, indices] of EDGE_FACELETS.entries()) {
    const stickers = indices.map((index) => facelets[index]);
    const forward = EDGES.indexOf(stickers.join(''));
    const flipped = forward < 0 ? EDGES.indexOf(stickers.reverse().join('')) : -1;
    if (forward < 0 && flipped < 0) throw new Error('An edge has a color combination the cube cannot have. Check the face orientation and edge colors.');
    state.ep[position] = forward < 0 ? flipped : forward;
    state.eo[position] = Number(forward < 0);
  }
  if (new Set(state.cp).size !== 8 || new Set(state.ep).size !== 12) {
    throw new Error('Some pieces appear twice. Check the face orientation and review the sticker colors.');
  }
  if (state.co.reduce((sum, value) => sum + value, 0) % 3 || state.eo.reduce((sum, value) => sum + value, 0) % 2) {
    throw new Error('The corner twists or edge flips cannot result from face turns. Check the scan or look for a twisted or flipped piece.');
  }
  if (parity(state.cp) !== parity(state.ep)) {
    throw new Error('The position of the pieces cannot result from face turns. Check the scan or look for swapped pieces.');
  }
  return state;
}

export function validateFacelets(facelets) {
  parseFacelets(facelets);
  return true;
}

export function formatFacelets({ cp, co, ep, eo }) {
  const facelets = [...SOLVED_FACELETS];
  for (let position = 0; position < 8; position++) {
    for (let sticker = 0; sticker < 3; sticker++) {
      facelets[CORNER_FACELETS[position][(sticker + co[position]) % 3]] = CORNERS[cp[position]][sticker];
    }
  }
  for (let position = 0; position < 12; position++) {
    for (let sticker = 0; sticker < 2; sticker++) {
      facelets[EDGE_FACELETS[position][(sticker + eo[position]) % 2]] = EDGES[ep[position]][sticker];
    }
  }
  return facelets.join('');
}

const FACE_NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const FACE_POSITIONS = {
  U: (row, col) => [col - 1, 1, row - 1],
  R: (row, col) => [1, 1 - row, 1 - col],
  F: (row, col) => [col - 1, 1 - row, 1],
  D: (row, col) => [col - 1, -1, 1 - row],
  L: (row, col) => [-1, 1 - row, col - 1],
  B: (row, col) => [1 - col, 1 - row, -1],
};
const DEFAULT_COLORS = { U: 'white', R: 'red', F: 'green', D: 'yellow', L: 'orange', B: 'blue' };
const STICKER_LOCATIONS = [...FACES].flatMap((face) => Array.from({ length: 9 }, (_, index) => ({
  position: FACE_POSITIONS[face](Math.floor(index / 3), index % 3),
  normal: FACE_NORMALS[face],
})));
const stickerKey = ({ position, normal }) => `${position.join(',')};${normal.join(',')}`;

function axisRotation(rotate) {
  const faceForNormal = new Map([...FACES].map((face) => [FACE_NORMALS[face].join(), face]));
  const faces = Object.fromEntries([...FACES].map((face) => [face, faceForNormal.get(rotate(FACE_NORMALS[face]).join())]));
  const indexForPosition = new Map(STICKER_LOCATIONS.map((location, index) => [stickerKey(location), index]));
  const positions = STICKER_LOCATIONS.map(({ position, normal }) => (
    indexForPosition.get(stickerKey({ position: rotate(position), normal: rotate(normal) }))
  ));
  const moves = MOVES.map((move) => MOVES.indexOf(faces[move[0]] + move.slice(1)));
  const inverseMoves = MOVES.map((_, index) => moves.indexOf(index));
  return {
    moves, inverseMoves,
    apply(facelets) {
      const rotated = new Array(54);
      for (const [source, target] of positions.entries()) rotated[target] = faces[facelets[source]];
      return rotated.join('');
    },
  };
}

// A 120-degree rotation around a body diagonal cycles the three opposite-face pairs.
const REDUCTION_AXES = [axisRotation(([x, y, z]) => [y, z, x]), axisRotation(([x, y, z]) => [z, x, y])];

export function faceletsToStickers(facelets, centerColors = DEFAULT_COLORS) {
  validateFacelets(facelets);
  return STICKER_LOCATIONS.map(({ position, normal }, index) => ({
    position: [...position], normal: [...normal], color: centerColors[facelets[index]],
  }));
}

export function stickersToFacelets(stickers) {
  const colorsAt = new Map(stickers.map((sticker) => [stickerKey(sticker), sticker.color]));
  const facesByColor = new Map([...FACES].map((face, index) => [colorsAt.get(stickerKey(STICKER_LOCATIONS[index * 9 + 4])), face]));
  return STICKER_LOCATIONS.map((location) => facesByColor.get(colorsAt.get(stickerKey(location)))).join('');
}

function multiplyInto(state, move, next) {
  for (let index = 0; index < 8; index++) {
    const source = move.cp[index];
    next.cp[index] = state.cp[source];
    next.co[index] = (state.co[source] + move.co[index]) % 3;
  }
  for (let index = 0; index < 12; index++) {
    const source = move.ep[index];
    next.ep[index] = state.ep[source];
    next.eo[index] = state.eo[source] ^ move.eo[index];
  }
}

const quarterTurns = [
  [[3, 0, 1, 2, 4, 5, 6, 7], [0, 0, 0, 0, 0, 0, 0, 0], [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], []],
  [[4, 1, 2, 0, 7, 5, 6, 3], [2, 0, 0, 1, 1, 0, 0, 2], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], []],
  [[1, 5, 2, 3, 0, 4, 6, 7], [1, 2, 0, 0, 2, 1, 0, 0], [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [1, 5, 8, 9]],
  [[0, 1, 2, 3, 5, 6, 7, 4], [0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], []],
  [[0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 2, 0, 0, 2, 1, 0], [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], []],
  [[0, 1, 3, 7, 4, 5, 2, 6], [0, 0, 1, 2, 0, 0, 2, 1], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], [3, 7, 10, 11]],
];
const TURN_CUBIES = quarterTurns.flatMap(([cp, co, ep, flipped]) => {
  const quarter = { cp, co, ep, eo: Uint8Array.from({ length: 12 }, (_, i) => Number(flipped.includes(i))) };
  const half = solvedCubies();
  const inverse = solvedCubies();
  multiplyInto(quarter, quarter, half);
  multiplyInto(half, quarter, inverse);
  return [quarter, half, inverse];
});

export function applyMoves(cubies, moves) {
  const sequence = Array.isArray(moves) ? moves : moves.trim().split(/\s+/).filter(Boolean);
  let state = { cp: cubies.cp.slice(), co: cubies.co.slice(), ep: cubies.ep.slice(), eo: cubies.eo.slice() };
  let next = solvedCubies();
  for (const move of sequence) {
    const index = MOVES.indexOf(move.replace(/[‘’′]/g, "'"));
    if (index < 0) throw new Error(`Unknown face turn: ${move}`);
    multiplyInto(state, TURN_CUBIES[index], next);
    [state, next] = [next, state];
  }
  return state;
}

const PHASE_ONE_SIZES = { twist: 2187, flip: 2048, slice: 495 };
const PERMUTATION_COUNT = 40320;
const SLICE_PERMUTATION_COUNT = 24;
const FACTORIAL = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const sliceMasks = [];
const sliceMaskRanks = new Int16Array(1 << 12).fill(-1);
for (let a = 0; a < 9; a++) {
  for (let b = a + 1; b < 10; b++) {
    for (let c = b + 1; c < 11; c++) {
      for (let d = c + 1; d < 12; d++) {
        const mask = (1 << a) | (1 << b) | (1 << c) | (1 << d);
        sliceMaskRanks[mask] = sliceMasks.length;
        sliceMasks.push(mask);
      }
    }
  }
}
const SOLVED_SLICE = sliceMaskRanks[0b111100000000];

function orientationRank(values, base) {
  let rank = 0;
  for (let index = 0; index < values.length - 1; index++) rank = rank * base + values[index];
  return rank;
}

function decodeOrientation(rank, base, values) {
  let sum = 0;
  for (let index = values.length - 2; index >= 0; index--) {
    values[index] = rank % base;
    rank = Math.floor(rank / base);
    sum += values[index];
  }
  values[values.length - 1] = (base - sum % base) % base;
}

function permutationRank(values, start, size) {
  let rank = 0;
  for (let index = 0; index < size - 1; index++) {
    let smaller = 0;
    for (let next = index + 1; next < size; next++) {
      smaller += Number(values[start + next] < values[start + index]);
    }
    rank = rank * (size - index) + smaller;
  }
  return rank;
}

function decodePermutation(rank, start, size, values) {
  const remaining = Array.from({ length: size }, (_, index) => start + index);
  for (let index = 0; index < size; index++) {
    const block = FACTORIAL[size - index - 1];
    values[start + index] = remaining.splice(Math.floor(rank / block), 1)[0];
    rank %= block;
  }
}

function buildOrientationTurns(count, base, length, permKey, orientationKey) {
  const turns = new Uint16Array(count * 18);
  const values = new Uint8Array(length);
  for (let rank = 0; rank < count; rank++) {
    decodeOrientation(rank, base, values);
    for (let move = 0; move < 18; move++) {
      const turn = TURN_CUBIES[move];
      let next = 0;
      for (let index = 0; index < length - 1; index++) {
        next = next * base + (values[turn[permKey][index]] + turn[orientationKey][index]) % base;
      }
      turns[rank * 18 + move] = next;
    }
  }
  return turns;
}

function buildSliceTurns() {
  const turns = new Uint16Array(sliceMasks.length * 18);
  for (const [rank, mask] of sliceMasks.entries()) {
    for (let move = 0; move < 18; move++) {
      const { ep } = TURN_CUBIES[move];
      let result = 0;
      for (let index = 0; index < 12; index++) result |= ((mask >>> ep[index]) & 1) << index;
      turns[rank * 18 + move] = sliceMaskRanks[result];
    }
  }
  return turns;
}

function buildPermutationTurns(count, start, size, permKey) {
  const stride = PHASE_TWO_TURNS.length;
  const turns = new Uint16Array(count * stride);
  const values = new Uint8Array(start + size);
  const next = values.slice();
  for (let rank = 0; rank < count; rank++) {
    decodePermutation(rank, start, size, values);
    for (let move = 0; move < stride; move++) {
      const permutation = TURN_CUBIES[PHASE_TWO_TURNS[move]][permKey];
      for (let index = start; index < start + size; index++) next[index] = values[permutation[index]];
      turns[rank * stride + move] = permutationRank(next, start, size);
    }
  }
  return turns;
}

// Breadth-first distances in reduced coordinate spaces are admissible bounds.
function distances(turnsA, turnsB, stride, solvedA = 0, solvedB = 0) {
  const countB = turnsB.length / stride;
  const size = turnsA.length / stride * countB;
  const table = new Uint8Array(size).fill(255);
  const queue = new Uint32Array(size);
  const solved = solvedA * countB + solvedB;
  table[solved] = 0;
  queue[0] = solved;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const rank = queue[head];
    const a = Math.floor(rank / countB) * stride;
    const b = rank % countB * stride;
    const cost = table[rank] + 1;
    for (let move = 0; move < stride; move++) {
      const next = turnsA[a + move] * countB + turnsB[b + move];
      if (table[next] === 255) {
        table[next] = cost;
        queue[tail++] = next;
      }
    }
  }
  return table;
}

let cachedTables;
function twoPhaseTables() {
  if (cachedTables) return cachedTables;
  const { twist, flip, slice } = PHASE_ONE_SIZES;
  const twistTurns = buildOrientationTurns(twist, 3, 8, 'cp', 'co');
  const flipTurns = buildOrientationTurns(flip, 2, 12, 'ep', 'eo');
  const sliceTurns = buildSliceTurns();
  const cornerTurns = buildPermutationTurns(PERMUTATION_COUNT, 0, 8, 'cp');
  const edgeTurns = buildPermutationTurns(PERMUTATION_COUNT, 0, 8, 'ep');
  const slicePermutationTurns = buildPermutationTurns(SLICE_PERMUTATION_COUNT, 8, 4, 'ep');
  if (sliceTurns.length !== slice * 18) throw new Error('Invalid slice coordinates.');
  cachedTables = {
    twistTurns, flipTurns, sliceTurns, cornerTurns, edgeTurns, slicePermutationTurns,
    twistSlice: distances(twistTurns, sliceTurns, 18, 0, SOLVED_SLICE),
    flipSlice: distances(flipTurns, sliceTurns, 18, 0, SOLVED_SLICE),
    cornerSlice: distances(cornerTurns, slicePermutationTurns, PHASE_TWO_TURNS.length),
    edgeSlice: distances(edgeTurns, slicePermutationTurns, PHASE_TWO_TURNS.length),
  };
  return cachedTables;
}

function phaseOneRanks({ co, eo, ep }) {
  let mask = 0;
  for (let index = 0; index < 12; index++) {
    if (ep[index] >= 8) mask |= 1 << index;
  }
  return [orientationRank(co, 3), orientationRank(eo, 2), sliceMaskRanks[mask]];
}

function skipFace(face, previous) {
  // Turns of opposite faces commute. Use one ordering and combine consecutive turns of a face.
  return face === previous || (previous >= 3 && previous - 3 === face);
}

function simplifyMoves(moves) {
  const result = [];
  for (const move of moves) {
    const previous = result.at(-1);
    if (previous !== undefined && Math.floor(previous / 3) === Math.floor(move / 3)) {
      const power = (previous % 3 + move % 3 + 2) % 4;
      result.pop();
      if (power > 0) result.push(move - move % 3 + power - 1);
    } else {
      result.push(move);
    }
  }
  return result;
}

function solveTwoPhase(state, tables) {
  const { twistTurns, flipTurns, sliceTurns, twistSlice, flipSlice,
    cornerTurns, edgeTurns, slicePermutationTurns, cornerSlice, edgeSlice } = tables;
  const phaseOnePath = new Uint8Array(12);
  const phaseTwoPath = new Uint8Array(18);
  const stride = PHASE_TWO_TURNS.length;
  const { slice: sliceCount } = PHASE_ONE_SIZES;
  let best = null;

  function visitPhaseTwo(corner, edge, slice, depth, previous, ply) {
    if (cornerSlice[corner * 24 + slice] > depth || edgeSlice[edge * 24 + slice] > depth) return false;
    if (depth === 0) return corner === 0 && edge === 0 && slice === 0;
    for (let index = 0; index < stride; index++) {
      const move = PHASE_TWO_TURNS[index];
      const face = Math.floor(move / 3);
      if (skipFace(face, previous)) continue;
      phaseTwoPath[ply] = move;
      if (visitPhaseTwo(cornerTurns[corner * stride + index], edgeTurns[edge * stride + index],
        slicePermutationTurns[slice * stride + index], depth - 1, face, ply + 1)) return true;
    }
    return false;
  }

  function tryPhaseTwo(ply) {
    let current = state;
    let next = solvedCubies();
    let spare = solvedCubies();
    for (let index = 0; index < ply; index++) {
      multiplyInto(current, TURN_CUBIES[phaseOnePath[index]], next);
      current = next;
      next = spare;
      spare = current;
    }
    const corner = permutationRank(current.cp, 0, 8);
    const edge = permutationRank(current.ep, 0, 8);
    const slice = permutationRank(current.ep, 8, 4);
    const bound = Math.max(cornerSlice[corner * 24 + slice], edgeSlice[edge * 24 + slice]);
    for (let depth = bound; depth <= 18; depth++) {
      if (!visitPhaseTwo(corner, edge, slice, depth, -1, 0)) continue;
      best = simplifyMoves([...phaseOnePath.subarray(0, ply), ...phaseTwoPath.subarray(0, depth)]);
      return true;
    }
    return false;
  }

  function visitPhaseOne(twist, flip, slice, depth, previous, ply) {
    if (twistSlice[twist * sliceCount + slice] > depth || flipSlice[flip * sliceCount + slice] > depth) return false;
    if (depth === 0) return twist === 0 && flip === 0 && slice === SOLVED_SLICE && tryPhaseTwo(ply);
    for (const move of ALL_TURNS) {
      const face = Math.floor(move / 3);
      if (skipFace(face, previous)) continue;
      phaseOnePath[ply] = move;
      if (visitPhaseOne(twistTurns[twist * 18 + move], flipTurns[flip * 18 + move],
        sliceTurns[slice * 18 + move], depth - 1, face, ply + 1)) return true;
    }
    return false;
  }

  const [twist, flip, slice] = phaseOneRanks(state);
  const bound = Math.max(twistSlice[twist * sliceCount + slice], flipSlice[flip * sliceCount + slice]);
  for (let depth = bound; depth <= 12; depth++) {
    if (visitPhaseOne(twist, flip, slice, depth, -1, 0)) return best;
  }
  throw new Error('The two-phase solver could not finish this cube. Review the scanned faces and try again.');
}

function orientSum(a, b, base) {
  let result = 0;
  let place = 1;
  for (let index = 0; index < 4; index++) {
    result += (a % base + b % base) % base * place;
    a = Math.floor(a / base);
    b = Math.floor(b / base);
    place *= base;
  }
  return result;
}

// Track four named pieces at a time, with their positions and orientations.
function buildPattern(length, base, permKey, orientationKey, starts) {
  const orientationCount = base ** 4;
  const placeValue = [length ** 3, length ** 2, length, 1];
  const orientationValue = [base ** 3, base ** 2, base, 1];
  const positions = [];
  const positionsRank = new Uint16Array(length ** 4);
  for (let a = 0; a < length; a++) for (let b = 0; b < length; b++) {
    if (a === b) continue;
    for (let c = 0; c < length; c++) {
      if (c === a || c === b) continue;
      for (let d = 0; d < length; d++) {
        if (d === a || d === b || d === c) continue;
        positionsRank[a * placeValue[0] + b * placeValue[1] + c * length + d] = positions.length;
        positions.push([a, b, c, d]);
      }
    }
  }
  const turns = new Uint32Array(positions.length * 18);
  for (const move of ALL_TURNS) {
    const turn = TURN_CUBIES[move];
    const destination = new Uint8Array(length);
    for (let target = 0; target < length; target++) destination[turn[permKey][target]] = target;
    for (const [rank, coordinates] of positions.entries()) {
      let nextPosition = 0;
      let twistChange = 0;
      for (let piece = 0; piece < 4; piece++) {
        const target = destination[coordinates[piece]];
        nextPosition += target * placeValue[piece];
        twistChange += turn[orientationKey][target] * orientationValue[piece];
      }
      turns[rank * 18 + move] = positionsRank[nextPosition] * orientationCount + twistChange;
    }
  }
  const ternarySum = base === 3 ? Uint8Array.from({ length: orientationCount ** 2 }, (_, rank) => (
    orientSum(Math.floor(rank / orientationCount), rank % orientationCount, 3)
  )) : null;
  function advance(rank, move) {
    if (base === 2) return turns[(rank >>> 4) * 18 + move] ^ (rank & 15);
    const next = turns[Math.floor(rank / orientationCount) * 18 + move];
    const twistChange = next % orientationCount;
    return next - twistChange + ternarySum[rank % orientationCount * orientationCount + twistChange];
  }
  function rankOf(state, start) {
    let position = 0;
    let orientation = 0;
    for (let index = 0; index < length; index++) {
      const piece = state[permKey][index] - start;
      if (piece < 0 || piece > 3) continue;
      position += index * placeValue[piece];
      orientation += state[orientationKey][index] * orientationValue[piece];
    }
    return positionsRank[position] * orientationCount + orientation;
  }
  const size = positions.length * orientationCount;
  const queue = new Uint32Array(size);
  const solved = solvedCubies();
  const distanceTables = starts.map((start) => {
    const distances = new Uint8Array(size).fill(255);
    const goal = rankOf(solved, start);
    distances[goal] = 0;
    queue[0] = goal;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const state = queue[head];
      const distance = distances[state] + 1;
      for (const move of ALL_TURNS) {
        const next = advance(state, move);
        if (distances[next] === 255) {
          distances[next] = distance;
          queue[tail++] = next;
        }
      }
    }
    return distances;
  });
  return { advance, rankOf, distanceTables };
}

let cachedPatterns;
function exactPatterns() {
  return cachedPatterns ??= {
    corners: buildPattern(8, 3, 'cp', 'co', [0, 4]),
    edges: buildPattern(12, 2, 'ep', 'eo', [0, 4, 8]),
  };
}

function exactSearch(facelets, state, best, tables, options) {
  const { maxExactMs, maxExactNodes, onProgress } = options;
  const { twistTurns, flipTurns, sliceTurns, twistSlice, flipSlice } = tables;
  onProgress?.({ phase: 'exact-tables', upperBound: best.length });
  const { corners, edges } = exactPatterns();
  const [cornerA, cornerB] = corners.distanceTables;
  const [edgeA, edgeB, edgeC] = edges.distanceTables;
  const [twist, flip, slice] = phaseOneRanks(state);
  const [[twistA, flipA, sliceA], [twistB, flipB, sliceB]] = REDUCTION_AXES.map(({ apply }) => (
    phaseOneRanks(parseFacelets(apply(facelets)))
  ));
  const [movesA, movesB] = REDUCTION_AXES.map(({ moves }) => moves);
  const ca = corners.rankOf(state, 0);
  const cb = corners.rankOf(state, 4);
  const ea = edges.rankOf(state, 0);
  const eb = edges.rankOf(state, 4);
  const ec = edges.rankOf(state, 8);
  const path = new Uint8Array(best.length);
  const { slice: sliceCount } = PHASE_ONE_SIZES;
  const deadline = performance.now() + maxExactMs;
  let nodes = 0;
  let stopped = false;

  function reductionBound(twist, flip, slice) {
    return Math.max(twistSlice[twist * sliceCount + slice], flipSlice[flip * sliceCount + slice]);
  }

  function visit(twist, flip, slice, twistA, flipA, sliceA, twistB, flipB, sliceB, ca, cb, ea, eb, ec, depth, previous, ply) {
    if (++nodes > maxExactNodes || (nodes % 1024 === 0 && performance.now() >= deadline)) {
      stopped = true;
      return false;
    }
    if (cornerA[ca] > depth || cornerB[cb] > depth || edgeA[ea] > depth || edgeB[eb] > depth || edgeC[ec] > depth) return false;
    if (reductionBound(twist, flip, slice) > depth || reductionBound(twistA, flipA, sliceA) > depth
      || reductionBound(twistB, flipB, sliceB) > depth) return false;
    // All five patterns being solved covers every movable piece and orientation.
    if (depth === 0) return true;
    for (const move of ALL_TURNS) {
      const face = Math.floor(move / 3);
      if (skipFace(face, previous)) continue;
      const moveA = movesA[move];
      const moveB = movesB[move];
      path[ply] = move;
      if (visit(twistTurns[twist * 18 + move], flipTurns[flip * 18 + move], sliceTurns[slice * 18 + move],
        twistTurns[twistA * 18 + moveA], flipTurns[flipA * 18 + moveA], sliceTurns[sliceA * 18 + moveA],
        twistTurns[twistB * 18 + moveB], flipTurns[flipB * 18 + moveB], sliceTurns[sliceB * 18 + moveB],
        corners.advance(ca, move), corners.advance(cb, move), edges.advance(ea, move), edges.advance(eb, move),
        edges.advance(ec, move), depth - 1, face, ply + 1)) return true;
      if (stopped) return false;
    }
    return false;
  }

  const bound = Math.max(cornerA[ca], cornerB[cb], edgeA[ea], edgeB[eb], edgeC[ec],
    reductionBound(twist, flip, slice), reductionBound(twistA, flipA, sliceA), reductionBound(twistB, flipB, sliceB));
  for (let depth = bound; depth < best.length; depth++) {
    onProgress?.({ phase: 'exact', depth, lowerBound: depth, upperBound: best.length });
    if (performance.now() >= deadline) stopped = true;
    if (!stopped && visit(twist, flip, slice, twistA, flipA, sliceA, twistB, flipB, sliceB,
      ca, cb, ea, eb, ec, depth, -1, 0)) {
      return { moves: Array.from(path.subarray(0, depth)), optimal: true, lowerBound: depth, nodes };
    }
    if (stopped) return { moves: best, optimal: false, lowerBound: depth, nodes, reason: 'search-budget' };
  }
  return { moves: best, optimal: true, lowerBound: best.length, nodes };
}

/** Solve in the face-turn metric (180° counts as one). Optimal mode proves minimality within its search budget. */
export function solveFacelets(facelets, { mode = 'fast', maxExactMs = 2500, maxExactNodes = 3000000, onProgress } = {}) {
  const state = parseFacelets(facelets);
  if (facelets === SOLVED_FACELETS) return { moves: [], optimal: true, lowerBound: 0, nodes: 0 };
  onProgress?.({ phase: 'two-phase' });
  const tables = twoPhaseTables();
  let best = solveTwoPhase(state, tables);
  const [twist, flip, slice] = phaseOneRanks(state);
  const { slice: sliceCount } = PHASE_ONE_SIZES;
  const bound = Math.max(tables.twistSlice[twist * sliceCount + slice], tables.flipSlice[flip * sliceCount + slice]);
  // Solving along three orientations can offer shorter routes while maintaining a fixed tutorial grip.
  for (const { apply, inverseMoves } of REDUCTION_AXES) {
    if (best.length === bound) break;
    const candidate = solveTwoPhase(parseFacelets(apply(facelets)), tables);
    if (candidate.length < best.length) best = candidate.map((move) => inverseMoves[move]);
  }
  const result = mode === 'optimal' && bound < best.length
    ? exactSearch(facelets, state, best, tables, { maxExactMs, maxExactNodes, onProgress })
    : { moves: best, optimal: bound === best.length, lowerBound: bound, nodes: 0 };
  return { ...result, moves: result.moves.map((move) => MOVES[move]) };
}
