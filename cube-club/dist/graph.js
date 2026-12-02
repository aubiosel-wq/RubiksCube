import { Cube } from './cube.js';
import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS } from './solver.js';
import { t } from './i18n.js';

const presets = {
  adjacent: ['R2', 'U2'],
  opposite: ['R2', 'L2'],
};

// Both presets contain two distinct self-inverse generators. Each resulting
// state graph is an undirected cycle and fits on a single screen.
export function buildCubeGraph(preset = 'adjacent') {
  const generators = presets[preset];
  if (!generators) throw new RangeError(t('Choose adjacent or opposite half-turns.', '请选择相邻面或相对面的半圈转动。', '隣り合う面か向かい合う面の180度回転を選んでください。'));
  const nodes = [{ facelets: SOLVED_FACELETS, parent: null, move: null, depth: 0 }];
  const index = new Map([[SOLVED_FACELETS, 0]]);
  const edges = [];

  for (let source = 0; source < nodes.length; source += 1) {
    const node = nodes[source];
    const state = parseFacelets(node.facelets);
    for (const move of generators) {
      const facelets = formatFacelets(applyMoves(state, [move]));
      if (!index.has(facelets)) {
        index.set(facelets, nodes.length);
        nodes.push({ facelets, parent: source, move, depth: node.depth + 1 });
      }
      const target = index.get(facelets);
      if (source < target) edges.push({ source, target, move });
    }
  }
  return { nodes, edges, generators, maxDistance: nodes.at(-1).depth };
}

export function pathToState(nodes, index) {
  const path = [];
  let current = index;
  while (nodes[current].parent !== null) {
    const node = nodes[current];
    path.push({ source: node.parent, target: current, move: node.move });
    current = node.parent;
  }
  return path.reverse();
}

function cyclePositions({ nodes, edges }) {
  const neighbors = nodes.map(() => []);
  for (const { source, target } of edges) {
    neighbors[source].push(target);
    neighbors[target].push(source);
  }
  const positions = [];
  let previous = -1;
  let current = 0;
  for (let index = 0; index < nodes.length; index += 1) {
    const angle = -Math.PI / 2 + 2 * Math.PI * index / nodes.length;
    positions[current] = [50 + Math.cos(angle) * 39, 50 + Math.sin(angle) * 39];
    const next = neighbors[current].find((neighbor) => neighbor !== previous);
    previous = current;
    current = next;
  }
  return positions;
}

function svgNode(name, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function moveChips(moves) {
  return moves.map((move) => {
    const chip = document.createElement('kbd');
    chip.textContent = move;
    return chip;
  });
}

export function mountGraph(container, { onSolve } = {}) {
  container.innerHTML = `
    <div class="graph-layout">
      <section class="demo-card graph-card" aria-labelledby="graph-map-heading">
        <div class="demo-header"><h2 id="graph-map-heading">${t('State graph', '状态图', '状態グラフ')}</h2>
          <label class="graph-moves-label">${t('Allowed moves', '允许的转动', '使用する回転')}
            <select id="graph-generators">
              <option value="adjacent">${t('R2 and U2', 'R2 与 U2', 'R2 と U2')}</option>
              <option value="opposite">${t('R2 and L2', 'R2 与 L2', 'R2 と L2')}</option>
            </select>
          </label>
        </div>
        <div class="graph-stage">
          <div class="graph-map" id="graph-map">
            <svg class="graph-edges" viewBox="0 0 100 100" aria-hidden="true"></svg>
            <div class="graph-nodes" role="group" aria-label="${t('Choose a target state', '选择目标状态', '目標の状態を選択')}"></div>
          </div>
        </div>
        <p class="graph-caption"><span class="graph-legend"><i aria-hidden="true"></i> ${t('Shortest route', '最短路径', '最短経路')}</span><span>${t('S = solved', 'S = 复原状态', 'S = 完成状態')}</span><span id="graph-stats"></span></p>
      </section>
      <section class="demo-card graph-card" aria-labelledby="graph-result-heading">
        <div class="demo-header"><h2 id="graph-result-heading">${t('Target state', '目标状态', '目標の状態')}</h2><span id="graph-distance" class="graph-distance" role="status"></span></div>
        <div class="cube-stage graph-cube-stage">
          <canvas role="img" aria-label="${t('3D cube of the selected graph state', '所选状态的 3D 魔方', '選択した状態の3Dキューブ')}" id="graph-cube"></canvas>
        </div>
        <div class="graph-details">
          <p class="graph-move-title">${t('Start solved and follow this route', '从复原状态按此路径转动', '完成状態からこの経路をたどる')}</p>
          <div class="move-strip" id="graph-moves" aria-label="${t('Shortest route from solved', '从复原状态出发的最短路径', '完成状態からの最短経路')}"></div>
          <p class="graph-note">${t('Each point is a distinct cube state and each line is one allowed turn. Breadth-first search checks states in order of distance, so the first route to each point is a shortest one for these two moves.', '每个点代表一种魔方状态，每条线代表一次允许的转动。广度优先搜索按距离由近到远检查状态，因此只使用这两种转动时，第一次找到的就是到该点的最短路径。', '点はそれぞれ異なるキューブの状態を表し、線は使える回転1回を表します。幅優先探索は近い状態から調べるため、各点に初めて到達した経路が、この2種類の回転での最短経路です。')}</p>
          <p class="graph-note">${t('The full solver can use all six faces, so it may find a shorter route.', '完整求解器可以转动全部六个面，有时能找到更短的路径。', '全6面を回せるソルバーでは、さらに短い経路が見つかることがあります。')}</p>
          <div class="graph-actions">
            <button type="button" class="button button-primary" id="graph-play-route">${t('Play route', '播放路径', '経路を再生')}</button>
            <button type="button" class="button button-secondary" id="graph-open-solver">${t('Solve with all face turns', '用全部面转动求解', '全6面の回転で解く')}</button>
          </div>
        </div>
      </section>
    </div>
  `;

  const find = (id) => container.querySelector(`#${id}`);
  const select = find('graph-generators');
  const map = find('graph-map');
  const nodeGroup = map.querySelector('.graph-nodes');
  const svg = map.querySelector('.graph-edges');
  const cube = new Cube(find('graph-cube'), { interactive: false, shadow: false });
  const open = find('graph-open-solver');
  const play = find('graph-play-route');
  open.hidden = !onSolve;

  let graph;
  let selected = 0;
  let nodes = [];
  let edges = [];
  let route = [];
  let replay = 0;

  function choose(index) {
    replay += 1;
    selected = index;
    const { depth } = graph.nodes[index];
    const path = pathToState(graph.nodes, index);
    const pathNodes = new Set([0, ...path.map(({ target }) => target)]);
    const pathEdges = new Set(path.map(({ source, target }) => [source, target].sort((a, b) => a - b).join()));
    for (const { button, id } of nodes) {
      button.setAttribute('aria-pressed', id === index);
      button.classList.toggle('on-path', pathNodes.has(id));
    }
    for (const { line, key } of edges) line.classList.toggle('on-path', pathEdges.has(key));

    route = path.map(({ move }) => move);
    cube.reset(route, { orientation: 'yellowUp' });
    play.disabled = !route.length;
    find('graph-distance').textContent = t(depth === 1 ? '1 turn away' : `${depth} turns away`, `相距 ${depth} 步`, `距離 ${depth} 手`);
    const strip = find('graph-moves');
    strip.replaceChildren(...moveChips(route));
    if (!route.length) strip.textContent = t('Already solved.', '已复原。', '完成しています。');
  }

  function draw() {
    graph = buildCubeGraph(select.value);
    const positions = cyclePositions(graph);
    edges = graph.edges.map(({ source, target, move }) => {
      const [x1, y1] = positions[source];
      const [x2, y2] = positions[target];
      const line = svgNode('line', { x1, y1, x2, y2 });
      const label = svgNode('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 1.4 });
      label.textContent = move;
      return { line, label, key: [source, target].join() };
    });
    svg.replaceChildren(...edges.map(({ line }) => line), ...edges.map(({ label }) => label));

    nodes = graph.nodes.map(({ depth }, id) => {
      const button = document.createElement('button');
      const [x, y] = positions[id];
      button.type = 'button';
      button.className = 'graph-node';
      button.textContent = id === 0 ? 'S' : String(id);
      button.setAttribute('aria-label', id === 0 ? t('Solved state', '复原状态', '完成状態') : t(
        `State ${id}, ${depth} ${depth === 1 ? 'turn' : 'turns'} from solved`,
        `状态 ${id}，距复原状态 ${depth} 步`,
        `状態 ${id}、完成状態から ${depth} 手`,
      ));
      button.style.setProperty('--x', `${x}%`);
      button.style.setProperty('--y', `${y}%`);
      button.addEventListener('click', () => choose(id));
      return { button, id };
    });
    nodeGroup.replaceChildren(...nodes.map(({ button }) => button));
    find('graph-stats').textContent = t(
      `${graph.nodes.length} states · Max distance ${graph.maxDistance}`,
      `${graph.nodes.length} 种状态 · 最大距离 ${graph.maxDistance} 步`,
      `${graph.nodes.length} 状態 · 最大距離 ${graph.maxDistance} 手`,
    );
    choose(graph.nodes.length - 1);
  }

  play.addEventListener('click', async () => {
    const revision = ++replay;
    cube.reset([], { keepView: true });
    play.disabled = true;
    await cube.play(route, { duration: 305 });
    if (revision === replay) play.disabled = false;
  });
  open.addEventListener('click', () => {
    if (cube.busy) choose(selected);
    onSolve?.(graph.nodes[selected].facelets);
  });
  select.addEventListener('change', draw);
  draw();
  return () => {
    cube.dispose();
    container.replaceChildren();
  };
}
