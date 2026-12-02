import { Cube } from './cube.js';
import { applyMoves, formatFacelets, parseFacelets, SOLVED_FACELETS } from './solver.js';

const presets = {
  adjacent: ['R2', 'U2'],
  opposite: ['R2', 'L2'],
};

// Both presets contain two distinct self-inverse generators. Each resulting
// state graph is an undirected cycle and fits on a single screen.
export function buildCubeGraph(preset = 'adjacent') {
  const generators = presets[preset];
  if (!generators) throw new RangeError('Choose adjacent or opposite half-turns.');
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
        <div class="demo-header"><h2 id="graph-map-heading">State graph</h2>
          <label class="graph-moves-label">Allowed moves
            <select id="graph-generators">
              <option value="adjacent">R2 and U2</option>
              <option value="opposite">R2 and L2</option>
            </select>
          </label>
        </div>
        <div class="graph-stage">
          <div class="graph-map" id="graph-map">
            <svg class="graph-edges" viewBox="0 0 100 100" aria-hidden="true"></svg>
            <div class="graph-nodes" role="group" aria-label="Choose a target state"></div>
          </div>
        </div>
        <p class="graph-caption"><span class="graph-legend"><i aria-hidden="true"></i> Shortest route</span><span>S = solved</span><span id="graph-stats"></span></p>
      </section>
      <section class="demo-card graph-card" aria-labelledby="graph-result-heading">
        <div class="demo-header"><h2 id="graph-result-heading">Target state</h2><span id="graph-distance" class="graph-distance" role="status"></span></div>
        <div class="cube-stage graph-cube-stage">
          <canvas role="img" aria-label="3D cube of the selected graph state" id="graph-cube"></canvas>
        </div>
        <div class="graph-details">
          <p class="graph-move-title">Start solved and follow this route</p>
          <div class="move-strip" id="graph-moves" aria-label="Shortest route from solved"></div>
          <p class="graph-note">Each point is a distinct cube state and each line is one allowed turn. Breadth-first search checks states in order of distance, so the first route to each point is a shortest one for these two moves.</p>
          <p class="graph-note">The full solver can use all six faces, so it may find a shorter route.</p>
          <div class="graph-actions">
            <button type="button" class="button button-primary" id="graph-play-route">Play route</button>
            <button type="button" class="button button-secondary" id="graph-open-solver">Solve with all face turns</button>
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
    find('graph-distance').textContent = depth === 1 ? '1 turn away' : `${depth} turns away`;
    const strip = find('graph-moves');
    strip.replaceChildren(...moveChips(route));
    if (!route.length) strip.textContent = 'Already solved.';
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
      button.setAttribute('aria-label', id === 0 ? 'Solved state' : `State ${id}, ${depth} ${depth === 1 ? 'turn' : 'turns'} from solved`);
      button.style.setProperty('--x', `${x}%`);
      button.style.setProperty('--y', `${y}%`);
      button.addEventListener('click', () => choose(id));
      return { button, id };
    });
    nodeGroup.replaceChildren(...nodes.map(({ button }) => button));
    find('graph-stats').textContent = `${graph.nodes.length} states · Max distance ${graph.maxDistance}`;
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
