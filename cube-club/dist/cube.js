const faces = {
  U: { axis: 1, side: 1, color: 'white' },
  D: { axis: 1, side: -1, color: 'yellow' },
  F: { axis: 2, side: 1, color: 'green' },
  B: { axis: 2, side: -1, color: 'blue' },
  R: { axis: 0, side: 1, color: 'red' },
  L: { axis: 0, side: -1, color: 'orange' },
};

const slices = { M: faces.L, E: faces.D, S: faces.F };
const regrips = { x: faces.R, y: faces.U, z: faces.F };

const colors = {
  white: [252, 248, 239],
  yellow: [255, 213, 66],
  green: [24, 175, 121],
  blue: [53, 123, 232],
  red: [236, 82, 90],
  orange: [255, 140, 68],
};

const oppositeColors = { white: 'yellow', yellow: 'white', red: 'orange', orange: 'red' };
const axes = [0, 1, 2];
const signs = [-1, 1];
const outer = 0.491;
const inner = 0.438;
const distance = 20;
const defaultView = { azimuth: 0.60, elevation: 0.48 };
const light = [-0.43, 0.78, 0.46];

const dot = (left, right) => left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
const add = (left, right) => left.map((value, axis) => value + right[axis]);
const subtract = (left, right) => left.map((value, axis) => value - right[axis]);
const rgb = (values) => `rgb(${values.map(Math.round).join(' ')})`;
const mix = (from, to, fraction) => from.map((value, channel) => value + (to[channel] - value) * fraction);
const shade = (color, amount) => amount >= 0
  ? mix(color, [255, 255, 255], amount)
  : mix(color, [0, 0, 0], -amount);

export function parseMoves(moves = []) {
  const tokens = Array.isArray(moves) ? moves : moves.trim().split(/\s+/).filter(Boolean);
  return tokens.map((token) => {
    const move = token.replace(/[‘’′]/g, "'")
      .replace(/^([URFDLBurfdlb])w/, (_, face) => face.toLowerCase())
      .replace(/2'$/, '2');
    if (!/^[URFDLBurfdlbMESxyz](?:2|')?$/.test(move)) {
      throw new TypeError(`Invalid cube move: ${token}`);
    }
    return move;
  });
}

export function invertMoves(moves) {
  return parseMoves(moves).reverse().map((move) => {
    if (move.endsWith('2')) return move;
    return move.endsWith("'") ? move[0] : `${move}'`;
  });
}

function makeCubies(orientation) {
  const flipped = orientation === 'yellowUp' || orientation === 'whiteDown';
  const cubies = [];
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        const position = [x, y, z];
        const stickers = Object.values(faces)
          .filter(({ axis, side }) => position[axis] === side)
          .map(({ axis, side, color }) => ({
            normal: axes.map((index) => index === axis ? side : 0),
            color: flipped ? (oppositeColors[color] ?? color) : color,
          }));
        if (stickers.length) cubies.push({ position, stickers });
      }
    }
  }
  return cubies;
}

function getTurn(move) {
  const symbol = move[0];
  const slice = slices[symbol];
  const regrip = regrips[symbol];
  const { axis, side } = slice || regrip || faces[symbol.toUpperCase()];
  const layers = regrip ? [-1, 0, 1] : slice ? [0] : symbol === symbol.toLowerCase() ? [0, side] : [side];
  const multiplier = move.endsWith('2') ? 2 : move.endsWith("'") ? -1 : 1;
  return { axis, layers, angle: -side * multiplier * Math.PI / 2 };
}

function rotation(axis, angle, snap = false) {
  const cosine = snap ? Math.round(Math.cos(angle)) : Math.cos(angle);
  const sine = snap ? Math.round(Math.sin(angle)) : Math.sin(angle);
  const first = (axis + 1) % 3;
  const second = (axis + 2) % 3;
  return (vector) => {
    const result = [...vector];
    result[first] = vector[first] * cosine - vector[second] * sine || 0;
    result[second] = vector[first] * sine + vector[second] * cosine || 0;
    return result;
  };
}

function applyTurn(cubies, { axis, layers, angle }) {
  const rotate = rotation(axis, angle, true);
  for (const cubie of cubies) {
    if (!layers.includes(cubie.position[axis])) continue;
    cubie.position = rotate(cubie.position);
    for (const sticker of cubie.stickers) sticker.normal = rotate(sticker.normal);
  }
}

function groupStickers(stickers) {
  const grouped = new Map();
  for (const { position, normal, color } of stickers) {
    const key = position.join();
    if (!grouped.has(key)) grouped.set(key, { position: [...position], stickers: [] });
    grouped.get(key).stickers.push({ normal: [...normal], color });
  }
  return [...grouped.values()];
}

function flattenStickers(cubies) {
  return cubies.flatMap(({ position, stickers }) =>
    stickers.map(({ normal, color }) => ({ position: [...position], normal: [...normal], color })));
}

export function turnStickers(stickers, moves) {
  const cubies = groupStickers(stickers);
  for (const move of parseMoves(moves)) applyTurn(cubies, getTurn(move));
  return flattenStickers(cubies);
}

function facePoints(axis, side, half, depth) {
  const [first, second] = axes.filter((index) => index !== axis);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const point = [0, 0, 0];
    point[axis] = side * depth;
    point[first] = a * half;
    point[second] = b * half;
    return point;
  });
}

function createSurfaces() {
  const surfaces = [];
  for (const axis of axes) {
    for (const side of signs) {
      const normal = axes.map((index) => index === axis ? side : 0);
      surfaces.push({
        normal,
        axis,
        side,
        points: facePoints(axis, side, inner, outer),
        stickerEdge: facePoints(axis, side, 0.424, outer),
        stickerTop: facePoints(axis, side, 0.410, outer),
      });
    }
  }
  for (const axis of axes) {
    const [first, second] = axes.filter((index) => index !== axis);
    for (const a of signs) {
      for (const b of signs) {
        const normal = [0, 0, 0];
        normal[first] = a / Math.SQRT2;
        normal[second] = b / Math.SQRT2;
        const points = [[-inner, outer, inner], [inner, outer, inner],
          [inner, inner, outer], [-inner, inner, outer]].map(([width, u, v]) => {
          const point = [0, 0, 0];
          point[axis] = width;
          point[first] = a * u;
          point[second] = b * v;
          return point;
        });
        surfaces.push({ normal, points, bevel: true });
      }
    }
  }
  for (const x of signs) {
    for (const y of signs) {
      for (const z of signs) {
        const corner = [x, y, z];
        const normal = corner.map((sign) => sign / Math.sqrt(3));
        const points = axes.map((axis) =>
          corner.map((sign, index) => sign * (index === axis ? outer : inner)));
        surfaces.push({ normal, points, bevel: true });
      }
    }
  }
  return surfaces;
}

const surfaces = createSurfaces();

function roundedPolygon(context, points, radius = 0) {
  context.beginPath();
  if (!radius) {
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    return;
  }
  points.forEach(([x, y], index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const start = [x + (previous[0] - x) * radius, y + (previous[1] - y) * radius];
    const end = [x + (next[0] - x) * radius, y + (next[1] - y) * radius];
    if (index === 0) context.moveTo(...start);
    else context.lineTo(...start);
    context.quadraticCurveTo(x, y, ...end);
  });
  context.closePath();
}

function drawSticker(context, face) {
  const base = face.highlighted ? colors[face.color] : mix([40, 48, 65], colors[face.color], 0.10);
  const lighting = dot(face.normal, light);
  const stickerColor = shade(base, lighting * 0.07 - 0.02);
  roundedPolygon(context, face.stickerEdge, 0.14);
  context.fillStyle = rgb(shade(stickerColor, -0.25));
  context.fill();

  roundedPolygon(context, face.stickerTop, 0.13);
  const xs = face.stickerTop.map(([x]) => x);
  const ys = face.stickerTop.map(([, y]) => y);
  const gradient = context.createLinearGradient(Math.min(...xs), Math.min(...ys),
    Math.max(...xs), Math.max(...ys));
  gradient.addColorStop(0, rgb(shade(stickerColor, 0.12)));
  gradient.addColorStop(0.52, rgb(stickerColor));
  gradient.addColorStop(1, rgb(shade(stickerColor, -0.12)));
  context.fillStyle = gradient;
  context.fill();
  context.lineWidth = 0.7;
  context.strokeStyle = rgb(shade(stickerColor, 0.22));
  context.stroke();
}

function highlightMatcher(highlight) {
  if (highlight == null) return () => true;
  if (highlight === 'whiteCross') {
    return ({ position, color }) => color === 'white' && position.includes(0);
  }
  if (typeof highlight === 'function') return highlight;
  throw new TypeError('Highlight must be a function, whiteCross, or null.');
}

export class Cube {
  constructor(canvas, { interactive = true, shadow = true, view, highlight = null } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.defaultView = { ...defaultView, ...view };
    this.view = { ...this.defaultView };
    this.shadow = shadow;
    this.operation = null;
    this.activeTurn = null;
    this.orientation = 'whiteUp';
    this.cubies = makeCubies(this.orientation);
    this.setHighlight(highlight, false);

    this.events = new AbortController();
    if (interactive) this.bindPointer();
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.draw());
      this.resizeObserver.observe(canvas);
    } else {
      globalThis.addEventListener?.('resize', () => this.draw(), { signal: this.events.signal });
    }
    this.draw();
  }

  get busy() {
    return this.operation !== null;
  }

  getStickers() {
    return flattenStickers(this.cubies);
  }

  isSolved() {
    const faceColors = new Map();
    for (const { normal, color } of this.getStickers()) {
      const face = normal.join();
      if (faceColors.has(face) && faceColors.get(face) !== color) return false;
      faceColors.set(face, color);
    }
    return true;
  }

  setHighlight(highlight, redraw = true) {
    this.matchesHighlight = highlightMatcher(highlight);
    this.highlight = highlight;
    if (redraw) this.draw();
  }

  reset(setup = [], { orientation = this.orientation, keepView = false, highlight = this.highlight } = {}) {
    const moves = parseMoves(setup);
    const cubies = makeCubies(orientation);
    for (const move of moves) applyTurn(cubies, getTurn(move));
    this.setHighlight(highlight, false);
    this.cancelOperation();
    this.orientation = orientation;
    this.cubies = cubies;
    if (!keepView) this.view = { ...this.defaultView };
    this.draw();
  }

  loadStickers(stickers, { orientation = this.orientation, keepView = false } = {}) {
    this.cancelOperation();
    this.orientation = orientation;
    this.cubies = groupStickers(stickers);
    if (!keepView) this.view = { ...this.defaultView };
    this.draw();
  }

  resetView() {
    this.view = { ...this.defaultView };
    this.draw();
  }

  scramble(length = 20) {
    const moves = [];
    const modifiers = ['', "'", '2'];
    const faceNames = Object.keys(faces);
    let previousFace;
    for (let index = 0; index < length; index++) {
      const candidates = faceNames.filter((face) => face !== previousFace);
      const face = candidates[Math.floor(Math.random() * candidates.length)];
      moves.push(face + modifiers[Math.floor(Math.random() * modifiers.length)]);
      previousFace = face;
    }
    this.reset(moves, { keepView: true });
    return moves;
  }

  turn(move, options) {
    return this.play([move], options);
  }

  async play(sequence, { duration = 245, onMove } = {}) {
    if (this.busy) return false;
    const moves = parseMoves(sequence);
    const operation = {};
    this.operation = operation;
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const moveDuration = reducedMotion ? 0 : duration;
    try {
      for (const [index, move] of moves.entries()) {
        const turn = getTurn(move);
        if (moveDuration > 0 && typeof requestAnimationFrame === 'function') {
          const completed = await this.animateTurn(turn, moveDuration, operation);
          if (!completed || this.operation !== operation) return false;
        }
        applyTurn(this.cubies, turn);
        this.activeTurn = null;
        this.draw();
        onMove?.(move, index);
        if (this.operation !== operation) return false;
      }
      return true;
    } finally {
      if (this.operation === operation) this.operation = null;
    }
  }

  animateTurn(turn, duration, operation) {
    return new Promise((resolve) => {
      let start;
      const frame = (now) => {
        start ??= now;
        const progress = Math.min((now - start) / duration, 1);
        if (progress === 1) {
          operation.frame = null;
          operation.finish = null;
          resolve(true);
          return;
        }
        const eased = (1 - Math.cos(Math.PI * progress)) / 2;
        this.activeTurn = { ...turn, angle: turn.angle * eased };
        this.draw();
        operation.frame = requestAnimationFrame(frame);
      };
      operation.finish = resolve;
      operation.frame = requestAnimationFrame(frame);
    });
  }

  cancelOperation() {
    if (this.operation?.frame != null) cancelAnimationFrame(this.operation.frame);
    this.operation?.finish?.(false);
    this.operation = null;
    this.activeTurn = null;
  }

  bindPointer() {
    const { canvas } = this;
    const options = { signal: this.events.signal };
    let pointer = null;
    canvas.style.touchAction = 'none';
    canvas.tabIndex = 0;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    canvas.setAttribute('aria-keyshortcuts', Object.keys(directions).join(' '));
    canvas.addEventListener('keydown', (event) => {
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      this.view.azimuth += direction[0] * 0.2;
      this.view.elevation = Math.max(-1.48, Math.min(1.48, this.view.elevation + direction[1] * 0.2));
      this.draw();
    }, options);
    canvas.addEventListener('pointerdown', (event) => {
      if (pointer || !event.isPrimary || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.dataset.dragging = 'true';
    }, options);
    canvas.addEventListener('pointermove', (event) => {
      if (pointer?.id !== event.pointerId) return;
      this.view.azimuth -= (event.clientX - pointer.x) * 0.011;
      const elevation = this.view.elevation + (event.clientY - pointer.y) * 0.011;
      this.view.elevation = Math.max(-1.48, Math.min(1.48, elevation));
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      this.draw();
    }, options);
    const release = (event) => {
      if (pointer?.id !== event.pointerId) return;
      pointer = null;
      delete canvas.dataset.dragging;
    };
    canvas.addEventListener('pointerup', release, options);
    canvas.addEventListener('pointercancel', release, options);
    canvas.addEventListener('lostpointercapture', release, options);
  }

  draw() {
    const { canvas, context } = this;
    if (!context) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);

    const { azimuth, elevation } = this.view;
    const sine = Math.sin(azimuth);
    const cosine = Math.cos(azimuth);
    const pitchSine = Math.sin(elevation);
    const pitchCosine = Math.cos(elevation);
    const right = [cosine, 0, -sine];
    const up = [-sine * pitchSine, pitchCosine, -cosine * pitchSine];
    const direction = [sine * pitchCosine, pitchSine, cosine * pitchCosine];
    const camera = direction.map((value) => value * distance);
    const scale = Math.min(width / 4.9, height / 5.5);
    const project = (point) => {
      const zoom = scale * distance / (distance - dot(point, direction));
      return [width / 2 + dot(point, right) * zoom, height * 0.47 - dot(point, up) * zoom];
    };
    if (this.shadow) this.drawShadow(width, height, scale, project);
    const activeRotation = this.activeTurn && rotation(this.activeTurn.axis, this.activeTurn.angle);
    const visible = [];
    for (const { position, stickers } of this.cubies) {
      const turning = activeRotation && this.activeTurn.layers.includes(position[this.activeTurn.axis]);
      const rotate = turning ? activeRotation : (vector) => vector;
      const transform = (point) => rotate(add(position, point));
      for (const surface of surfaces) {
        const normal = rotate(surface.normal);
        const depth = surface.bevel ? inner : outer;
        const center = transform(surface.normal.map((value) => value * depth));
        if (dot(normal, subtract(camera, center)) <= 0) continue;
        const sticker = surface.axis === undefined ? undefined
          : stickers.find(({ normal: local }) => local[surface.axis] === surface.side);
        visible.push({
          normal,
          depth: dot(center, direction),
          points: surface.points.map((point) => project(transform(point))),
          bevel: surface.bevel,
          color: sticker?.color,
          highlighted: sticker && this.matchesHighlight({ position, ...sticker }),
          stickerEdge: sticker && surface.stickerEdge.map((point) => project(transform(point))),
          stickerTop: sticker && surface.stickerTop.map((point) => project(transform(point))),
        });
      }
    }
    visible.sort((a, b) => a.depth - b.depth);
    for (const face of visible) {
      roundedPolygon(context, face.points);
      const lighting = Math.max(-0.2, dot(face.normal, light));
      const plastic = face.bevel ? [26, 31, 42] : [10, 14, 22];
      context.fillStyle = rgb(shade(plastic, lighting * 0.065));
      context.fill();
      context.lineWidth = 0.65;
      context.strokeStyle = context.fillStyle;
      context.stroke();
      if (face.color) drawSticker(context, face);
    }
  }

  drawShadow(width, height, scale, project) {
    const { context } = this;
    const floor = signs.flatMap((x) => signs.map((z) => project([x * 1.49, -1.49, z * 1.49])[1]));
    const bottom = Math.min(height * 0.91, Math.max(...floor) + scale * 0.065);
    context.save();
    context.translate(width * 0.5, bottom);
    context.scale(scale * 1.83, scale * 0.33);
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(12, 13, 23, 0.28)');
    shadow.addColorStop(0.60, 'rgba(12, 13, 23, 0.13)');
    shadow.addColorStop(1, 'rgba(12, 13, 23, 0)');
    context.fillStyle = shadow;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }

  dispose() {
    this.cancelOperation();
    this.events.abort();
    this.resizeObserver?.disconnect();
  }
}
