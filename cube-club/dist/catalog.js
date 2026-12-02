import { Cube, invertMoves } from './cube.js';
import { faceletsToStickers } from './solver.js';
import { catalogColors, catalogGoalReached } from './catalog-data.js';

// The diagram looks down on U, with the front row at the bottom and the back row reversed.
const diagramIndices = [
  null, 47, 46, 45, null,
  36, 0, 1, 2, 11,
  37, 3, 4, 5, 10,
  38, 6, 7, 8, 9,
  null, 18, 19, 20, null,
];
const patternOptions = {
  oll: [['dot', 'Dot · 0 yellow edges'], ['angle', 'L · 2 adjacent edges'], ['line', 'Line · 2 opposite edges'], ['cross', 'Cross · 4 yellow edges']],
  pll: [['headlights', 'Matching corner pairs'], ['no-headlights', 'No matching corner pairs'], ['bar', 'At least one full bar'], ['no-bar', 'No full bar']],
};
const study = {
  oll: {
    tip: 'Hold yellow up and green in front. The diagram shows every yellow sticker in the last layer.',
    finish: 'Yellow face oriented. The first two layers are intact.',
    search: 'Try 27 or Sune',
  },
  pll: {
    tip: 'Hold yellow up and green in front. The colored strips show the side stickers around the last layer.',
    finish: 'Cube solved.',
    search: 'Try T or Ua',
  },
};
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const formatMove = (move) => move.replaceAll("'", '′');
const searchKey = (value) => String(value).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const caseDetail = ({ group, aliases }) => [aliases?.[0], group].filter(Boolean).join(' · ');

function stickerPatterns(kind, facelets) {
  if (kind === 'oll') {
    const edges = [1, 3, 5, 7].filter((index) => facelets[index] === 'U');
    if (!edges.length) return ['dot'];
    if (edges.length === 4) return ['cross'];
    return [edges[0] + edges[1] === 8 ? 'line' : 'angle'];
  }
  const sides = [9, 18, 36, 45].map((offset) => facelets.slice(offset, offset + 3));
  const headlights = sides.some((row) => row[0] === row[2]);
  const bar = sides.some((row) => row[0] === row[1] && row[1] === row[2]);
  return [headlights ? 'headlights' : 'no-headlights', bar ? 'bar' : 'no-bar'];
}

function diagram(item, kind) {
  const grid = document.createElement('span');
  grid.className = 'catalog-diagram';
  grid.setAttribute('aria-hidden', 'true');
  for (const index of diagramIndices) {
    const tile = document.createElement('span');
    if (index !== null) {
      const color = item.facelets[index];
      tile.className = 'catalog-sticker';
      tile.dataset.color = kind === 'oll' && color !== 'U' ? 'neutral' : catalogColors[color];
      tile.dataset.position = index < 9 ? 'top' : 'side';
    }
    grid.append(tile);
  }
  return grid;
}

function caseCard(item, kind) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'catalog-card';
  card.dataset.caseId = item.id;
  card.setAttribute('aria-pressed', 'false');
  const name = document.createElement('strong');
  const group = document.createElement('span');
  name.textContent = item.name;
  group.className = 'catalog-card-group';
  group.textContent = caseDetail(item);
  card.append(diagram(item, kind), name, group);
  return card;
}

export function mountCatalog(container, { oll, pll, sources = {}, onKindChange }) {
  container.innerHTML = `
    <div class="catalog-layout">
      <div class="catalog-explorer">
        <div class="catalog-controls">
          <div class="catalog-tabs" role="group" aria-label="Last-layer step">
            <button type="button" data-catalog-kind="oll" aria-pressed="true">OLL <span></span></button>
            <button type="button" data-catalog-kind="pll" aria-pressed="false">PLL <span></span></button>
          </div>
          <label class="catalog-search" for="catalog-search"><span>Find a case</span>
            <input id="catalog-search" type="search" placeholder="Try 27 or Sune" autocomplete="off" spellcheck="false">
          </label>
          <div class="catalog-filters">
            <label for="catalog-group"><span>Pattern group</span><select id="catalog-group"></select></label>
            <label for="catalog-pattern"><span>Sticker pattern</span><select id="catalog-pattern"></select></label>
          </div>
        </div>
        <div class="catalog-results-heading">
          <p id="catalog-count" role="status"></p>
          <button class="text-button" id="catalog-clear" type="button" hidden>Clear filters</button>
        </div>
        <div id="catalog-results" class="catalog-results" role="group" aria-label="Matching cases"></div>
        <p id="catalog-empty" class="catalog-empty" hidden>No cases match these filters.</p>
        <footer id="catalog-sources" class="resource-footer" aria-label="Algorithm references"></footer>
      </div>
      <section id="catalog-player" class="demo-card catalog-player" aria-labelledby="catalog-case-heading">
        <div class="demo-header catalog-player-header">
          <div><h2 id="catalog-case-heading" tabindex="-1"></h2><p id="catalog-case-group"></p></div>
          <button id="catalog-reset" type="button" class="icon-button" aria-label="Reset formula" title="Reset formula">${icon('reset')}</button>
        </div>
        <div class="cube-stage catalog-stage">
          <canvas id="catalog-canvas" role="img" aria-label="3D cube for the selected formula"></canvas>
          <span class="stage-hint">${icon('hand')} Drag to rotate</span>
        </div>
        <div class="demo-controls">
          <p id="catalog-tip" class="demo-caption"></p>
          <div class="catalog-move-label">
            <strong>Move sequence</strong>
            <button type="button" data-catalog-notation class="text-button">Move notation</button>
          </div>
          <div class="move-strip catalog-moves" id="catalog-moves" aria-label="Move sequence"></div>
          <div class="playback catalog-playback">
            <button class="button button-primary" id="catalog-play" type="button"></button>
            <button class="button button-secondary playback-back" id="catalog-previous" type="button" aria-label="Previous move" title="Previous move">${icon('undo')}</button>
            <button class="button button-secondary" id="catalog-next" type="button">${icon('step')} Next move</button>
          </div>
          <div class="playback-settings"><span class="playback-count" id="catalog-progress"></span>
            <label for="catalog-speed">Playback speed <select id="catalog-speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
          </div>
          <p id="catalog-outcome" class="catalog-outcome" role="status"></p>
          <button class="text-button catalog-return" id="catalog-return" type="button">Back to cases</button>
        </div>
      </section>
    </div>`;

  const find = (selector) => container.querySelector(selector);
  const search = find('#catalog-search');
  const group = find('#catalog-group');
  const pattern = find('#catalog-pattern');
  const results = find('#catalog-results');
  const player = find('#catalog-player');
  const playerHeading = find('#catalog-case-heading');
  const moves = find('#catalog-moves');
  const play = find('#catalog-play');
  const next = find('#catalog-next');
  const previous = find('#catalog-previous');
  const outcome = find('#catalog-outcome');
  const tabs = [...container.querySelectorAll('[data-catalog-kind]')];
  const cube = new Cube(find('#catalog-canvas'), { view: { azimuth: .47, elevation: .67 } });
  const data = { oll, pll };
  const picks = { oll: '', pll: '' };
  for (const tab of tabs) tab.querySelector('span').textContent = data[tab.dataset.catalogKind].length;

  let kind;
  let selected;
  let chips = [];
  let position = 0;
  let playing = false;
  let moving = false;
  let revision = 0;

  function updatePlayer() {
    if (!selected) return;
    const length = selected.moves.length;
    const finished = position === length;
    const label = playing ? 'Pause' : finished ? 'Replay' : 'Play formula';
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}<span>${label}</span>`;
    play.disabled = moving && !playing;
    next.disabled = moving || playing || finished;
    previous.disabled = moving || playing || position === 0;
    find('#catalog-progress').textContent = `${position} / ${length} moves`;
    chips.forEach((chip, index) => {
      chip.classList.toggle('is-past', index < position);
      chip.classList.toggle('is-current', index === position);
      if (index === position) chip.setAttribute('aria-current', 'step');
      else chip.removeAttribute('aria-current');
    });
    const reached = finished && catalogGoalReached(cube.getStickers(), kind);
    outcome.textContent = finished ? (reached ? study[kind].finish : 'Sequence ended before reaching the target.') : '';
    outcome.dataset.reached = String(reached);
  }

  function resetPlayer(keepView = false) {
    revision += 1;
    playing = false;
    moving = false;
    position = 0;
    cube.loadStickers(faceletsToStickers(selected.facelets, catalogColors), { orientation: 'yellowUp', keepView });
    updatePlayer();
  }

  async function step(direction) {
    if (!selected || moving) return false;
    const move = selected.moves[direction > 0 ? position : position - 1];
    if (!move) return false;
    const currentRevision = revision;
    moving = true;
    updatePlayer();
    const duration = (move.endsWith('2') ? 400 : 290) / Number(find('#catalog-speed').value);
    const turned = await cube.turn(direction > 0 ? move : invertMoves([move])[0], { duration });
    if (currentRevision !== revision) return false;
    moving = false;
    if (turned) position += direction;
    if (position === selected.moves.length) playing = false;
    updatePlayer();
    return turned;
  }

  function select(item) {
    picks[kind] = item?.id || picks[kind];
    for (const card of results.querySelectorAll('button')) card.setAttribute('aria-pressed', String(card.dataset.caseId === item?.id));
    player.hidden = !item;
    if (item === selected) return;
    selected = item;
    if (!item) {
      pause();
      return;
    }
    playerHeading.textContent = item.name;
    find('#catalog-case-group').textContent = caseDetail(item);
    find('#catalog-tip').textContent = study[kind].tip;
    chips = item.moves.map((move) => {
      const chip = document.createElement('kbd');
      chip.textContent = formatMove(move);
      return chip;
    });
    moves.replaceChildren(...chips);
    resetPlayer();
  }

  function render() {
    const query = searchKey(search.value);
    const number = kind === 'oll' ? /^(?:oll)?(\d+)$/.exec(query) : null;
    const filtered = data[kind].filter((item) => {
      const labels = [item.id, item.name, ...(item.aliases || [])];
      const matchesSearch = number ? item.number === Number(number[1]) : labels.some((label) => searchKey(label).includes(query));
      return (!group.value || item.group === group.value)
        && (!pattern.value || stickerPatterns(kind, item.facelets).includes(pattern.value))
        && matchesSearch;
    });
    find('#catalog-count').textContent = `${filtered.length} of ${data[kind].length} cases`;
    find('#catalog-clear').hidden = !search.value && !group.value && !pattern.value;
    find('#catalog-empty').hidden = filtered.length > 0;
    results.replaceChildren(...filtered.map((item) => {
      const card = caseCard(item, kind);
      card.addEventListener('click', () => {
        select(item);
        if (globalThis.matchMedia?.('(max-width: 760px)').matches) {
          player.scrollIntoView({ block: 'start' });
          playerHeading.focus({ preventScroll: true });
        }
      });
      return card;
    }));
    select(filtered.find((item) => item.id === picks[kind]) ?? filtered[0]);
  }

  function clearFilters() {
    search.value = '';
    group.value = '';
    pattern.value = '';
  }

  function show(nextKind = 'oll', caseId) {
    if (nextKind !== kind) {
      kind = nextKind;
      for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.catalogKind === kind));
      const groups = [...new Set(data[kind].map((item) => item.group))].sort((left, right) => left.localeCompare(right));
      group.replaceChildren(new Option('All groups', ''), ...groups.map((label) => new Option(label, label)));
      pattern.replaceChildren(new Option('All patterns', ''), ...patternOptions[kind].map(([value, label]) => new Option(label, value)));
      search.placeholder = study[kind].search;
      clearFilters();
      const references = (sources[kind] || []).map(({ label, href }) => {
        const link = document.createElement('a');
        link.textContent = label;
        link.href = href;
        link.target = '_blank';
        link.rel = 'noreferrer';
        return link;
      });
      find('#catalog-sources').replaceChildren(...(references.length ? ['Algorithm references', ...references] : []));
    }
    if (caseId) {
      clearFilters();
      picks[kind] = caseId;
    }
    render();
    cube.draw();
  }

  function pause() {
    revision += 1;
    playing = false;
    moving = false;
    cube.cancelOperation();
    cube.draw();
    updatePlayer();
  }

  for (const tab of tabs) tab.addEventListener('click', () => {
    const nextKind = tab.dataset.catalogKind;
    if (onKindChange && nextKind !== kind) onKindChange(nextKind);
    else show(nextKind);
  });
  search.addEventListener('input', render);
  group.addEventListener('change', render);
  pattern.addEventListener('change', render);
  find('#catalog-clear').addEventListener('click', () => {
    clearFilters();
    render();
    search.focus();
  });
  find('#catalog-return').addEventListener('click', () => search.focus());
  find('#catalog-reset').addEventListener('click', () => resetPlayer());
  next.addEventListener('click', () => step(1));
  previous.addEventListener('click', () => step(-1));
  play.addEventListener('click', async () => {
    if (playing) {
      playing = false;
      updatePlayer();
      return;
    }
    if (position === selected.moves.length) resetPlayer(true);
    const currentRevision = revision;
    playing = true;
    while (playing && currentRevision === revision && position < selected.moves.length) {
      if (!await step(1)) break;
    }
    if (currentRevision !== revision) return;
    playing = false;
    updatePlayer();
  });

  return { show, pause };
}
