import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS, validateFacelets } from './solver.js';
import { t } from './i18n.js';
import { localizeSolverError } from './solve-locales.js';

const colors = {
  U: ['Yellow', '黄色', '黄色', '#f6cb35'],
  R: ['Orange', '橙色', 'オレンジ', '#f68a3d'],
  F: ['Green', '绿色', '緑', '#19a877'],
  D: ['White', '白色', '白', '#f7f6ef'],
  L: ['Red', '红色', '赤', '#e96065'],
  B: ['Blue', '蓝色', '青', '#4178d6'],
};
const colorName = (face) => t(...colors[face].slice(0, 3));
const lowerColor = (face) => colorName(face).toLowerCase();
const faceName = (face) => t(`${colorName(face)} face`, `${colorName(face)}面`, `${colorName(face)}の面`);
const completedCount = (count) => t(`${count} / 6 faces`, `${count} / 6 面`, `${count} / 6 面`);
const colorList = (faces) => t(faces.map(lowerColor).join(', '), faces.map(faceName).join('、'), faces.map(faceName).join('、'));
const faceOrder = ['F', 'R', 'B', 'L', 'U', 'D'];
const solverOrder = 'URFDLB';
const orientations = {
  F: ['U', 'R', 'right'],
  R: ['U', 'F', 'left'],
  B: ['U', 'L', 'right'],
  L: ['U', 'F', 'right'],
  U: ['B', 'F', 'below'],
  D: ['F', 'B', 'below'],
};
const referenceColors = {
  U: [[255, 210, 15], [250, 220, 60]],
  R: [[255, 116, 20], [255, 150, 40]],
  F: [[17, 155, 91], [60, 170, 90]],
  D: [[240, 241, 232], [244, 228, 190]],
  L: [[222, 32, 39], [225, 65, 38]],
  B: [[35, 101, 203], [42, 107, 180]],
};
const calibrationFrames = 6;
const minimumColorMargin = 0.035;
const example = "R U2 F' L D B2 R' U";
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const cameraIcon = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5a2 2 0 0 1 2-2h3l1.3-2h5.4l1.3 2h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.8" r="4"/></svg>`;
const emptyCell = () => ({ face: null, rgb: null, fixed: false, uncertain: false });

function chromaticity(rgb) {
  const total = rgb[0] + rgb[1] + rgb[2];
  return total ? rgb.map((channel) => channel / total) : [0, 0, 0];
}

function colorDistance([r, g, b], [targetR, targetG, targetB]) {
  return Math.hypot(r - targetR, g - targetG, b - targetB);
}

function adequatelyLit(rgb) {
  return Math.max(...rgb) >= 48 && rgb[0] + rgb[1] + rgb[2] >= 110;
}

/** Rank the six sticker colors, using measured centers when available. */
export function rankColors(rgb, calibrated = {}) {
  const color = chromaticity(rgb);
  return [...solverOrder].map((face) => {
    const references = calibrated[face] ? [calibrated[face]] : referenceColors[face];
    return { face, score: Math.min(...references.map((reference) => colorDistance(color, chromaticity(reference)))) };
  }).sort((left, right) => left.score - right.score);
}

function measuredCenters(faces, includeUnverified = false) {
  return Object.fromEntries([...solverOrder].flatMap((face) => {
    const center = faces[face][4];
    return center.rgb && (includeUnverified || !center.unverified) ? [[face, center.rgb]] : [];
  }));
}

function similarCenterPairs(measured) {
  const entries = Object.entries(measured);
  return entries.flatMap(([face, rgb], index) => entries.slice(index + 1)
    .filter(([, other]) => colorDistance(chromaticity(rgb), chromaticity(other)) < 0.05)
    .map(([other]) => [face, other]));
}

/** Check a live center against independent references before it enters calibration. */
export function identifyCenter(rgb, measured = {}) {
  if (!adequatelyLit(rgb)) return { reason: 'dark' };
  const ranked = rankColors(rgb);
  const [best, second] = ranked;
  const learned = rankColors(rgb, measured);
  const known = learned[0];
  if (measured[known.face] && known.score < 0.045 && learned[1].score - known.score >= minimumColorMargin) {
    return { face: known.face };
  }
  if (best.score > 0.14 || second.score - best.score < minimumColorMargin) return { reason: 'unclear' };
  return { face: best.face };
}

/** Track several consistent frames and average their centers in chromaticity space. */
export function trackCameraFrame(samples, expected, measured = {}, previous) {
  if (samples?.length !== 9) return { reason: 'align' };
  if (samples.some(({ rgb }) => !adequatelyLit(rgb))) return { reason: 'dark' };
  if (samples.some(({ spread }) => spread >= 40)) return { reason: 'glare' };
  const detected = identifyCenter(samples[4].rgb, measured);
  if (!detected.face) return detected;
  if (detected.face !== expected) return { reason: 'wrong', detected: detected.face };

  const colors = samples.map(({ rgb }) => chromaticity(rgb));
  const stable = previous?.expected === expected && colors.every((color, index) =>
    colorDistance(color, previous.anchor[index]) <= (index === 4 ? 0.045 : 0.08));
  const count = stable ? Math.min(previous.count + 1, calibrationFrames) : 1;
  const center = stable
    ? colors[4].map((channel, index) => previous.center[index] * 0.75 + channel * 0.25)
    : colors[4];
  const centerTotal = samples[4].rgb.reduce((sum, channel) => sum + channel, 0);
  return {
    expected,
    anchor: stable ? previous.anchor : colors,
    center,
    centerRgb: center.map((channel) => channel * centerTotal),
    count,
    ready: count === calibrationFrames,
  };
}

function median(values) {
  values.sort((left, right) => left - right);
  return values[Math.floor(values.length / 2)];
}

/** Take a median over the middle of each sticker, avoiding seams and small glare patches. */
export function readStickerGrid({ data, width, height }) {
  const samples = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const channels = [[], [], []];
      for (let j = 0; j < 9; j++) {
        const y = Math.min(height - 1, Math.floor((row + 0.27 + j * 0.46 / 8) * height / 3));
        for (let i = 0; i < 9; i++) {
          const x = Math.min(width - 1, Math.floor((col + 0.27 + i * 0.46 / 8) * width / 3));
          const index = (y * width + x) * 4;
          for (let channel = 0; channel < 3; channel++) channels[channel].push(data[index + channel]);
        }
      }
      const rgb = channels.map(median);
      const spread = channels.reduce((sum, channel) => sum + channel[64] - channel[16], 0) / 3;
      samples.push({ rgb, spread });
    }
  }
  return samples;
}

// Hungarian assignment links each detected sticker to one available color slot.
function minimumCostAssignment(costs) {
  const size = costs.length;
  const rowCosts = new Float64Array(size + 1);
  const colCosts = new Float64Array(size + 1);
  const owners = new Int16Array(size + 1);
  const previous = new Int16Array(size + 1);
  for (let row = 1; row <= size; row++) {
    owners[0] = row;
    const min = new Float64Array(size + 1).fill(Infinity);
    const visited = new Uint8Array(size + 1);
    let col = 0;
    do {
      visited[col] = 1;
      const owner = owners[col];
      let delta = Infinity;
      let next = 0;
      for (let i = 1; i <= size; i++) {
        if (visited[i]) continue;
        const score = costs[owner - 1][i - 1] - rowCosts[owner] - colCosts[i];
        if (score < min[i]) {
          min[i] = score;
          previous[i] = col;
        }
        if (min[i] < delta) {
          delta = min[i];
          next = i;
        }
      }
      for (let i = 0; i <= size; i++) {
        if (visited[i]) {
          rowCosts[owners[i]] += delta;
          colCosts[i] -= delta;
        } else min[i] -= delta;
      }
      col = next;
    } while (owners[col]);
    do {
      const next = previous[col];
      owners[col] = owners[next];
      col = next;
    } while (col);
  }
  const assignment = new Int16Array(size);
  for (let col = 1; col <= size; col++) assignment[owners[col] - 1] = col - 1;
  return assignment;
}

/** Update detected stickers after bringing another face's measured center into calibration. */
export function calibrateStickers(faces) {
  const measured = measuredCenters(faces, true);
  const closePairs = similarCenterPairs(measured);
  const fixedCounts = Object.fromEntries([...solverOrder].map((face) => [face, 0]));
  const pending = [];
  let missing = 0;
  for (const face of solverOrder) {
    const center = faces[face][4];
    center.uncertain = !!center.unverified || closePairs.some((pair) => pair.includes(face));
    for (const cell of faces[face]) {
      if (cell.fixed) fixedCounts[cell.face]++;
      else if (cell.rgb) pending.push(cell);
      else missing++;
    }
  }
  const ranked = pending.map((cell) => rankColors(cell.rgb, measured));
  const slots = Object.entries(fixedCounts).flatMap(([face, count]) => Array(Math.max(0, 9 - count)).fill(face));
  let assignments;
  if (pending.length && !missing && slots.length === pending.length) {
    const costs = ranked.map((row) => {
      const scores = Object.fromEntries(row.map(({ face, score }) => [face, score]));
      return slots.map((face) => scores[face]);
    });
    assignments = minimumCostAssignment(costs);
  }
  pending.forEach((cell, index) => {
    const [best, next] = ranked[index];
    cell.face = assignments ? slots[assignments[index]] : best.face;
    cell.uncertain = cell.face !== best.face || next.score - best.score < minimumColorMargin || best.score > 0.14 ||
      !adequatelyLit(cell.rgb) || cell.spread > 37;
  });
  return closePairs;
}

const layout = () => `
  <div class="scan-layout">
    <section class="scan-card scan-camera-card" aria-labelledby="camera-card-title">
      <header class="scan-card-header">
        <h2 id="camera-card-title">${cameraIcon} ${t('Camera scan', '摄像头扫描', 'カメラで読み取る')}</h2>
        <span class="scan-camera-state" id="scan-camera-state">${t('Camera off', '摄像头已关闭', 'カメラ停止中')}</span>
      </header>
      <div class="scan-preview" id="scan-preview" data-active="false">
        <video id="scan-video" autoplay playsinline muted aria-hidden="true"></video>
        <div class="scan-placeholder" id="scan-placeholder">
          <span class="scan-camera-emblem">${cameraIcon}</span>
          <strong>${t('Scan all six faces', '扫描全部六个面', '6面すべてを読み取る')}</strong>
          <span>${t('Align one face at a time with the guide.', '每次将一个面对准取景框。', 'ガイドに1面ずつ合わせてください。')}</span>
        </div>
        <span class="scan-frame-state" id="scan-frame-state" hidden></span>
        <div class="scan-frame" id="scan-frame" hidden aria-hidden="true">
          ${'<span></span>'.repeat(9)}
        </div>
      </div>
      <div class="scan-camera-controls">
        <div class="scan-camera-actions">
          <button class="button button-primary" type="button" id="scan-camera-toggle">${cameraIcon}<span>${t('Start camera', '启动摄像头', 'カメラを起動')}</span></button>
          <button class="button button-secondary" type="button" id="scan-capture" disabled>${icon('grid')} ${t('Capture face', '拍摄此面', 'この面を撮影')}</button>
          <label class="scan-auto"><input id="scan-auto" type="checkbox" checked> ${t('Auto capture', '自动拍摄', '自動撮影')}</label>
        </div>
        <p class="scan-orient" id="scan-orient"></p>
        <p class="scan-camera-message" id="scan-camera-message" role="status"></p>
        <p class="scan-privacy">${t('Camera processing stays on this device.', '摄像头画面仅在本机处理。', 'カメラの映像はこの端末内で処理されます。')}</p>
      </div>
    </section>
    <section class="scan-card scan-review-card" aria-labelledby="scan-review-title">
      <header class="scan-card-header">
        <h2 id="scan-review-title">${icon('grid')} ${t('Review stickers', '检查贴纸', 'ステッカーを確認')}</h2>
        <span class="scan-count" id="scan-count">${t('0 / 6 faces', '0 / 6 面', '0 / 6 面')}</span>
      </header>
      <div class="scan-review-body">
        <div class="scan-faces" id="scan-faces" role="group" aria-label="${t('Cube face', '魔方面', 'キューブの面')}"></div>
        <div class="scan-edit-heading"><h3 id="scan-grid-heading">${t('Green face', '绿色面', '緑の面')}</h3><button class="icon-button" id="scan-rotate" type="button" title="${t('Rotate stickers 90 degrees clockwise', '将贴纸顺时针旋转 90°', 'ステッカーを時計回りに90°回す')}" aria-label="${t('Rotate stickers 90 degrees clockwise', '将贴纸顺时针旋转 90°', 'ステッカーを時計回りに90°回す')}">${icon('reset')}</button></div>
        <div class="scan-grid" id="scan-grid" role="group" aria-labelledby="scan-grid-heading"></div>
        <p class="scan-edit-help">${t('Pick a color, then select a sticker.', '先选颜色，再点选贴纸。', '色を選んで、変更するステッカーを選択してください。')}</p>
        <div class="scan-palette" id="scan-palette" role="group" aria-label="${t('Sticker color', '贴纸颜色', 'ステッカーの色')}"></div>
        <p class="scan-validation" id="scan-validation" role="status"></p>
        <div class="scan-review-actions">
          <button class="button button-secondary" type="button" id="scan-next">${t('Next face', '下一面', '次の面')}</button>
          <button class="button button-primary" type="button" id="scan-solve" disabled>${icon('check')} ${t('Use this cube', '用此局面求解', 'この状態で解く')}</button>
        </div>
        <div class="scan-utilities">
          <button class="text-button" type="button" id="scan-example">${t('Load example', '载入示例', 'サンプルを読み込む')}</button>
          <button class="text-button" type="button" id="scan-clear">${t('Clear stickers', '清空贴纸', 'ステッカーを消去')}</button>
        </div>
      </div>
    </section>
  </div>`;

function newFaces() {
  return Object.fromEntries(faceOrder.map((face) => [face, Array.from({ length: 9 }, (_, index) =>
    index === 4 ? { ...emptyCell(), face, fixed: true } : emptyCell())]));
}

function getInstructions(face) {
  const [top, side, direction] = orientations[face];
  const name = colorName(face);
  const topColor = lowerColor(top);
  const sideColor = lowerColor(side);
  const enDirection = direction === 'below' ? `and ${sideColor} center below` : `with ${sideColor} on the ${direction}`;
  const zhDirection = { below: '下方', right: '右侧', left: '左侧' }[direction];
  const jaDirection = { below: '下', right: '右', left: '左' }[direction];
  return t(
    `${name} center toward the camera. Keep the ${topColor} center above ${enDirection}.`,
    `将${name}中心块朝向摄像头。${topColor}中心块朝上，${sideColor}中心块在${zhDirection}。`,
    `${name}のセンターをカメラに向け、${topColor}のセンターを上に、${sideColor}のセンターを${jaDirection}にしてください。`,
  );
}

function cameraError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return t('Camera access was blocked. Allow it in your browser or enter the colors by hand.', '浏览器禁止了摄像头访问。请授权，或手动输入颜色。', 'カメラへのアクセスが拒否されました。ブラウザーで許可するか、色を手入力してください。');
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') return t('No camera was found. You can still enter the colors by hand.', '未找到摄像头。仍可手动输入颜色。', 'カメラが見つかりません。色は手入力できます。');
  if (error?.name === 'NotReadableError') return t('The camera is busy. Close other apps using it or enter the colors by hand.', '摄像头正忙。请关闭正在使用它的应用，或手动输入颜色。', 'カメラは使用中です。カメラを使っているアプリを閉じるか、色を手入力してください。');
  return t('The camera could not start. You can still enter the colors by hand.', '无法启动摄像头。仍可手动输入颜色。', 'カメラを起動できませんでした。色は手入力できます。');
}

export function mountScanner(container, { onSolve = () => {}, onStatus = () => {} } = {}) {
  container.innerHTML = layout();
  const find = (name) => container.querySelector(`#scan-${name}`);
  const video = find('video');
  const frame = find('frame');
  const preview = find('preview');
  const scratch = container.ownerDocument.createElement('canvas');
  scratch.width = scratch.height = 144;
  const context = scratch.getContext('2d', { willReadFrequently: true });
  const facesUi = new Map();
  const paletteUi = new Map();
  const stickersUi = [];
  let faces = newFaces();
  let face = 'F';
  let paint = 'F';
  let validFacelets = '';
  let stream = null;
  let revision = 0;
  let started = false;
  let timer;
  let calibration;
  let armAt = 0;

  for (const letter of faceOrder) {
    const name = colorName(letter);
    const color = colors[letter][3];
    const button = container.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'scan-face';
    button.style.setProperty('--sticker', color);
    button.innerHTML = `<span class="scan-swatch" aria-hidden="true"></span><span>${name}</span><span class="scan-face-mark" aria-hidden="true">${icon('check')}</span>`;
    button.addEventListener('click', () => selectFace(letter));
    facesUi.set(letter, button);
    find('faces').append(button);
  }
  for (let index = 0; index < 9; index++) {
    const button = container.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'scan-sticker';
    if (index === 4) button.disabled = true;
    button.addEventListener('click', () => {
      faces[face][index] = { ...emptyCell(), face: paint, fixed: true };
      if (!isComplete(face)) armScanner();
      render();
    });
    stickersUi.push(button);
    find('grid').append(button);
  }
  for (const letter of faceOrder) {
    const name = colorName(letter);
    const color = colors[letter][3];
    const button = container.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'scan-color';
    button.style.setProperty('--sticker', color);
    button.innerHTML = `<span class="scan-swatch" aria-hidden="true"></span>${name}`;
    button.addEventListener('click', () => { paint = letter; renderPalette(); });
    paletteUi.set(letter, button);
    find('palette').append(button);
  }

  function isComplete(letter) { return faces[letter].every((cell) => cell.face); }

  function armScanner(wait = 230) {
    calibration = undefined;
    armAt = performance.now() + wait;
    frameStatus('');
  }

  function selectFace(letter) {
    face = letter;
    paint = letter;
    updateCameraMessage('');
    armScanner();
    render();
  }

  function renderPalette() {
    for (const [letter, button] of paletteUi) button.setAttribute('aria-pressed', String(letter === paint));
  }

  function render() {
    const closePairs = calibrateStickers(faces);
    const complete = faceOrder.filter(isComplete).length;
    for (const [letter, button] of facesUi) {
      button.dataset.complete = isComplete(letter);
      button.setAttribute('aria-pressed', String(letter === face));
      button.setAttribute('aria-label', faceName(letter) + (isComplete(letter) ? t(', filled', '，已填满', '、入力済み') : ''));
    }
    find('grid-heading').textContent = faceName(face);
    find('orient').textContent = getInstructions(face);
    find('count').textContent = completedCount(complete);
    find('next').disabled = complete === 6 && face === faceOrder.at(-1);
    find('rotate').disabled = faces[face].every(({ face }, index) => index === 4 || !face);
    for (const [index, button] of stickersUi.entries()) {
      const cell = faces[face][index];
      const name = cell.face ? colorName(cell.face) : t('Unfilled', '未填写', '未入力');
      button.dataset.filled = !!cell.face;
      button.dataset.uncertain = cell.uncertain;
      button.style.setProperty('--sticker', cell.face ? colors[cell.face][3] : 'transparent');
      button.textContent = cell.face ? name[0] : '';
      const row = Math.floor(index / 3) + 1;
      const col = index % 3 + 1;
      const fixed = index === 4 ? t(', fixed center', '，固定中心块', '、固定センター') : '';
      const uncertain = cell.uncertain ? t(', check color', '，请确认颜色', '、色を確認') : '';
      button.setAttribute('aria-label', t(`${name}, row ${row}, column ${col}`, `${name}，第 ${row} 行第 ${col} 列`, `${name}、${row}行${col}列`) + fixed + uncertain);
    }
    renderPalette();
    renderValidation(complete, closePairs);
  }

  function renderValidation(complete, closePairs) {
    const status = find('validation');
    const uncertain = faceOrder.filter((letter) => faces[letter].some((cell) => cell.uncertain));
    validFacelets = '';
    let message = t('Scan the faces or fill all stickers by hand.', '扫描各面，或手动填入所有贴纸的颜色。', '各面を読み取るか、すべてのステッカーの色を手入力してください。');
    let type = 'neutral';
    if (complete === 6) {
      const value = [...solverOrder].flatMap((letter) => faces[letter].map((cell) => cell.face)).join('');
      try {
        validateFacelets(value);
        validFacelets = value;
        type = uncertain.length ? 'warning' : 'success';
        message = uncertain.length
          ? t(`Valid cube. Review outlined stickers on ${colorList(uncertain)}.`, `局面有效。请检查${colorList(uncertain)}上带边框的贴纸。`, `解ける状態です。${colorList(uncertain)}で枠の付いたステッカーを確認してください。`)
          : t('Valid cube. Ready to choose a tutorial.', '局面有效。可以选择求解教程。', '解ける状態です。解き方を選択できます。');
      } catch (error) {
        type = 'warning';
        const check = uncertain.length
          ? t(` Check the outlined stickers on ${colorList(uncertain)}.`, `请检查${colorList(uncertain)}上带边框的贴纸。`, `${colorList(uncertain)}で枠の付いたステッカーを確認してください。`)
          : t(' Check the colors and face alignment.', '请检查贴纸颜色和各面的方向。', '色と面の向きを確認してください。');
        message = localizeSolverError(error.message) + check;
      }
    } else if (uncertain.length) {
      type = 'warning';
      message = t('Review outlined stickers as other face centers are scanned.', '扫描其他面的中心块时，请检查已有边框的贴纸。', '残りの面を読み取りながら、枠の付いたステッカーを確認してください。');
    }
    if (closePairs.length) {
      const [first, second] = closePairs[0].map(lowerColor);
      message += t(` The ${first} and ${second} centers look similar. Try rescanning them in even light.`, `${first}和${second}中心块看起来相近。请在光照均匀处重新扫描。`, `${first}と${second}のセンターの色が似ています。光が均一に当たる場所で読み取り直してください。`);
      type = 'warning';
    }
    if (status.textContent !== message) status.textContent = message;
    status.dataset.type = type;
    find('solve').disabled = !validFacelets;
    onStatus({ complete, valid: !!validFacelets });
  }

  function updateCameraMessage(message, warning = false) {
    const status = find('camera-message');
    status.textContent = message;
    status.dataset.type = warning ? 'warning' : 'neutral';
  }

  function frameStatus(message, progress = false) {
    const status = find('frame-state');
    if (status.textContent !== message) status.textContent = message;
    status.dataset.progress = progress;
    status.hidden = !message;
  }

  function setCameraUi(state) {
    find('camera-state').textContent = state;
    find('camera-state').dataset.live = Boolean(stream);
    find('camera-toggle').querySelector('span').textContent = started || stream ? t('Stop camera', '关闭摄像头', 'カメラを停止') : t('Start camera', '启动摄像头', 'カメラを起動');
    find('capture').disabled = !stream;
    find('placeholder').hidden = Boolean(stream);
    frame.hidden = !stream;
    preview.dataset.active = Boolean(stream);
  }

  function pause() {
    revision++;
    started = false;
    clearTimeout(timer);
    for (const track of stream?.getTracks() || []) track.stop();
    stream = null;
    video.srcObject = null;
    armScanner();
    setCameraUi(t('Camera off', '摄像头已关闭', 'カメラ停止中'));
    updateCameraMessage('');
  }

  async function startCamera() {
    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      updateCameraMessage(t('Camera access needs a secure page such as this site on HTTPS or a localhost preview. Enter colors by hand here.', '摄像头需要 HTTPS 页面或 localhost 预览等安全环境。当前可手动输入颜色。', 'カメラには HTTPS や localhost プレビューなどの安全なページが必要です。ここでは色を手入力してください。'), true);
      return;
    }
    const request = ++revision;
    started = true;
    setCameraUi(t('Starting camera', '正在启动摄像头', 'カメラを起動中'));
    updateCameraMessage(t('Allow camera access when your browser asks.', '浏览器提示时，请允许访问摄像头。', 'ブラウザーに求められたら、カメラへのアクセスを許可してください。'));
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      if (revision !== request) {
        for (const track of opened.getTracks()) track.stop();
        return;
      }
      stream = opened;
      video.srcObject = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (revision !== request) return;
          pause();
          updateCameraMessage(t('Camera access ended. Restart the camera or continue manually.', '摄像头访问已结束。请重启摄像头或继续手动输入。', 'カメラへのアクセスが終了しました。再起動するか手入力を続けてください。'), true);
        });
      }
      await video.play();
      if (revision !== request) return;
      started = false;
      setCameraUi(t('Camera live', '摄像头运行中', 'カメラ動作中'));
      updateCameraMessage(t('Center the nine stickers in the frame.', '将九张贴纸对准取景框。', '9枚のステッカーをガイドに合わせてください。'));
      armScanner();
      tick(request);
    } catch (error) {
      if (revision !== request) return;
      pause();
      updateCameraMessage(cameraError(error), true);
    }
  }

  function readFrame() {
    if (!stream || !video.videoWidth || video.readyState < 2 || !context) return null;
    const view = video.getBoundingClientRect();
    const guide = frame.getBoundingClientRect();
    if (!view.width || !guide.width) return null;
    const scale = Math.max(view.width / video.videoWidth, view.height / video.videoHeight);
    const offsetX = (view.width - video.videoWidth * scale) / 2;
    const offsetY = (view.height - video.videoHeight * scale) / 2;
    const x = (guide.left - view.left - offsetX) / scale;
    const y = (guide.top - view.top - offsetY) / scale;
    context.drawImage(video, x, y, guide.width / scale, guide.height / scale, 0, 0, scratch.width, scratch.height);
    return readStickerGrid(context.getImageData(0, 0, scratch.width, scratch.height));
  }

  function capture(samples, state = trackCameraFrame(samples, face, measuredCenters(faces), calibration)) {
    if (state.reason === 'align' || state.reason === 'dark') {
      updateCameraMessage(t('The frame is too dark or still loading. Move into even light and try again.', '画面太暗或仍在加载。请移到光照均匀处重试。', '映像が暗いか、まだ準備中です。光が均一に当たる場所で再試行してください。'), true);
      return;
    }
    if (state.reason === 'glare') {
      updateCameraMessage(t('The sticker areas have uneven light or cross the grid lines. Realign the cube and try again.', '贴纸光照不均或没有对准网格。请重新对齐魔方后重试。', '光の当たり方にむらがあるか、ステッカーがガイドからずれています。合わせ直して再試行してください。'), true);
      return;
    }
    if (state.reason === 'wrong') {
      const seen = lowerColor(state.detected);
      const expected = lowerColor(face);
      updateCameraMessage(t(`Center looks ${seen}. Show the ${expected} face and try again.`, `检测到中心块像是${seen}。请对准${expected}面后重试。`, `${seen}のセンターに見えます。${expected}の面を向け直してください。`), true);
      return;
    }
    const current = face;
    const unverified = state.reason === 'unclear';
    faces[current] = samples.map(({ rgb, spread }, index) => index === 4
      ? { ...emptyCell(), face: current, fixed: true, rgb: state.centerRgb || rgb, unverified }
      : { ...emptyCell(), rgb, spread });
    const next = nextUnfilled(current);
    if (next && !unverified) selectFace(next);
    else render();
    const label = colorName(current);
    const message = unverified ? t(`${label} face captured manually. Check its center color before continuing.`, `已手动拍摄${label}面。继续前请确认中心块颜色。`, `${label}の面を手動で撮影しました。続ける前にセンターの色を確認してください。`)
      : next ? t(`${label} face captured.`, `已拍摄${label}面。`, `${label}の面を撮影しました。`) : t('All six faces captured. Review the sticker colors.', '六个面都已拍摄。请检查贴纸颜色。', '6面すべてを撮影しました。ステッカーの色を確認してください。');
    if (!next) pause();
    updateCameraMessage(message, unverified);
    frameStatus('');
  }

  function nextUnfilled(current) {
    const index = faceOrder.indexOf(current);
    for (let offset = 1; offset < faceOrder.length; offset++) {
      const letter = faceOrder[(index + offset) % faceOrder.length];
      if (!isComplete(letter)) return letter;
    }
    return null;
  }

  function tick(request) {
    if (revision !== request || !stream) return;
    const now = performance.now();
    if (find('auto').checked && now >= armAt && !isComplete(face) && faces[face].every((cell, index) => index === 4 || !cell.fixed)) {
      const samples = readFrame();
      const state = trackCameraFrame(samples, face, measuredCenters(faces), calibration);
      calibration = state.reason ? undefined : state;
      const messages = {
        align: t('Align the stickers', '对齐贴纸', 'ステッカーを合わせる'),
        dark: t('Move into better light', '移到光线更好的地方', '明るい場所に移動'),
        glare: t('Realign the cube or reduce glare', '重新对齐魔方或减少反光', 'キューブの位置や反射を調整'),
        unclear: t('Center color unclear. Adjust the light.', '中心块颜色不清。请调整光照。', 'センターの色が不明です。照明を調整してください。'),
        wrong: t(`Show the ${lowerColor(face)} face`, `对准${faceName(face)}`, `${faceName(face)}を向けてください`),
      };
      if (state.reason) frameStatus(messages[state.reason]);
      else if (state.ready) capture(samples, state);
      else frameStatus(t(`Hold steady · ${state.count} / ${calibrationFrames}`, `保持稳定 · ${state.count} / ${calibrationFrames}`, `そのまま固定 · ${state.count} / ${calibrationFrames}`), true);
    }
    if (revision === request && stream) timer = setTimeout(() => tick(request), 125);
  }

  function setFacelets(value) {
    validateFacelets(value);
    pause();
    faces = newFaces();
    [...solverOrder].forEach((letter, index) => {
      faces[letter] = value.slice(index * 9, index * 9 + 9).split('').map((entry) => ({ ...emptyCell(), face: entry, fixed: true }));
    });
    selectFace('F');
  }

  function reset() {
    pause();
    faces = newFaces();
    selectFace('F');
  }

  function snapshot() {
    return { face, paint, faces: structuredClone(faces) };
  }

  function restore(saved) {
    if (!faceOrder.includes(saved?.face) || !faceOrder.includes(saved.paint)) return false;
    const restored = newFaces();
    for (const letter of faceOrder) {
      const entries = saved.faces?.[letter];
      if (!Array.isArray(entries) || entries.length !== 9) return false;
      for (const [index, cell] of entries.entries()) {
        if (!cell || (cell.face !== null && !faceOrder.includes(cell.face))) return false;
        if (index === 4 && (cell.fixed !== true || cell.face !== letter)) return false;
        if (cell.fixed && cell.face === null) return false;
        if (cell.rgb !== null && (!Array.isArray(cell.rgb) || cell.rgb.length !== 3 ||
          !cell.rgb.every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 765))) return false;
        restored[letter][index] = {
          face: cell.face,
          rgb: cell.rgb?.slice() || null,
          fixed: cell.fixed === true,
          uncertain: Boolean(cell.uncertain),
          unverified: Boolean(cell.unverified),
          spread: Number.isFinite(cell.spread) ? cell.spread : 0,
        };
      }
    }
    pause();
    faces = restored;
    face = saved.face;
    paint = saved.paint;
    render();
    return true;
  }

  find('camera-toggle').addEventListener('click', () => started || stream ? pause() : startCamera());
  find('capture').addEventListener('click', () => capture(readFrame()));
  find('auto').addEventListener('change', () => armScanner());
  find('rotate').addEventListener('click', () => {
    const old = faces[face];
    faces[face] = old.map((_, index) => old[(2 - index % 3) * 3 + Math.floor(index / 3)]);
    render();
  });
  find('next').addEventListener('click', () => selectFace(nextUnfilled(face) || faceOrder[(faceOrder.indexOf(face) + 1) % faceOrder.length]));
  find('example').addEventListener('click', () => setFacelets(formatFacelets(applyMoves(parseFacelets(SOLVED_FACELETS), example))));
  find('clear').addEventListener('click', reset);
  find('solve').addEventListener('click', () => {
    if (validFacelets) {
      pause();
      onSolve(validFacelets);
    }
  });
  globalThis.addEventListener?.('pagehide', pause);
  render();
  return { pause, reset, setFacelets, snapshot, restore, destroy() { pause(); globalThis.removeEventListener?.('pagehide', pause); container.replaceChildren(); } };
}
