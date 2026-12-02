import { parseMoves } from './cube.js';
import { applyMoves, parseFacelets, SOLVED_FACELETS } from './solver.js';

const sideFaces = ['F', 'R', 'B', 'L'];
const corners = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const edges = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const frameForSlot = [0, 3, 2, 1];
const solved = (pieces, orientations, index) => pieces[index] === index && orientations[index] === 0;
const cornerSolved = (state, index) => solved(state.cp, state.co, index);
const edgeSolved = (state, index) => solved(state.ep, state.eo, index);
const crossSolved = (state) => [4, 5, 6, 7].every((index) => edgeSolved(state, index));
const downSolved = (state) => crossSolved(state) && [4, 5, 6, 7].every((index) => cornerSolved(state, index));
const layersSolved = (state) => downSolved(state) && [8, 9, 10, 11].every((index) => edgeSolved(state, index));
const topEdgeOriented = (state, index) => state.eo[index] === 0;
const topCornerOriented = (state, index) => state.co[index] === 0;
const orientedEdges = (state) => [0, 1, 2, 3].every((index) => topEdgeOriented(state, index));
const orientedCorners = (state) => [0, 1, 2, 3].every((index) => topCornerOriented(state, index));
const matchedCorners = (state) => [0, 1, 2, 3].every((index) => cornerSolved(state, index));
const matchedEdges = (state) => [0, 1, 2, 3].every((index) => edgeSolved(state, index));
const pieceKey = (faces) => [...faces].sort().join('');
const cornerIndex = Object.fromEntries(corners.map((slot, index) => [pieceKey(slot), index]));
const edgeIndex = Object.fromEntries(edges.map((slot, index) => [pieceKey(slot), index]));

function faceInFrame(face, frame) {
  const index = sideFaces.indexOf(face);
  return index < 0 ? face : sideFaces[(index + frame) % 4];
}

function mapFrame(faces, frame) {
  return [...faces].map((face) => faceInFrame(face, frame)).join('');
}

function movesInFrame(moves, frame) {
  return parseMoves(moves).map(([face, ...suffix]) => faceInFrame(face, frame) + suffix.join(''));
}

function edgeColor(state, position, face) {
  const sticker = edges[position].indexOf(face);
  return edges[state.ep[position]][(sticker + 2 - state.eo[position]) % 2];
}

function cornerColor(state, position, face) {
  const sticker = corners[position].indexOf(face);
  return corners[state.cp[position]][(sticker + 3 - state.co[position]) % 3];
}

function edgeInFrame(slot, frame) {
  return edgeIndex[pieceKey(mapFrame(slot, frame))];
}

function cornerInFrame(slot, frame) {
  return cornerIndex[pieceKey(mapFrame(slot, frame))];
}

function findFrame(predicate) {
  const frame = sideFaces.findIndex((_, index) => predicate(index));
  if (frame < 0) throw new Error('Could not find the required side alignment.');
  return frame;
}

function upUntil(plan, predicate) {
  for (const move of ['', 'U', 'U2', "U'"]) {
    if (predicate(move ? applyMoves(plan.state, [move]) : plan.state)) {
      if (move) plan.turn([move]);
      return;
    }
  }
  throw new Error('Could not line up the top layer.');
}

const turnRight = "U R U' R' U' F' U F";
const turnLeft = "U' L' U L U F U' F'";
const makeTopCross = "F R U R' U' F'";
const sune = "R U R' U R U2 R'";
const tPermutation = "R U R' U' R' F R2 U' R' U' R U R' F'";
const edgeCycle = "R U' R U R U R U' R' U' R2";

function makeDaisy(plan) {
  const topSlot = (face) => edgeIndex[pieceKey('U' + face)];
  const isPetal = (state, position) => edgeColor(state, position, 'U') === 'D';
  const freeTopSlot = (face) => upUntil(plan, (state) => !isPetal(state, topSlot(face)));
  for (let attempt = 0; attempt < 4; attempt++) {
    let position = plan.state.ep.findIndex((piece, current) => piece >= 4 && piece <= 7 && (current >= 4 || !isPetal(plan.state, current)));
    if (position === -1) break;
    const piece = plan.state.ep[position];
    const whiteFace = [...edges[position]].find((face) => edgeColor(plan.state, position, face) === 'D');
    if (whiteFace === 'D') {
      const side = edges[position][1];
      freeTopSlot(side);
      plan.turn([side + '2']);
      continue;
    }
    if (position < 8) {
      if (position >= 4) freeTopSlot(whiteFace);
      plan.turn([whiteFace]);
      position = plan.state.ep.indexOf(piece);
    }
    const otherFace = [...edges[position]].find((face) => face !== whiteFace);
    freeTopSlot(otherFace);
    const clockwise = applyMoves(plan.state, [otherFace]);
    plan.turn([clockwise.ep.indexOf(piece) < 4 ? otherFace : otherFace + "'"]);
  }
}

function daisyToCross(plan) {
  for (const face of sideFaces) {
    const slot = edgeIndex[pieceKey('U' + face)];
    upUntil(plan, (state) => edgeColor(state, slot, 'U') === 'D' && edgeColor(state, slot, face) === face);
    plan.turn([face + '2']);
  }
}

function downCorners(plan) {
  for (let attempt = 0; attempt < 10 && !downSolved(plan.state); attempt++) {
    let position = plan.state.cp.findIndex((piece, slot) => slot < 4 && piece >= 4);
    if (position === -1) {
      const slot = plan.state.cp.findIndex((_, index) => index >= 4 && !cornerSolved(plan.state, index));
      plan.turn("R U R'", frameForSlot[slot - 4]);
      position = plan.state.cp.findIndex((piece, current) => current < 4 && piece >= 4);
    }
    const home = plan.state.cp[position];
    const frame = frameForSlot[home - 4];
    const topSlot = cornerInFrame('URF', frame);
    upUntil(plan, (state) => state.cp[topSlot] === home);
    const whiteFace = [...'URF'].find((face) => cornerColor(plan.state, topSlot, faceInFrame(face, frame)) === 'D');
    plan.turn({ R: "R U R'", F: "F' U' F", U: "R U2 R' U' R U R'" }[whiteFace], frame);
  }
}

function middleEdges(plan) {
  for (let attempt = 0; attempt < 10 && !layersSolved(plan.state); attempt++) {
    const findEdge = () => plan.state.ep.findIndex((piece, slot) => slot < 4 && piece >= 8);
    let position = findEdge();
    if (position === -1) {
      const frame = findFrame((candidate) => !edgeSolved(plan.state, edgeInFrame('FR', candidate)));
      plan.turn(turnRight, frame);
      position = findEdge();
    }
    const piece = plan.state.ep[position];
    const side = edgeColor(plan.state, position, edges[position][1]);
    const top = edgeColor(plan.state, position, 'U');
    const frame = sideFaces.indexOf(side);
    upUntil(plan, (state) => state.ep[edgeInFrame('UF', frame)] === piece);
    plan.turn(faceInFrame('R', frame) === top ? turnRight : turnLeft, frame);
  }
}

function orientTopEdges(plan) {
  for (let attempt = 0; attempt < 4 && !orientedEdges(plan.state); attempt++) {
    const { state } = plan;
    let frame = 0;
    if (state.eo.slice(0, 4).includes(0)) {
      const line = (topEdgeOriented(state, 0) && topEdgeOriented(state, 2)) || (topEdgeOriented(state, 1) && topEdgeOriented(state, 3));
      frame = findFrame((candidate) => ['UL', line ? 'UR' : 'UB'].every((slot) => topEdgeOriented(state, edgeInFrame(slot, candidate))));
    }
    plan.turn(makeTopCross, frame);
  }
}

function orientTopCorners(plan) {
  for (let attempt = 0; attempt < 8 && !orientedCorners(plan.state); attempt++) {
    const { state } = plan;
    const count = state.co.slice(0, 4).filter((orientation) => orientation === 0).length;
    const stickerFace = ['L', 'U', 'F'][count];
    const frame = findFrame((candidate) => cornerColor(state, cornerInFrame('UFL', candidate), faceInFrame(stickerFace, candidate)) === 'U');
    plan.turn(sune, frame);
  }
}

function topCornerColors(state, frame) {
  const face = faceInFrame('F', frame);
  return [cornerColor(state, cornerInFrame('UFL', frame), face), cornerColor(state, cornerInFrame('URF', frame), face)];
}

function cornerPairs(state) {
  return sideFaces.filter((_, frame) => {
    const [left, right] = topCornerColors(state, frame);
    return left === right;
  });
}

function placeTopCorners(plan) {
  for (let attempt = 0; attempt < 4 && !matchedCorners(plan.state); attempt++) {
    const pairs = cornerPairs(plan.state);
    if (pairs.length === 4) {
      upUntil(plan, matchedCorners);
      return;
    }
    let frame = 0;
    if (pairs.length === 1) {
      upUntil(plan, (state) => {
        const pairSide = cornerPairs(state)[0];
        return topCornerColors(state, sideFaces.indexOf(pairSide))[0] === pairSide;
      });
      const [alignedSide] = cornerPairs(plan.state);
      frame = findFrame((candidate) => faceInFrame('L', candidate) === alignedSide);
    }
    plan.turn(tPermutation, frame);
  }
}

function placeTopEdges(plan) {
  for (let attempt = 0; attempt < 4 && !matchedEdges(plan.state); attempt++) {
    const solvedEdge = plan.state.ep.findIndex((_, position) => position < 4 && edgeSolved(plan.state, position));
    const frame = solvedEdge === -1 ? 0 : findFrame((candidate) => edgeInFrame('UB', candidate) === solvedEdge);
    plan.turn(edgeCycle, frame);
  }
}

const turns = 'URFDLB'.split('').flatMap((face) => [face, face + "'", face + '2']);
let solvedCubies;
const moveTransforms = new Map();

function transformFor(sequence) {
  const key = sequence.join(' ');
  if (moveTransforms.has(key)) return moveTransforms.get(key);
  solvedCubies ??= parseFacelets(SOLVED_FACELETS);
  const moved = applyMoves(solvedCubies, sequence);
  const corner = new Uint8Array(24);
  const edge = new Uint8Array(24);
  moved.cp.forEach((previous, index) => {
    for (let orientation = 0; orientation < 3; orientation++) {
      corner[previous * 3 + orientation] = index * 3 + (orientation + moved.co[index]) % 3;
    }
  });
  moved.ep.forEach((previous, index) => {
    for (let orientation = 0; orientation < 2; orientation++) {
      edge[previous * 2 + orientation] = index * 2 + (orientation + moved.eo[index]) % 2;
    }
  });
  const transform = { corner, edge };
  moveTransforms.set(key, transform);
  return transform;
}

const base = 24;
const crossHome = [8, 10, 12, 14];
const crossKey = (a, b, c, d) => ((a * base + b) * base + c) * base + d;
const solvedCrossKey = crossKey(...crossHome);

function followCross(key, move) {
  return crossKey(move[Math.floor(key / (base ** 3))], move[Math.floor(key / (base ** 2)) % base], move[Math.floor(key / base) % base], move[key % base]);
}

let crossDistances;
function buildCrossDistances(transforms) {
  // 12 × 11 × 10 × 9 positions for the four labeled edges, each with two orientations.
  const queue = new Uint32Array(190080);
  const distances = new Uint8Array(base ** 4).fill(255);
  distances[solvedCrossKey] = 0;
  queue[0] = solvedCrossKey;
  let next = 1;
  for (let cursor = 0; cursor < next; cursor++) {
    const key = queue[cursor];
    for (const transform of transforms) {
      const neighbor = followCross(key, transform);
      if (distances[neighbor] !== 255) continue;
      distances[neighbor] = distances[key] + 1;
      queue[next++] = neighbor;
    }
  }
  return distances;
}

function directCross(plan) {
  const transforms = turns.map((move) => transformFor([move]).edge);
  crossDistances ??= buildCrossDistances(transforms);
  const positions = [4, 5, 6, 7].map((piece) => plan.state.ep.indexOf(piece));
  let key = crossKey(...positions.map((position) => position * 2 + plan.state.eo[position]));
  while (key !== solvedCrossKey) {
    const move = transforms.findIndex((transform) => crossDistances[followCross(key, transform)] === crossDistances[key] - 1);
    if (move < 0) throw new Error('Could not plan the four cross edges.');
    plan.turn([turns[move]]);
    key = followCross(key, transforms[move]);
  }
}

const pairs = frameForSlot.map((frame) => ({
  frame,
  corner: cornerInFrame('DFR', frame),
  edge: edgeInFrame('FR', frame),
  location: ['front-right', 'back-right', 'back-left', 'front-left'][frame],
}));
const topTurns = ['U', "U'", 'U2'];
const triggerSequences = topTurns.flatMap((turn) => [["R", turn, "R'"], ["F'", turn, "F"]]);
const pairSolved = (state, pair) => cornerSolved(state, pair.corner) && edgeSolved(state, pair.edge);

function pairMoves(state, pair, legalFrames) {
  const candidates = topTurns.map((turn) => [turn]);
  for (const { frame } of legalFrames) {
    candidates.push(...triggerSequences.map((sequence) => movesInFrame(sequence, frame)));
  }
  const transforms = candidates.map(transformFor);
  const cornerPosition = state.cp.indexOf(pair.corner);
  const edgePosition = state.ep.indexOf(pair.edge);
  const start = (cornerPosition * 3 + state.co[cornerPosition]) * base + edgePosition * 2 + state.eo[edgePosition];
  const goal = pair.corner * 3 * base + pair.edge * 2;
  const queue = [start];
  const predecessor = new Int16Array(base ** 2).fill(-1);
  const lastMove = new Uint8Array(base ** 2);
  predecessor[start] = start;
  for (let cursor = 0; cursor < queue.length && predecessor[goal] < 0; cursor++) {
    const key = queue[cursor];
    const corner = Math.floor(key / base);
    const edge = key % base;
    for (const [index, transform] of transforms.entries()) {
      const next = transform.corner[corner] * base + transform.edge[edge];
      if (predecessor[next] !== -1) continue;
      predecessor[next] = key;
      lastMove[next] = index;
      queue.push(next);
    }
  }
  if (predecessor[goal] < 0) throw new Error('Could not pair and insert the next corner and edge.');
  const path = [];
  for (let key = goal; key !== start; key = predecessor[key]) path.push(candidates[lastMove[key]]);
  return path.reverse().flat();
}

function addF2LPairs(plan) {
  for (let attempt = 0; attempt < 4 && !layersSolved(plan.state); attempt++) {
    const unsolved = pairs.filter((pair) => !pairSolved(plan.state, pair));
    const options = unsolved.map((pair) => ({ pair, moves: pairMoves(plan.state, pair, unsolved) }));
    const { pair, moves } = options.reduce((shortest, option) => option.moves.length < shortest.moves.length ? option : shortest);
    plan.stage(`f2l-${pair.frame}`, `Insert the ${pair.location} pair`, 'Track the corner with the D color and the matching middle edge. The sequence positions and inserts both into their shared slot while preserving the cross and completed slots.', 'The corner and middle edge match the centers on both sides of the slot.', () => plan.turn(moves));
  }
}

const topAlignment = ['', 'U', "U'", 'U2'];
// Standard four-look cases, expressed using outer face turns.
// https://www.cubeskills.com/tutorials/4-look-last-layer
const centeredLeft = "B U L U' L' B'";
export const cfopAlgorithms = {
  edgeOrientation: [
    ['Line', makeTopCross],
    ['L shape', centeredLeft],
    ['Dot', `${makeTopCross} ${centeredLeft}`],
  ],
  cornerOrientation: [
    ['Sune', sune],
    ['Anti-Sune', "R U2 R' U' R U' R'"],
    ['H pattern', "R U2 R' U' R U R' U' R U' R'"],
    ['Pi pattern', "R U2 R2 U' R2 U' R2 U2 R"],
    ['T pattern', "R U R D R' U' R D' R2"],
    ['Bow tie', "R' F R B' R' F' R B"],
    ['Headlights', "R2 D R' U2 R D' R' U2 R'"],
  ],
  cornerPermutation: [
    ['Top alignment', ''],
    ['T perm', tPermutation],
    ['Y perm', "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  ],
  edgePermutation: [
    ['Ua perm', edgeCycle],
    ['Ub perm', "R2 U R U R' U' R' U' R' U R'"],
    // H and Z here are expressed with outer-layer turns so the grip stays fixed.
    ['H perm', 'R2 L2 D R2 L2 U2 R2 L2 D R2 L2'],
    ['Z perm', "R2 L2 D R2 L2 U R' L F2 R2 L2 B2 R' L U2"],
  ],
};

function addCaseStage(plan, { id, title, cases, instruction, check, goal, align = false }) {
  if (goal(plan.state)) return;
  const alignments = align ? topAlignment : [''];
  for (const [label, algorithm] of cases) {
    for (let frame = 0; frame < sideFaces.length; frame++) {
      const moves = movesInFrame(algorithm, frame);
      const afterAlgorithm = moves.length ? applyMoves(plan.state, moves) : plan.state;
      for (const adjustment of alignments) {
        const afterAlignment = adjustment ? applyMoves(afterAlgorithm, [adjustment]) : afterAlgorithm;
        if (!goal(afterAlignment)) continue;
        if (adjustment) moves.push(adjustment);
        return plan.stage(id, `${title} · ${label}`, instruction, check, () => plan.turn(moves));
      }
    }
  }
  throw new Error(`Could not recognize a case for ${title}.`);
}

function addCfopLastLayer(plan) {
  const { edgeOrientation, cornerOrientation, cornerPermutation, edgePermutation } = cfopAlgorithms;
  addCaseStage(plan, {
    id: 'cfop-oll-edges', title: 'OLL edges', cases: edgeOrientation,
    instruction: 'Look only at the four edge stickers around the top center. This case puts all four in the up-facing orientation.',
    check: 'The four top edges have the U-center color facing up.',
    goal: (state) => layersSolved(state) && orientedEdges(state),
  });
  addCaseStage(plan, {
    id: 'cfop-oll-corners', title: 'OLL corners', cases: cornerOrientation,
    instruction: 'Compare the corner stickers facing up and those on the sides. This sequence matches that pattern while keeping the top cross in place.',
    check: 'All nine up-facing stickers match the U center.',
    goal: (state) => layersSolved(state) && orientedEdges(state) && orientedCorners(state),
  });
  addCaseStage(plan, {
    id: 'cfop-pll-corners', title: 'PLL corners', cases: cornerPermutation, align: true,
    instruction: 'Compare the two top corners on each side. Their relative positions determine whether to swap adjacent corners, swap diagonal corners, or turn the top to line them up.',
    check: 'Both corner stickers in every top side row match the center.',
    goal: (state) => layersSolved(state) && orientedEdges(state) && matchedCorners(state),
  });
  addCaseStage(plan, {
    id: 'cfop-pll-edges', title: 'PLL edges', cases: edgePermutation,
    instruction: 'Look for a matching side to identify the direction of a three-edge cycle. With no matching side, the four edges trade places in opposing pairs (H) or neighboring pairs (Z).',
    check: 'All six faces are solid colors.',
    goal: (state) => layersSolved(state) && matchedCorners(state) && matchedEdges(state),
  });
}

/** Build a beginner layer-by-layer or CFOP plan. D is the cross color. */
export function buildMethodPlan(facelets, method) {
  if (method !== 'beginner' && method !== 'cfop') throw new Error('Choose Beginner or CFOP.');
  const stages = [];
  let activeMoves;
  const plan = {
    state: parseFacelets(facelets),
    turn(sequence, frame = 0) {
      const moves = movesInFrame(sequence, frame);
      this.state = applyMoves(this.state, moves);
      activeMoves.push(...moves);
    },
    stage(id, title, description, check, run) {
      activeMoves = [];
      run();
      if (activeMoves.length) stages.push({ id, title, description, check, moves: activeMoves });
    },
  };
  if (method === 'beginner') {
    if (!crossSolved(plan.state)) {
      plan.stage('daisy', 'Build the daisy', 'Lift the four edges with the D-center color into the top face. These stickers are the petals around the U center.', 'Four D-colored edge stickers surround the U center.', () => makeDaisy(plan));
      plan.stage('white-cross', 'Match and drop the petals', 'Align each petal with its matching side center and turn that face twice to move the edge to the bottom.', 'The bottom cross matches all four side centers.', () => daisyToCross(plan));
    }
    plan.stage('white-corners', 'Insert the bottom corners', 'Bring each bottom-color corner above the slot with its other two centers, then use the turn sequence that matches its orientation.', 'The bottom face and the lowest side rows are solved.', () => downCorners(plan));
    plan.stage('middle-layer', 'Insert the middle edges', 'Choose an edge with neither top nor bottom color. Align its side sticker and insert it into the left or right middle slot.', 'The bottom two rows match the centers on all four sides.', () => middleEdges(plan));
  } else {
    if (!crossSolved(plan.state)) {
      plan.stage('cfop-cross', 'Build the cross directly', 'Track all four bottom-color edges together. This sequence solves only their positions and orientations, so it can bypass the daisy.', 'Each bottom edge lines up with its side center.', () => directCross(plan));
    }
    addF2LPairs(plan);
  }
  if (!layersSolved(plan.state)) throw new Error('The first two layers could not be completed.');
  if (method === 'cfop') {
    addCfopLastLayer(plan);
  } else {
    plan.stage('yellow-cross', 'Make the top cross', 'Recognize the line, L, or dot made by the top-colored edges. The turn sequence is adjusted to the cube’s fixed front face.', 'The four top edges have the U-center color facing up.', () => orientTopEdges(plan));
    plan.stage('yellow-face', 'Finish the top face', 'Count the top-colored corners facing up. Use the Sune sequence from the matching side until all four corners face up.', 'All nine up-facing stickers match the U center.', () => orientTopCorners(plan));
    plan.stage('yellow-corners', 'Place the top corners', 'Look for same-color corner stickers on either side of a top row. Use them to identify which corners need to swap.', 'Both corner stickers in every top side row match the center.', () => placeTopCorners(plan));
    plan.stage('yellow-edges', 'Place the final edges', 'Cycle the remaining edges, keeping any aligned top edge in place when possible.', 'All six faces are solid colors.', () => placeTopEdges(plan));
  }
  if (!matchedCorners(plan.state) || !matchedEdges(plan.state)) throw new Error('The top layer could not be completed.');
  return { moves: stages.flatMap((stage) => stage.moves), stages };
}
