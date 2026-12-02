import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Cube } from '../dist/cube.js';
import { buildCubeGraph, pathToState } from '../dist/graph.js';
import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS, stickersToFacelets } from '../dist/solver.js';

for (const [preset, count, maxDistance] of [['adjacent', 12, 6], ['opposite', 4, 2]]) {
  test(`${preset} half-turn graph is complete and every shortest path replays`, () => {
    const { nodes, edges, generators, maxDistance: actualMax } = buildCubeGraph(preset);
    assert.equal(nodes.length, count);
    assert.equal(new Set(nodes.map(({ facelets }) => facelets)).size, count);
    assert.equal(edges.length, count);
    assert.equal(actualMax, maxDistance);
    const canvas = { getContext: () => null };
    const cube = new Cube(canvas, { interactive: false });

    // An independent expansion records only the distance for each state.
    let frontier = new Set([SOLVED_FACELETS]);
    const distances = new Map([[SOLVED_FACELETS, 0]]);
    for (let depth = 1; frontier.size; depth += 1) {
      const next = new Set();
      for (const facelets of frontier) {
        for (const move of generators) {
          const state = formatFacelets(applyMoves(parseFacelets(facelets), [move]));
          if (!distances.has(state)) next.add(state);
        }
      }
      for (const state of next) distances.set(state, depth);
      frontier = next;
    }
    assert.equal(distances.size, count);

    for (const [index, { facelets, depth }] of nodes.entries()) {
      const path = pathToState(nodes, index);
      assert.equal(path.length, depth);
      assert.equal(depth, distances.get(facelets));
      const moves = path.map(({ move }) => move);
      cube.reset(moves, { orientation: 'yellowUp' });
      assert.equal(stickersToFacelets(cube.getStickers()), facelets);
      for (const { source, target, move } of path) {
        assert.ok(edges.some((edge) => edge.move === move &&
          (edge.source === source && edge.target === target || edge.source === target && edge.target === source)));
      }
    }
    cube.dispose();
  });
}
