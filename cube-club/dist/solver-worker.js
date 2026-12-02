import { solveFacelets } from './solver.js';
import { buildMethodPlan } from './methods.js';

export function runSolutionJob({ facelets, method, longer = false, background = true }, onProgress) {
  if (method !== 'optimal') return buildMethodPlan(facelets, method);

  const limit = background ? (longer ? Infinity : 5000) : 2200;
  const result = solveFacelets(facelets, {
    mode: 'optimal', maxExactMs: limit, maxExactNodes: longer && background ? Infinity : 24000000, onProgress,
  });
  const { moves, optimal } = result;
  return {
    ...result,
    stages: [{
      id: 'shortest',
      title: optimal ? 'Proven shortest sequence' : 'Two-phase solution',
      description: optimal
        ? 'The search ruled out every shorter sequence in the half-turn metric. A turn of 90° or 180° counts as one move.'
        : 'The two-phase search found this solution. The exact search reached its time or work limit before proving the minimum.',
      check: 'Each of the six faces should be one solid color.',
      moves,
    }],
  };
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.addEventListener('message', ({ data }) => {
    const { id } = data;
    try {
      const plan = runSolutionJob(data, (progress) => globalThis.postMessage({ id, progress }));
      globalThis.postMessage({ id, plan });
    } catch (error) {
      globalThis.postMessage({ id, error: error instanceof Error ? error.message : 'The move guide could not be built.' });
    }
  });
}
