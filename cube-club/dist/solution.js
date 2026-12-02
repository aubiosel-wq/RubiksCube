import { Cube, invertMoves } from './cube.js';
import { faceletsToStickers } from './solver.js';
import { runSolutionJob } from './solver-worker.js';
import { t } from './i18n.js';
import { localizeSolverError, localizeStage } from './solve-locales.js';

const centerColors = { U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue' };
const faceNames = {
  U: ['top', '顶面', '上面'], R: ['right', '右面', '右面'], F: ['front', '正面', '正面'],
  D: ['bottom', '底面', '底面'], L: ['left', '左面', '左面'], B: ['back', '背面', '背面'],
};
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
  const face = t(...faceNames[move[0]]);
  const direction = move.endsWith('2') ? t('180° in either direction', '转动 180°（方向不限）', 'どちらかに180°')
    : move.endsWith("'") ? t('90° counterclockwise', '逆时针转动 90°', '反時計回りに90°')
      : t('90° clockwise', '顺时针转动 90°', '時計回りに90°');
  return t(`Turn the ${face} face ${direction}.`, `将${face}${direction}。`, `${face}を${direction}回します。`);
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
    byId('solution-stage-label').textContent = finished ? t('SOLVED', '已复原', '完成')
      : position === 0 ? t('STARTING STATE', '初始局面', '開始時の状態')
        : t(`AFTER MOVE ${position}`, `第 ${position} 步后`, `${position}手目の後`);
    const progress = `${position} / ${plan.moves.length}`;
    byId('solution-move-count').textContent = t(`${progress} moves`, `${progress} 步`, `${progress} 手`);
    byId('solution-playback').hidden = plan.moves.length === 0;
    next.disabled = finished || moving || playing;
    previous.disabled = position === 0 || moving || playing;
    play.disabled = !playing && (moving || finished || !stage || position >= stage.end);
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}<span>${playing ? t('Pause', '暂停', '一時停止') : t('Play this stage', '播放本阶段', 'この段階を再生')}</span>`;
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
      view.instruction.textContent = start === end ? t('This checkpoint is already met.', '已达到本阶段目标。', 'この段階の目標は達成済みです。')
        : finished ? t('All six faces are solved.', '六个面都已复原。', '6面すべてがそろいました。')
        : position < end && position >= start ? describeMove(instruction) : t('Stage complete.', '本阶段完成。', 'この段階が完了しました。');
    }
  }

  function showPlan(result) {
    plan = result;
    position = 0;
    let end = 0;
    stages = plan.stages.map((sourceStage) => {
      const stage = localizeStage(sourceStage, result.optimal);
      const start = end;
      end += stage.moves.length;
      return { ...stage, start, end };
    });
    activeStage = stepForMove(0);
    stopPlayback();
    total.hidden = false;
    const moveTotal = plan.moves.length;
    total.textContent = t(`${moveTotal} ${moveTotal === 1 ? 'TURN' : 'TURNS'}`, `${moveTotal} 步`, `${moveTotal} 手`);
    retry.hidden = method !== 'optimal' || result.optimal || pending?.longer;
    if (!plan.moves.length) showStatus(t('This cube is already solved.', '这个魔方已经复原。', 'このキューブはすでにそろっています。'), 'success');
    else if (method === 'optimal' && result.optimal) showStatus(t('Shortest solution verified.', '已证实为最短解。', '最短解と確認できました。'), 'success');
    else if (method === 'optimal') {
      const bound = result.lowerBound;
      const lower = Number.isInteger(bound) ? t(` At least ${bound} turns are needed.`, `至少需要 ${bound} 步。`, `少なくとも${bound}手が必要です。`) : '';
      showStatus(t(
        `Found a ${moveTotal}-turn solution. The search budget ended before it could prove a shortest solution.`,
        `找到一个 ${moveTotal} 步的解法。搜索达到上限，尚未证明它是最短解。`,
        `${moveTotal}手の解法が見つかりました。探索が上限に達したため、最短性は未確認です。`,
      ) + lower, 'warning');
    } else showStatus(t('Follow each stage in order on your physical cube. Select a stage to jump there in the 3D preview.', '按阶段顺序在手中的魔方上操作。点击某一阶段，可以让 3D 预览跳到那里。', '手元のキューブで各段階を順番に進めてください。段階を選ぶと3Dプレビューがその位置に移動します。'));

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
      length.textContent = moves.length
        ? t(`${moves.length} ${moves.length === 1 ? 'turn' : 'turns'}`, `${moves.length} 步`, `${moves.length} 手`)
        : t('Already met', '已达到', '達成済み');
      toggle.append(number, name, length);
      const detail = document.createElement('div');
      detail.id = `solution-stage-detail-${index}`;
      detail.className = 'solution-step-detail';
      const summary = document.createElement('p');
      summary.textContent = description;
      detail.append(summary);
      const strip = document.createElement('div');
      strip.className = 'move-strip';
      strip.setAttribute('aria-label', t('Stage move sequence', '本阶段动作序列', 'この段階の手順'));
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
      showStatus(localizeSolverError(error), 'warning');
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
      const bound = progress.lowerBound;
      showStatus(t(`Checking shortest solutions. Ruled out sequences under ${bound} turns.`, `正在验证最短解。已排除少于 ${bound} 步的序列。`, `最短解を確認中です。${bound}手未満の手順は除外できました。`));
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
    byId('solution-stage-label').textContent = t('STARTING STATE', '初始局面', '開始時の状態');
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
    showStatus(longer ? t('Checking for a proof. This can take a while for a deeply scrambled cube.', '正在验证最短性。深度打乱的局面可能需要较长时间。', '最短性を確認しています。大きく崩れたキューブでは時間がかかることがあります。')
      : method === 'optimal' ? t('Searching for a short sequence and checking whether it is the shortest…', '正在搜索步数较少的解法，并验证它是否最短…', '手数の少ない解法を探し、最短かどうかを確認しています…') : t('Building your move guide…', '正在生成操作导引…', '手順ガイドを作成中…'));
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
    getMethod: () => method,
    open(state, options = {}) {
      if (facelets !== state) cache.clear();
      facelets = state;
      startStickers = faceletsToStickers(facelets, centerColors);
      const back = byId('solution-return');
      back.href = options.returnUrl || '#scan';
      back.innerHTML = `${icon(options.returnUrl ? 'book' : 'scan')}${options.returnUrl ? t('Back to lesson', '返回课程', 'レッスンに戻る') : t('Review stickers', '检查贴纸', 'ステッカーを確認')}`;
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
