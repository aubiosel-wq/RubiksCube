import { Cube, invertMoves } from './cube.js';
import { faceletsToStickers } from './solver.js';
import { runSolutionJob } from './solver-worker.js';

const centerColors = { U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue' };
const faceNames = { U: 'top', R: 'right', F: 'front', D: 'bottom', L: 'left', B: 'back' };
const byId = (id) => document.getElementById(id);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

function makeWorker() {
  const embedded = byId('solver-worker-source');
  if (!embedded) return new Worker('./solver-worker.js', { type: 'module' });
  const url = URL.createObjectURL(new Blob([embedded.textContent], { type: 'text/javascript' }));
  try {
    return new Worker(url);
  } finally {
    // The worker loads the blob when constructed. It no longer needs its public URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function describeMove(move) {
  const direction = move.endsWith('2') ? '180° in either direction' : move.endsWith("'") ? '90° counterclockwise' : '90° clockwise';
  return `Turn the ${faceNames[move[0]]} face ${direction}.`;
}

export function mountSolution() {
  const cube = new Cube(byId('solution-canvas'));
  const methods = [...document.querySelectorAll('[data-method]')];
  const status = byId('solution-status');
  const total = byId('solution-total');
  const retry = byId('solution-retry');
  const cancel = byId('solution-cancel-search');
  const stepList = byId('solution-steps');
  const play = byId('solution-play-stage');
  const next = byId('solution-next-move');
  const previous = byId('solution-prev-move');
  const cache = new Map();
  let worker;
  let pending;
  let jobId = 0;
  let facelets;
  let startStickers;
  let method = 'beginner';
  let plan;
  let stages = [];
  let position = 0;
  let activeStage = 0;
  let stepElements = [];
  let playing = false;
  let moving = false;
  let playbackId = 0;

  function showStatus(message, kind = '') {
    status.textContent = message;
    status.dataset.kind = kind;
    status.hidden = !message;
  }

  function stopSearch() {
    if (!pending) return;
    worker?.terminate();
    worker = undefined;
    pending = undefined;
  }

  function stopPlayback(keepView = true) {
    playbackId += 1;
    playing = false;
    moving = false;
    if (!startStickers) return;
    cube.loadStickers(startStickers, { orientation: 'yellowUp', keepView });
    if (plan && position > 0) cube.play(plan.moves.slice(0, position), { duration: 0 });
  }

  function stepForMove(index) {
    const stage = stages.findIndex(({ end }) => index < end);
    return stage < 0 ? Math.max(0, stages.length - 1) : stage;
  }

  function refreshMoves() {
    if (!plan) return;
    const finished = position === plan.moves.length;
    const stage = stages[activeStage];
    byId('solution-stage-label').textContent = finished ? 'SOLVED' : position === 0 ? 'STARTING STATE' : `AFTER MOVE ${position}`;
    byId('solution-move-count').textContent = `${position} / ${plan.moves.length} moves`;
    byId('solution-playback').hidden = plan.moves.length === 0;
    next.disabled = finished || moving || playing;
    previous.disabled = position === 0 || moving || playing;
    play.disabled = !playing && (moving || finished || !stage || position >= stage.end);
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}<span>${playing ? 'Pause' : 'Play this stage'}</span>`;
    for (const [index, view] of stepElements.entries()) {
      const active = index === activeStage;
      const { start, end } = stages[index];
      view.row.classList.toggle('is-active', active);
      view.toggle.setAttribute('aria-expanded', active);
      view.detail.hidden = !active;
      view.number.innerHTML = position >= end ? icon('check') : `${index + 1}`;
      for (const [moveIndex, chip] of view.chips.entries()) {
        const offset = start + moveIndex;
        chip.classList.toggle('is-past', offset < position);
        chip.classList.toggle('is-current', offset === position && active);
        if (offset === position && active) chip.setAttribute('aria-current', 'step');
        else chip.removeAttribute('aria-current');
      }
      const instruction = plan.moves[position];
      view.instruction.textContent = start === end ? 'This checkpoint is already met.'
        : finished ? 'All six faces are solved.'
        : position < end && position >= start ? describeMove(instruction) : 'Stage complete.';
    }
  }

  function showPlan(result) {
    plan = result;
    position = 0;
    let end = 0;
    stages = plan.stages.map((stage) => {
      const start = end;
      end += stage.moves.length;
      return { ...stage, start, end };
    });
    activeStage = stepForMove(0);
    stopPlayback();
    total.hidden = false;
    total.textContent = `${plan.moves.length} ${plan.moves.length === 1 ? 'TURN' : 'TURNS'}`;
    retry.hidden = method !== 'optimal' || result.optimal || pending?.longer;
    if (!plan.moves.length) showStatus('This cube is already solved.', 'success');
    else if (method === 'optimal' && result.optimal) showStatus('Shortest solution verified.', 'success');
    else if (method === 'optimal') {
      const lower = Number.isInteger(result.lowerBound) ? ` At least ${result.lowerBound} turns are needed.` : '';
      showStatus(`Found a ${plan.moves.length}-turn solution. The search budget ended before it could prove a shortest solution.${lower}`, 'warning');
    } else showStatus('Follow each stage in order on your physical cube. Select a stage to jump there in the 3D preview.');

    stepElements = stages.map(({ title, description, check, moves, start }, index) => {
      const row = document.createElement('li');
      row.className = 'solution-step';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'solution-step-button';
      toggle.setAttribute('aria-controls', `solution-stage-detail-${index}`);
      const number = document.createElement('span');
      number.className = 'solution-step-number';
      number.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.className = 'solution-step-name';
      name.textContent = title;
      const length = document.createElement('span');
      length.className = 'solution-step-length';
      length.textContent = moves.length ? `${moves.length} ${moves.length === 1 ? 'turn' : 'turns'}` : 'Already met';
      toggle.append(number, name, length);
      const detail = document.createElement('div');
      detail.id = `solution-stage-detail-${index}`;
      detail.className = 'solution-step-detail';
      const summary = document.createElement('p');
      summary.textContent = description;
      detail.append(summary);
      const strip = document.createElement('div');
      strip.className = 'move-strip';
      strip.setAttribute('aria-label', 'Stage move sequence');
      const chips = moves.map((move) => {
        const chip = document.createElement('kbd');
        chip.textContent = move.replace("'", '′');
        return chip;
      });
      if (chips.length) {
        strip.replaceChildren(...chips);
        detail.append(strip);
      }
      const instruction = document.createElement('p');
      instruction.className = 'solution-instruction';
      instruction.setAttribute('aria-live', 'polite');
      detail.append(instruction);
      if (check) {
        const checkpoint = document.createElement('p');
        checkpoint.className = 'solution-check';
        checkpoint.textContent = check;
        detail.append(checkpoint);
      }
      row.append(toggle, detail);
      toggle.addEventListener('click', () => {
        activeStage = index;
        position = start;
        stopPlayback();
        refreshMoves();
      });
      return { row, toggle, number, detail, chips, instruction };
    });
    stepList.replaceChildren(...stepElements.map(({ row }) => row));
    refreshMoves();
  }

  function receive({ id, plan: result, progress, error }) {
    if (pending?.id !== id) return;
    if (error) {
      pending = undefined;
      cancel.hidden = true;
      showStatus(error, 'warning');
      return;
    }
    if (result) {
      cache.set(method, { result, longer: pending.longer });
      cancel.hidden = true;
      showPlan(result);
      pending = undefined;
      return;
    }
    if (Number.isInteger(progress?.lowerBound) && progress.lowerBound > 0) {
      showStatus(`Checking shortest solutions. Ruled out sequences under ${progress.lowerBound} turns.`);
    }
  }

  function fallback(job) {
    setTimeout(() => {
      if (pending?.id !== job.id) return;
      try {
        receive({ id: job.id, plan: runSolutionJob({ ...job, background: false }) });
        if (job.method === 'optimal') retry.hidden = true;
      } catch (error) {
        receive({ id: job.id, error: error instanceof Error ? error.message : 'The move guide could not be built.' });
      }
    }, 40);
  }

  function selectMethod(value, { longer = false } = {}) {
    if (!facelets) return;
    stopSearch();
    method = value;
    position = 0;
    plan = undefined;
    stopPlayback();
    methods.forEach((button) => button.setAttribute('aria-pressed', button.dataset.method === method));
    stepList.replaceChildren();
    byId('solution-stage-label').textContent = 'STARTING STATE';
    byId('solution-playback').hidden = true;
    total.hidden = true;
    retry.hidden = true;
    cancel.hidden = !longer;
    if (!longer && cache.has(method)) {
      const cached = cache.get(method);
      showPlan(cached.result);
      if (cached.longer) retry.hidden = true;
      return;
    }
    showStatus(longer ? 'Checking for a proof. This can take a while for a deeply scrambled cube.'
      : method === 'optimal' ? 'Searching for a short sequence and checking whether it is the shortest…' : 'Building your move guide…');
    const job = { id: ++jobId, facelets, method, longer };
    pending = job;
    try {
      if (!worker) {
        worker = makeWorker();
        worker.addEventListener('message', ({ data }) => receive(data));
        worker.addEventListener('error', (event) => {
          event.preventDefault();
          worker?.terminate();
          worker = undefined;
          if (pending) fallback(pending);
        });
      }
      worker.postMessage(job);
    } catch {
      worker?.terminate();
      worker = undefined;
      fallback(job);
    }
  }

  async function turn(direction) {
    if (!plan || moving || ![1, -1].includes(direction)) return false;
    const move = plan.moves[direction > 0 ? position : position - 1];
    if (!move) return false;
    const revision = playbackId;
    moving = true;
    refreshMoves();
    const duration = (move.endsWith('2') ? 420 : 300) / Number(byId('solution-speed').value);
    const success = await cube.turn(direction > 0 ? move : invertMoves([move])[0], { duration });
    if (revision !== playbackId) return false;
    moving = false;
    if (success) {
      position += direction;
      activeStage = stepForMove(position);
    }
    refreshMoves();
    return success;
  }

  for (const button of methods) {
    button.addEventListener('click', () => {
      if (button.dataset.method !== method || (!plan && !pending)) selectMethod(button.dataset.method);
    });
  }
  next.addEventListener('click', () => turn(1));
  previous.addEventListener('click', () => turn(-1));
  play.addEventListener('click', async () => {
    if (playing) {
      playing = false;
      refreshMoves();
      return;
    }
    const revision = playbackId;
    const stop = stages[activeStage].end;
    playing = true;
    while (playing && revision === playbackId && position < stop) {
      if (!await turn(1)) break;
    }
    if (revision !== playbackId) return;
    playing = false;
    refreshMoves();
  });
  byId('solution-restart').addEventListener('click', () => {
    position = 0;
    activeStage = stepForMove(0);
    stopPlayback();
    refreshMoves();
  });
  byId('solution-view-reset').addEventListener('click', () => cube.resetView());
  retry.addEventListener('click', () => selectMethod('optimal', { longer: true }));
  cancel.addEventListener('click', () => selectMethod('optimal'));

  return {
    open(state, options = {}) {
      if (facelets !== state) cache.clear();
      facelets = state;
      startStickers = faceletsToStickers(facelets, centerColors);
      const back = byId('solution-return');
      back.href = options.returnUrl || '#scan';
      back.innerHTML = `${icon(options.returnUrl ? 'book' : 'scan')}${options.returnUrl ? 'Back to lesson' : 'Review stickers'}`;
      cube.loadStickers(startStickers, { orientation: 'yellowUp' });
      selectMethod(options.method || 'beginner');
    },
    pause() {
      stopSearch();
      if (moving) stopPlayback();
      playing = false;
    },
  };
}
