import { Cube, invertMoves } from './cube.js';
import { faceletsToStickers } from './solver.js';
import { catalogColors, catalogGoalReached } from './catalog-data.js';
import { getLocale, t } from './i18n.js';

// The diagram looks down on U, with the front row at the bottom and the back row reversed.
const diagramIndices = [
  null, 47, 46, 45, null,
  36, 0, 1, 2, 11,
  37, 3, 4, 5, 10,
  38, 6, 7, 8, 9,
  null, 18, 19, 20, null,
];
const patternOptions = {
  oll: [
    ['dot', t('Dot · 0 yellow edges', '点形 · 0 个黄色棱块朝上', 'ドット · 黄色が上のエッジは0個')],
    ['angle', t('L · 2 adjacent edges', 'L 字形 · 两个相邻棱块朝上', 'L字 · 隣り合う2個のエッジが上向き')],
    ['line', t('Line · 2 opposite edges', '一字形 · 两个相对棱块朝上', '直線 · 向かい合う2個のエッジが上向き')],
    ['cross', t('Cross · 4 yellow edges', '十字形 · 4 个黄色棱块朝上', '十字 · 黄色が上のエッジは4個')],
  ],
  pll: [
    ['headlights', t('Matching corner pairs', '至少一侧两角同色', '同色コーナーのペアあり')],
    ['no-headlights', t('No matching corner pairs', '无同色角块对', '同色コーナーのペアなし')],
    ['bar', t('At least one full bar', '至少一侧顶排三块同色', '同色3個の列あり')],
    ['no-bar', t('No full bar', '无同色三连', '同色3個の列なし')],
  ],
};
const study = {
  oll: {
    tip: t('Hold yellow up and green in front. The diagram shows every yellow sticker in the last layer.', '黄色朝上，绿色朝前。图中标出了末层的所有黄色贴纸。', '黄色を上、緑を手前に持ちます。図には最上段の黄色ステッカーをすべて示しています。'),
    finish: t('Yellow face oriented. The first two layers are intact.', '黄色顶面已完成，前两层仍保持复原。', '黄色の面がそろい、下2段もそろったままです。'),
    search: t('Try 27 or Sune', '例如 27 或小鱼', '27 またはスーンを入力'),
  },
  pll: {
    tip: t('Hold yellow up and green in front. The colored strips show the side stickers around the last layer.', '黄色朝上，绿色朝前。彩色条纹表示末层四周的侧面贴纸。', '黄色を上、緑を手前に持ちます。外周の色帯は最上段の側面ステッカーです。'),
    finish: t('Cube solved.', '魔方已复原。', 'キューブが完成しました。'),
    search: t('Try T or Ua', '例如 T 或 Ua', 'T または Ua を入力'),
  },
};
const groupLabels = {
  Dot: ['点形', 'ドット'],
  Square: ['方块形', '四角'],
  'Lightning bolt': ['闪电形', '稲妻'],
  Fish: ['鱼形', '魚形'],
  'Knight move': ['马步形', 'ナイトムーブ'],
  'Top cross': ['顶面十字', '十字'],
  'Edges only': ['仅棱块', 'エッジのみ'],
  'Awkward shape': ['不规则形', '不定形'],
  'P shape': ['P 字形', 'P字'],
  'T shape': ['T 字形', 'T字'],
  'C shape': ['C 字形', 'C字'],
  'W shape': ['W 字形', 'W字'],
  'L shape': ['L 字形', 'L字'],
  Line: ['一字形', '直線'],
  'Corners only': ['仅角块', 'コーナーのみ'],
  'Adjacent corner swaps': ['相邻角块互换', '隣り合うコーナーの交換'],
  'Diagonal corner swaps': ['对角角块互换', '対角のコーナーの交換'],
  'G permutations': ['G 型置换', 'Gパーム'],
};
const aliasLabels = {
  H: ['H 型', 'H型'],
  Pi: ['π 型', 'パイ'],
  Headlights: ['车灯', 'ヘッドライト'],
  Chameleon: ['变色龙', 'カメレオン'],
  'Bow tie': ['领结', '蝶ネクタイ'],
  'Anti-Sune': ['反小鱼', '逆スーン'],
  Sune: ['小鱼', 'スーン'],
};
const sourceLabels = {
  'CubeSkills OLL algorithms': ['CubeSkills OLL 公式', 'CubeSkills の OLL 手順'],
  'Cube Dojang OLL reference': ['Cube Dojang OLL 参考资料', 'Cube Dojang の OLL 参考資料'],
  'CubeSkills PLL algorithms': ['CubeSkills PLL 公式', 'CubeSkills の PLL 手順'],
  'CubeDojang PLL cases': ['CubeDojang PLL 情形', 'CubeDojang の PLL パターン'],
};
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const formatMove = (move) => move.replaceAll("'", '′');
const searchKey = (value) => String(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const localLabel = (label, labels) => t(label, ...(labels[label] || [label, label]));
const caseDetail = ({ group, aliases }) => [aliases?.[0] && localLabel(aliases[0], aliasLabels), localLabel(group, groupLabels)].filter(Boolean).join(' · ');

function caseName(item, kind) {
  if (kind === 'oll') return item.name;
  const code = item.name.replace(/ perm$/, '');
  return t(item.name, `${code} 置换`, `${code}パーム`);
}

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
  name.textContent = caseName(item, kind);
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
          <div class="catalog-tabs" role="group" aria-label="${t('Last-layer step', '末层步骤', '最上段の手順')}">
            <button type="button" data-catalog-kind="oll" aria-pressed="true">OLL <span></span></button>
            <button type="button" data-catalog-kind="pll" aria-pressed="false">PLL <span></span></button>
          </div>
          <label class="catalog-search" for="catalog-search"><span>${t('Find a case', '查找情形', 'パターンを検索')}</span>
            <input id="catalog-search" type="search" autocomplete="off" spellcheck="false">
          </label>
          <div class="catalog-filters">
            <label for="catalog-group"><span>${t('Pattern group', '图形分类', '形の分類')}</span><select id="catalog-group"></select></label>
            <label for="catalog-pattern"><span>${t('Sticker pattern', '贴纸特征', 'ステッカーの特徴')}</span><select id="catalog-pattern"></select></label>
          </div>
        </div>
        <div class="catalog-results-heading">
          <p id="catalog-count" role="status"></p>
          <button class="text-button" id="catalog-clear" type="button" hidden>${t('Clear filters', '清除筛选', '絞り込みを解除')}</button>
        </div>
        <div id="catalog-results" class="catalog-results" role="group" aria-label="${t('Matching cases', '符合条件的情形', '条件に合うパターン')}"></div>
        <p id="catalog-empty" class="catalog-empty" hidden>${t('No cases match these filters.', '没有符合筛选条件的情形。', '条件に合うパターンがありません。')}</p>
        <footer id="catalog-sources" class="resource-footer" aria-label="${t('Algorithm references', '公式参考资料', '手順の参考資料')}"></footer>
      </div>
      <section id="catalog-player" class="demo-card catalog-player" aria-labelledby="catalog-case-heading">
        <div class="demo-header catalog-player-header">
          <div><h2 id="catalog-case-heading" tabindex="-1"></h2><p id="catalog-case-group"></p></div>
          <button id="catalog-reset" type="button" class="icon-button" aria-label="${t('Reset formula', '重置演示', '再生をリセット')}" title="${t('Reset formula', '重置演示', '再生をリセット')}">${icon('reset')}</button>
        </div>
        <div class="cube-stage catalog-stage">
          <canvas id="catalog-canvas" role="img" aria-label="${t('3D cube for the selected formula', '当前公式的 3D 魔方', '選択した手順の3Dキューブ')}"></canvas>
          <span class="stage-hint">${icon('hand')} ${t('Drag to rotate', '拖动旋转', 'ドラッグで回転')}</span>
        </div>
        <div class="demo-controls">
          <p id="catalog-tip" class="demo-caption"></p>
          <div class="catalog-move-label">
            <strong>${t('Move sequence', '公式步骤', '回転手順')}</strong>
            <button type="button" data-catalog-notation class="text-button">${t('Move notation', '转动记号', '回転記号')}</button>
          </div>
          <div class="move-strip catalog-moves" id="catalog-moves" aria-label="${t('Move sequence', '公式步骤', '回転手順')}"></div>
          <div class="playback catalog-playback">
            <button class="button button-primary" id="catalog-play" type="button"></button>
            <button class="button button-secondary playback-back" id="catalog-previous" type="button" aria-label="${t('Previous move', '上一步', '前の手')}" title="${t('Previous move', '上一步', '前の手')}">${icon('undo')}</button>
            <button class="button button-secondary" id="catalog-next" type="button">${icon('step')} ${t('Next move', '下一步', '次の手')}</button>
          </div>
          <div class="playback-settings"><span class="playback-count" id="catalog-progress"></span>
            <label for="catalog-speed">${t('Playback speed', '播放速度', '再生速度')} <select id="catalog-speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
          </div>
          <p id="catalog-outcome" class="catalog-outcome" role="status"></p>
          <button class="text-button catalog-return" id="catalog-return" type="button">${t('Back to cases', '返回情形列表', 'パターン一覧に戻る')}</button>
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
    const label = playing ? t('Pause', '暂停', '一時停止')
      : finished ? t('Replay', '重播', 'もう一度再生') : t('Play formula', '播放公式', '手順を再生');
    play.innerHTML = `${icon(playing ? 'pause' : 'play')}<span>${label}</span>`;
    play.disabled = moving && !playing;
    next.disabled = moving || playing || finished;
    previous.disabled = moving || playing || position === 0;
    find('#catalog-progress').textContent = t(`${position} / ${length} moves`, `${position} / ${length} 步`, `${position} / ${length} 手`);
    chips.forEach((chip, index) => {
      chip.classList.toggle('is-past', index < position);
      chip.classList.toggle('is-current', index === position);
      if (index === position) chip.setAttribute('aria-current', 'step');
      else chip.removeAttribute('aria-current');
    });
    const reached = finished && catalogGoalReached(cube.getStickers(), kind);
    outcome.textContent = finished ? (reached ? study[kind].finish : t('Sequence ended before reaching the target.', '公式执行完毕，尚未达到目标状态。', '手順が終了しましたが、目標の状態に達していません。')) : '';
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
    playerHeading.textContent = caseName(item, kind);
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
      const aliases = item.aliases || [];
      const labels = [item.id, item.name, caseName(item, kind), ...aliases, ...aliases.map((alias) => localLabel(alias, aliasLabels))];
      const matchesSearch = number ? item.number === Number(number[1]) : labels.some((label) => searchKey(label).includes(query));
      return (!group.value || item.group === group.value)
        && (!pattern.value || stickerPatterns(kind, item.facelets).includes(pattern.value))
        && matchesSearch;
    });
    find('#catalog-count').textContent = t(`${filtered.length} of ${data[kind].length} cases`, `显示 ${filtered.length} 个，共 ${data[kind].length} 个情形`, `全${data[kind].length}件中${filtered.length}件を表示`);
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
      const groups = [...new Set(data[kind].map((item) => item.group))]
        .map((value) => [value, localLabel(value, groupLabels)])
        .sort((left, right) => left[1].localeCompare(right[1], getLocale()));
      group.replaceChildren(new Option(t('All groups', '所有分类', 'すべての分類'), ''), ...groups.map(([value, label]) => new Option(label, value)));
      pattern.replaceChildren(new Option(t('All patterns', '所有特征', 'すべての特徴'), ''), ...patternOptions[kind].map(([value, label]) => new Option(label, value)));
      search.placeholder = study[kind].search;
      clearFilters();
      const references = (sources[kind] || []).map(({ label, href }) => {
        const link = document.createElement('a');
        link.textContent = localLabel(label, sourceLabels);
        link.href = href;
        link.target = '_blank';
        link.rel = 'noreferrer';
        return link;
      });
      find('#catalog-sources').replaceChildren(...(references.length ? [t('Algorithm references', '公式参考资料', '手順の参考資料'), ...references] : []));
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

  return { show, pause, getSelection: () => ({ kind, id: selected?.id }) };
}
