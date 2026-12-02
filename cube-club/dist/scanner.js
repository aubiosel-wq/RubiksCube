import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS, validateFacelets } from './solver.js';

const labels = {
  U: ['Yellow', '#f6cb35', 'blue', 'green'],
  R: ['Orange', '#f68a3d', 'yellow', 'green on the left'],
  F: ['Green', '#19a877', 'yellow', 'orange on the right'],
  D: ['White', '#f7f6ef', 'green', 'blue'],
  L: ['Red', '#e96065', 'yellow', 'green on the right'],
  B: ['Blue', '#4178d6', 'yellow', 'red on the right'],
};
const faceOrder = ['F', 'R', 'B', 'L', 'U', 'D'];
const solverOrder = 'URFDLB';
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

const layout = `
  <div class="scan-layout">
    <section class="scan-card scan-camera-card" aria-labelledby="camera-card-title">
      <header class="scan-card-header">
        <h2 id="camera-card-title">${cameraIcon} Camera scan</h2>
        <span class="scan-camera-state" id="scan-camera-state">Camera off</span>
      </header>
      <div class="scan-preview" id="scan-preview" data-active="false">
        <video id="scan-video" autoplay playsinline muted aria-hidden="true"></video>
        <div class="scan-placeholder" id="scan-placeholder">
          <span class="scan-camera-emblem">${cameraIcon}</span>
          <strong>Scan all six faces</strong>
          <span>Align one face at a time with the guide.</span>
        </div>
        <span class="scan-frame-state" id="scan-frame-state" hidden></span>
        <div class="scan-frame" id="scan-frame" hidden aria-hidden="true">
          ${'<span></span>'.repeat(9)}
        </div>
      </div>
      <div class="scan-camera-controls">
        <div class="scan-camera-actions">
          <button class="button button-primary" type="button" id="scan-camera-toggle">${cameraIcon}<span>Start camera</span></button>
          <button class="button button-secondary" type="button" id="scan-capture" disabled>${icon('grid')} Capture face</button>
          <label class="scan-auto"><input id="scan-auto" type="checkbox" checked> Auto capture</label>
        </div>
        <p class="scan-orient" id="scan-orient"></p>
        <p class="scan-camera-message" id="scan-camera-message" role="status"></p>
        <p class="scan-privacy">Camera processing stays on this device.</p>
      </div>
    </section>
    <section class="scan-card scan-review-card" aria-labelledby="scan-review-title">
      <header class="scan-card-header">
        <h2 id="scan-review-title">${icon('grid')} Review stickers</h2>
        <span class="scan-count" id="scan-count">0 / 6 faces</span>
      </header>
      <div class="scan-review-body">
        <div class="scan-faces" id="scan-faces" role="group" aria-label="Cube face"></div>
        <div class="scan-edit-heading"><h3 id="scan-grid-heading">Green face</h3><button class="icon-button" id="scan-rotate" type="button" title="Rotate stickers 90 degrees clockwise" aria-label="Rotate stickers 90 degrees clockwise">${icon('reset')}</button></div>
        <div class="scan-grid" id="scan-grid" role="group" aria-labelledby="scan-grid-heading"></div>
        <p class="scan-edit-help">Pick a color, then select a sticker.</p>
        <div class="scan-palette" id="scan-palette" role="group" aria-label="Sticker color"></div>
        <p class="scan-validation" id="scan-validation" role="status"></p>
        <div class="scan-review-actions">
          <button class="button button-secondary" type="button" id="scan-next">Next face</button>
          <button class="button button-primary" type="button" id="scan-solve" disabled>${icon('check')} Use this cube</button>
        </div>
        <div class="scan-utilities">
          <button class="text-button" type="button" id="scan-example">Load example</button>
          <button class="text-button" type="button" id="scan-clear">Clear stickers</button>
        </div>
      </div>
    </section>
  </div>`;

function newFaces() {
  return Object.fromEntries(faceOrder.map((face) => [face, Array.from({ length: 9 }, (_, index) =>
    index === 4 ? { ...emptyCell(), face, fixed: true } : emptyCell())]));
}

function getInstructions(face) {
  const [name, , top, side] = labels[face];
  const vertical = face === 'U' || face === 'D';
  return `${name} center toward the camera. Keep the ${top} center above ${vertical ? `and ${side} center below` : `with ${side}`}.`;
}

function cameraError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Camera access was blocked. Allow it in your browser or enter the colors by hand.';
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') return 'No camera was found. You can still enter the colors by hand.';
  if (error?.name === 'NotReadableError') return 'The camera is busy. Close other apps using it or enter the colors by hand.';
  return 'The camera could not start. You can still enter the colors by hand.';
}

export function mountScanner(container, { onSolve = () => {}, onStatus = () => {} } = {}) {
  container.innerHTML = layout;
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
    const [name, color] = labels[letter];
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
    const [name, color] = labels[letter];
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
      button.setAttribute('aria-label', `${labels[letter][0]} face${isComplete(letter) ? ', filled' : ''}`);
    }
    find('grid-heading').textContent = `${labels[face][0]} face`;
    find('orient').textContent = getInstructions(face);
    find('count').textContent = `${complete} / 6 faces`;
    find('next').disabled = complete === 6 && face === faceOrder.at(-1);
    find('rotate').disabled = faces[face].every(({ face }, index) => index === 4 || !face);
    for (const [index, button] of stickersUi.entries()) {
      const cell = faces[face][index];
      const name = cell.face ? labels[cell.face][0] : 'Unfilled';
      button.dataset.filled = !!cell.face;
      button.dataset.uncertain = cell.uncertain;
      button.style.setProperty('--sticker', cell.face ? labels[cell.face][1] : 'transparent');
      button.textContent = cell.face ? name[0] : '';
      button.setAttribute('aria-label', `${name}, row ${Math.floor(index / 3) + 1}, column ${index % 3 + 1}${index === 4 ? ', fixed center' : ''}${cell.uncertain ? ', check color' : ''}`);
    }
    renderPalette();
    renderValidation(complete, closePairs);
  }

  function renderValidation(complete, closePairs) {
    const status = find('validation');
    const uncertain = faceOrder.filter((letter) => faces[letter].some((cell) => cell.uncertain));
    validFacelets = '';
    let message = 'Scan the faces or fill all stickers by hand.';
    let type = 'neutral';
    if (complete === 6) {
      const value = [...solverOrder].flatMap((letter) => faces[letter].map((cell) => cell.face)).join('');
      try {
        validateFacelets(value);
        validFacelets = value;
        type = uncertain.length ? 'warning' : 'success';
        message = uncertain.length ? `Valid cube. Review outlined stickers on ${uncertain.map((letter) => labels[letter][0].toLowerCase()).join(', ')}.` : 'Valid cube. Ready to choose a tutorial.';
      } catch (error) {
        type = 'warning';
        const check = uncertain.length ? ` Check the outlined stickers on ${uncertain.map((letter) => labels[letter][0].toLowerCase()).join(', ')}.` : ' Check the colors and face alignment.';
        message = `${String(error.message).replace(/[.!?]+$/, '')}.${check}`;
      }
    } else if (uncertain.length) {
      type = 'warning';
      message = 'Review outlined stickers as other face centers are scanned.';
    }
    if (closePairs.length) {
      const [first, second] = closePairs[0].map((letter) => labels[letter][0].toLowerCase());
      message += ` The ${first} and ${second} centers look similar. Try rescanning them in even light.`;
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
    find('camera-toggle').querySelector('span').textContent = started || stream ? 'Stop camera' : 'Start camera';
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
    setCameraUi('Camera off');
    updateCameraMessage('');
  }

  async function startCamera() {
    if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      updateCameraMessage('Camera access needs a secure page such as this site on HTTPS or a localhost preview. Enter colors by hand here.', true);
      return;
    }
    const request = ++revision;
    started = true;
    setCameraUi('Starting camera');
    updateCameraMessage('Allow camera access when your browser asks.');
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
          updateCameraMessage('Camera access ended. Restart the camera or continue manually.', true);
        });
      }
      await video.play();
      if (revision !== request) return;
      started = false;
      setCameraUi('Camera live');
      updateCameraMessage('Center the nine stickers in the frame.');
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
      updateCameraMessage('The frame is too dark or still loading. Move into even light and try again.', true);
      return;
    }
    if (state.reason === 'glare') {
      updateCameraMessage('The sticker areas have uneven light or cross the grid lines. Realign the cube and try again.', true);
      return;
    }
    if (state.reason === 'wrong') {
      updateCameraMessage(`Center looks ${labels[state.detected][0].toLowerCase()}. Show the ${labels[face][0].toLowerCase()} face and try again.`, true);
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
    const label = labels[current][0];
    const message = unverified ? `${label} face captured manually. Check its center color before continuing.`
      : next ? `${label} face captured.` : 'All six faces captured. Review the sticker colors.';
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
        align: 'Align the stickers',
        dark: 'Move into better light',
        glare: 'Realign the cube or reduce glare',
        unclear: 'Center color unclear. Adjust the light.',
        wrong: `Show the ${labels[face][0].toLowerCase()} face`,
      };
      if (state.reason) frameStatus(messages[state.reason]);
      else if (state.ready) capture(samples, state);
      else frameStatus(`Hold steady · ${state.count} / ${calibrationFrames}`, true);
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
  return { pause, reset, setFacelets, destroy() { pause(); globalThis.removeEventListener?.('pagehide', pause); container.replaceChildren(); } };
}
