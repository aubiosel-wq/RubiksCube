import { Cube, invertMoves, parseMoves } from './cube.js';
import { lessons as beginnerLessons } from './lessons.js';
import { advancedLessons, advancedResources } from './advanced.js';
import { SOLVED_FACELETS, applyMoves, formatFacelets, parseFacelets } from './solver.js';
import { mountScanner } from './scanner.js';
import { mountSolution } from './solution.js';
import { mountGraph } from './graph.js';
import { mountCatalog } from './catalog.js';
import { prepareCatalog } from './catalog-data.js';
import { ollCatalog, ollSources } from './oll-catalog.js';
import { pllCatalog, pllSources } from './pll-catalog.js';

const byId = (id) => document.getElementById(id);
const svgIcon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const formatMove = (move) => move.replace("'", '′');
const lessonUrl = (lesson) => `#learn/${lesson.id}`;
const demoCube = new Cube(byId('demo-canvas'));
const goalCube = new Cube(byId('goal-canvas'));
const practiceCube = new Cube(byId('practice-canvas'));
const shortestSetup = parseMoves('R U F2 L');
const shortestLesson = {
  id: 'shortest-path',
  title: 'Shortest solutions',
  heading: 'Find the fewest turns',
  summary: 'Compare a short solution with a proven shortest solution in the half-turn metric.',
  intro: 'An exact solver treats each cube state as a position and each face turn as a way to reach the next position. It searches for the shortest path back to solved.',
  steps: [
    { title: 'Count face turns', text: 'A 90° or 180° turn of one face counts as one move. In this metric, R and R2 each cost one move.' },
    { title: 'Find a solution and a lower bound', text: 'A working sequence gives an upper bound. The number of turns needed to solve a simpler part of the cube gives a lower bound. Both bound the distance to the full solution.' },
    { title: 'Rule out every shorter path', text: 'Search from the lower bound upward. If a branch needs more turns than the current limit, skip it. The first solution at a fully checked depth is a shortest one.' },
  ],
  tip: 'Every 3×3 state can be solved in 20 face turns or fewer. Proving the minimum for a specific state can take much longer than finding a short solution.',
  demoTitle: 'A four-turn solution',
  demoCaption: 'This state takes exactly four face turns. Play the solution, then check the result with the shortest search.',
  goalCaption: 'Every face is solid after four turns, including the half turn F2.',
  orientation: 'yellowUp',
  setup: shortestSetup,
  moves: invertMoves(shortestSetup),
};
const courses = { beginner: beginnerLessons, advanced: [...advancedLessons, shortestLesson] };
let course = 'beginner';
let lessons = courses[course];
let solutionInput;
let graphMounted = false;
let catalog;
const solution = mountSolution();
const scanner = mountScanner(byId('scan-mount'), { onSolve: (facelets) => launchSolution(facelets) });

function launchSolution(facelets, options = {}) {
  solutionInput = { facelets, options };
  window.location.hash = '#solution';
}

byId('try-optimal').addEventListener('click', () => {
  const facelets = formatFacelets(applyMoves(parseFacelets(SOLVED_FACELETS), shortestSetup));
  launchSolution(facelets, { method: 'optimal', returnUrl: lessonUrl(shortestLesson) });
});

function crossHighlight(vertical) {
  return ({ position: [x, y, z], normal }) => {
    const centerOrEdge = x === 0 || z === 0;
    if (normal[1] === vertical) return centerOrEdge;
    return vertical < 0 && normal[1] === 0 && centerOrEdge && (y === vertical || y === 0);
  };
}

const storageKey = 'cube-club:lessons-completed';
const faces = { U: 'Up', D: 'Down', L: 'Left', R: 'Right', F: 'Front', B: 'Back' };
const stickerPatterns = [
  ['blue', [1, 3, 4, 5, 7]], ['blue', [0, 1, 2, 3, 4, 5, 6, 7, 8]], ['green', [3, 4, 5, 6, 7, 8]],
  ['yellow', [1, 3, 4, 5, 7]], ['yellow', [0, 1, 2, 3, 4, 5, 6, 7, 8]], ['red', [0, 2, 6, 8]], ['green', [1, 3, 4, 5, 7]],
];
const advancedPatterns = [
  ['green', [1, 3, 4, 5, 7]], ['blue', [3, 4, 5, 6, 7, 8]], ['yellow', [0, 1, 2, 3, 4, 5, 6, 7, 8]],
  ['red', [0, 1, 2]], ['blue', [0, 2, 4, 6, 8]],
];
const goalCaptions = [
  'Four white edges touch the white center. Their other stickers match the four side centers.',
  'The bottom face is all white. The bottom row of each side also matches its center.',
  'The bottom and middle rows on all four sides match their centers.',
  'The four yellow edge stickers form a plus sign. Look at the top face to check the pattern.',
  'All nine stickers facing up are yellow.',
  'The top corner stickers match their side centers. Check both ends of each side’s top row.',
  'All six faces are solid colors. Rotate the cube to check the sides you can’t see.',
];

let completed = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) completed = new Set(saved.filter((id) => Object.values(courses).some((track) => track.some((lesson) => lesson.id === id))));
} catch {
  // Lessons are still usable when browser storage is unavailable.
}
let lessonIndex = 0;
let currentDemo;
let demoRevision = 0;
let moveIndex = 0;
let playing = false;
let turning = false;
let viewingGoal = false;
let practiceHistory = [];
let practiceRevision = 0;
let practiceAnnouncement = '';

function addTextWithMoves(element, text) {
  element.replaceChildren();
  const moves = /\b[UDLRFB][′']?2?(?: [UDLRFB][′']?2?)*(?![A-Za-z0-9])/g;
  let previousEnd = 0;
  for (const match of text.matchAll(moves)) {
    element.append(text.slice(previousEnd, match.index));
    const sequence = document.createElement('span');
    sequence.className = 'inline-moves';
    sequence.textContent = match[0];
    element.append(sequence);
    previousEnd = match.index + match[0].length;
  }
  element.append(text.slice(previousEnd));
}

function renderProgress() {
  const count = lessons.filter(({ id }) => completed.has(id)).length;
  byId('progress-count').textContent = `${count} / ${lessons.length}`;
  byId('progress-fill').style.width = `${count / lessons.length * 100}%`;
  byId('progress-fill').parentElement.setAttribute('aria-valuenow', count);
  byId('progress-fill').parentElement.setAttribute('aria-valuemax', lessons.length);
  byId('mobile-lesson-label').textContent = `${course === 'advanced' ? 'Advanced' : 'Beginner'} · Lesson ${lessonIndex + 1} of ${lessons.length}`;
  for (const list of [byId('lesson-nav'), byId('mobile-lesson-nav')]) {
    for (const [index, link] of [...list.children].entries()) {
      const done = completed.has(lessons[index].id);
      link.lastElementChild.innerHTML = done ? svgIcon('check') : String(index + 1).padStart(2, '0');
      if (index === lessonIndex) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
      link.setAttribute('aria-label', `${lessons[index].title}${done ? ', completed' : ''}`);
    }
  }
}

function setupNavigation() {
  byId('lesson-nav').replaceChildren();
  byId('mobile-lesson-nav').replaceChildren();
  byId('course-heading').textContent = course === 'advanced' ? 'Advanced methods' : 'Beginner method';
  for (const link of document.querySelectorAll('[data-course]')) {
    if (link.dataset.course === course) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  for (const [index, lesson] of lessons.entries()) {
    const link = document.createElement('a');
    link.href = lessonUrl(lesson);
    link.className = 'lesson-link';
    const [color, positions] = (course === 'advanced' ? advancedPatterns : stickerPatterns)[index];
    const icon = Array.from({ length: 9 }, (_, i) => `<span${positions.includes(i) ? ` class="tile-${color}"` : ''}></span>`).join('');
    link.innerHTML = `<span class="sticker-icon" aria-hidden="true">${icon}</span><span>${lesson.title}</span><span class="lesson-index" aria-hidden="true"></span>`;
    byId('lesson-nav').append(link);
    const mobileLink = link.cloneNode(true);
    mobileLink.addEventListener('click', () => { byId('mobile-lessons').open = false; });
    byId('mobile-lesson-nav').append(mobileLink);
  }
}

function updatePlayback() {
  const moveCount = currentDemo.moves.length;
  const atEnd = moveIndex >= moveCount;
  const play = byId('demo-play');
  play.innerHTML = `${svgIcon(playing ? 'pause' : atEnd ? 'reset' : 'play')}<span>${playing ? 'Pause' : atEnd ? 'Replay moves' : 'Play moves'}</span>`;
  play.disabled = turning && !playing;
  byId('demo-next').disabled = playing || turning || atEnd;
  byId('demo-previous').disabled = playing || turning || moveIndex === 0;
  byId('demo-move-count').textContent = `${moveIndex} / ${moveCount} ${moveCount === 1 ? 'move' : 'moves'}`;
  for (const [index, chip] of [...byId('demo-moves').children].entries()) {
    chip.classList.toggle('is-past', index < moveIndex);
    chip.classList.toggle('is-current', index === moveIndex);
    if (index === moveIndex) chip.setAttribute('aria-current', 'step');
    else chip.removeAttribute('aria-current');
  }
}

function resetDemo({ keepView = false } = {}) {
  demoRevision += 1;
  moveIndex = 0;
  playing = false;
  turning = false;
  demoCube.reset(currentDemo.setup, { orientation: currentDemo.orientation, keepView });
  byId('demo-status').textContent = '';
  updatePlayback();
}

function setDemoCase(index) {
  const lesson = lessons[lessonIndex];
  currentDemo = index === 0 ? lesson : lesson.cases[index - 1];
  byId('stage-label').textContent = (index === 0 ? lesson.demoTitle : currentDemo.title).toUpperCase();
  addTextWithMoves(byId('demo-caption'), index === 0 ? lesson.demoCaption : currentDemo.text);
  const chips = currentDemo.moves.map((move) => {
    const chip = document.createElement('kbd');
    chip.textContent = formatMove(move);
    return chip;
  });
  byId('demo-moves').replaceChildren(...chips);
  resetDemo();
}

function showGoal(show) {
  viewingGoal = show;
  byId('show-demo').setAttribute('aria-pressed', !show);
  byId('show-goal').setAttribute('aria-pressed', show);
  byId('demo-canvas').hidden = show;
  byId('goal-canvas').hidden = !show;
  byId('demo-controls').hidden = show;
  byId('goal-controls').hidden = !show;
  const reset = byId('demo-reset');
  const resetLabel = show ? 'Reset viewing angle' : 'Reset demonstration';
  reset.title = resetLabel;
  reset.setAttribute('aria-label', resetLabel);
  if (!show) {
    byId('stage-label').textContent = (currentDemo.demoTitle || currentDemo.title).toUpperCase();
    demoCube.draw();
    return;
  }
  playing = false;
  updatePlayback();
  const lesson = lessons[lessonIndex];
  byId('stage-label').textContent = 'LESSON GOAL';
  byId('goal-caption').textContent = lesson.goalCaption || (course === 'beginner' ? goalCaptions[lessonIndex] : lesson.summary);
  const view = goalCube.defaultView;
  const inspectUnderneath = ['white-cross', 'white-corners', 'cfop-cross', 'cfop-f2l'].includes(lesson.id);
  view.elevation = inspectUnderneath ? -Math.abs(view.elevation) : Math.abs(view.elevation);
  const highlight = ['white-cross', 'cfop-cross'].includes(lesson.id) ? crossHighlight(-1)
    : lesson.id === 'yellow-cross' ? crossHighlight(1) : null;
  goalCube.reset([...lesson.setup, ...lesson.moves], { orientation: lesson.orientation, highlight });
}

async function stepDemo(revision, direction) {
  const move = currentDemo.moves[direction > 0 ? moveIndex : moveIndex - 1];
  if (!move || turning) return false;
  turning = true;
  updatePlayback();
  const duration = (move.endsWith('2') ? 460 : 330) / Number(byId('demo-speed').value);
  const turned = await demoCube.turn(direction > 0 ? move : invertMoves([move])[0], { duration });
  if (revision !== demoRevision) return false;
  turning = false;
  if (turned) moveIndex += direction;
  if (moveIndex === currentDemo.moves.length) {
    playing = false;
    byId('demo-status').textContent = 'Demonstration complete. Select Goal to inspect the checkpoint.';
  } else if (turned && !playing) {
    byId('demo-status').textContent = `After ${moveIndex} of ${currentDemo.moves.length} moves.`;
  }
  updatePlayback();
  return turned;
}

byId('demo-play').addEventListener('click', async () => {
  if (playing) {
    playing = false;
    updatePlayback();
    return;
  }
  if (turning) return;
  if (moveIndex >= currentDemo.moves.length) resetDemo({ keepView: true });
  const revision = demoRevision;
  playing = true;
  while (playing && revision === demoRevision && moveIndex < currentDemo.moves.length) {
    if (!await stepDemo(revision, 1)) break;
  }
});
byId('demo-next').addEventListener('click', () => stepDemo(demoRevision, 1));
byId('demo-previous').addEventListener('click', () => stepDemo(demoRevision, -1));
byId('demo-reset').addEventListener('click', () => { if (viewingGoal) goalCube.resetView(); else resetDemo(); });
byId('show-demo').addEventListener('click', () => showGoal(false));
byId('show-goal').addEventListener('click', () => showGoal(true));
byId('case-select').addEventListener('change', (event) => setDemoCase(Number(event.target.value)));

function goToLesson(index) { window.location.hash = lessonUrl(lessons[index]); }

function renderLesson(index) {
  lessonIndex = index;
  const lesson = lessons[index];
  byId('nav-learn').href = lessonUrl(lesson);
  byId('step-label').textContent = `STEP ${index + 1} OF ${lessons.length}`;
  const period = document.createElement('span');
  period.className = 'title-period';
  period.textContent = '.';
  byId('lesson-heading').replaceChildren(lesson.heading, period);
  byId('lesson-summary').textContent = lesson.summary;
  addTextWithMoves(byId('lesson-intro'), lesson.intro);
  const steps = lesson.steps.map(({ title, text }, i) => {
    const item = document.createElement('li');
    const number = document.createElement('span');
    number.className = 'instruction-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = i + 1;
    const heading = document.createElement('h3');
    const description = document.createElement('p');
    heading.textContent = title;
    addTextWithMoves(description, text);
    item.append(number, heading, description);
    return item;
  });
  byId('lesson-steps').replaceChildren(...steps);
  addTextWithMoves(byId('lesson-tip'), lesson.tip);
  const isShortest = lesson.id === shortestLesson.id;
  const library = byId('lesson-library');
  const lastLayerLibrary = lesson.id === 'cfop-oll' ? 'oll' : lesson.id === 'cfop-pll' ? 'pll' : null;
  library.hidden = !lastLayerLibrary;
  if (lastLayerLibrary) {
    library.href = `#algorithms/${lastLayerLibrary}`;
    library.querySelector('span').textContent = `Open the full ${lastLayerLibrary.toUpperCase()} library`;
  }
  const graph = byId('graph-lab');
  graph.hidden = !isShortest;
  if (isShortest && !graphMounted) {
    mountGraph(graph, { onSolve: (facelets) => launchSolution(facelets, { method: 'optimal', returnUrl: lessonUrl(shortestLesson) }) });
    graphMounted = true;
  }
  byId('try-optimal').hidden = !isShortest;
  byId('beginner-resources').hidden = course !== 'beginner';
  byId('advanced-resources').hidden = course !== 'advanced' || isShortest;
  byId('optimal-resources').hidden = !isShortest;
  byId('previous-lesson').hidden = index === 0;
  byId('complete-lesson').querySelector('span').textContent = index === lessons.length - 1 ? 'Mark complete' : 'Mark complete & continue';
  byId('completion-status').hidden = true;
  byId('case-select-wrap').hidden = !lesson.cases?.length;
  const options = [lesson.demoTitle, ...(lesson.cases || []).map(({ title }) => title)];
  byId('case-select').replaceChildren(...options.map((title, i) => new Option(title, i)));
  setDemoCase(0);
  showGoal(false);
  renderProgress();
}

byId('previous-lesson').addEventListener('click', () => goToLesson(lessonIndex - 1));
byId('complete-lesson').addEventListener('click', () => {
  completed.add(lessons[lessonIndex].id);
  try { localStorage.setItem(storageKey, JSON.stringify([...completed])); } catch { /* Browser storage is optional. */ }
  renderProgress();
  if (lessonIndex < lessons.length - 1) {
    goToLesson(lessonIndex + 1);
    return;
  }
  const message = byId('completion-status');
  message.hidden = false;
  message.textContent = lessons.every(({ id }) => completed.has(id)) ? 'All lessons in this track are complete.' : 'Final lesson marked complete.';
});

function updatePractice() {
  const solved = practiceCube.isSolved();
  byId('practice-status').textContent = solved ? 'SOLVED' : practiceAnnouncement || 'IN PROGRESS';
  byId('practice-undo').disabled = practiceHistory.length === 0;
}

for (const face of Object.keys(faces)) {
  for (const [suffix, direction] of [['', 'clockwise'], ["'", 'counterclockwise'], ['2', '180 degrees']]) {
    const move = face + suffix;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-secondary';
    button.textContent = formatMove(move);
    button.setAttribute('aria-label', `${move}, ${faces[face]} face ${direction}`);
    button.title = `${faces[face]} face ${direction}`;
    button.addEventListener('click', async () => {
      const revision = practiceRevision;
      if (await practiceCube.turn(move) && revision === practiceRevision) {
        practiceHistory.push(move);
        practiceAnnouncement = '';
        updatePractice();
      }
    });
    byId('practice-moves').append(button);
  }
}
byId('practice-scramble').addEventListener('click', () => {
  practiceRevision += 1;
  const scramble = practiceCube.scramble();
  practiceHistory = [];
  practiceAnnouncement = 'SCRAMBLED';
  byId('scramble-notation').textContent = scramble.map(formatMove).join(' ');
  byId('scramble-output').hidden = false;
  updatePractice();
});
byId('practice-reset').addEventListener('click', () => {
  practiceRevision += 1;
  practiceCube.reset();
  practiceHistory = [];
  practiceAnnouncement = '';
  byId('scramble-output').hidden = true;
  updatePractice();
});
byId('practice-undo').addEventListener('click', async () => {
  const revision = practiceRevision;
  const previous = practiceHistory.at(-1);
  if (previous && await practiceCube.turn(invertMoves([previous])[0]) && revision === practiceRevision) {
    practiceHistory.pop();
    updatePractice();
  }
});
byId('practice-view-reset').addEventListener('click', () => practiceCube.resetView());

const notation = byId('notation-dialog');
for (const id of ['open-notation', 'practice-notation']) {
  byId(id).addEventListener('click', () => notation.showModal());
}
byId('catalog-mount').addEventListener('click', (event) => {
  if (!event.target.closest('[data-catalog-notation]')) return;
  byId('advanced-notation').open = true;
  notation.showModal();
});
notation.addEventListener('click', (event) => {
  if (event.target === notation) notation.close();
});

function navigate(focus = false) {
  const hash = window.location.hash;
  const view = hash === '#practice' ? 'practice' : hash === '#scan' || (hash === '#solution' && !solutionInput) ? 'scan'
    : hash === '#solution' ? 'solution' : hash === '#algorithms' || hash.startsWith('#algorithms/') ? 'algorithms' : 'learn';
  document.querySelector('.workspace').classList.toggle('is-wide', view !== 'learn');
  byId('lesson-sidebar').hidden = view !== 'learn';
  for (const name of ['learn', 'practice', 'scan', 'solution', 'algorithms']) byId(`${name}-view`).hidden = view !== name;
  for (const [id, active] of [['nav-learn', view === 'learn'], ['nav-practice', view === 'practice'], ['nav-algorithms', view === 'algorithms'], ['nav-scan', view === 'scan' || view === 'solution']]) {
    const link = byId(id);
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (view !== 'learn' && currentDemo) resetDemo();
  if (view !== 'scan') scanner.pause();
  if (view !== 'solution') solution.pause();
  if (view !== 'algorithms') catalog?.pause();

  if (view === 'practice') {
    practiceCube.draw();
    updatePractice();
  } else if (view === 'solution') {
    solution.open(solutionInput.facelets, solutionInput.options);
  } else if (view === 'algorithms') {
    const [, kind, caseId] = hash.split('/');
    catalog ??= mountCatalog(byId('catalog-mount'), {
      oll: prepareCatalog(ollCatalog, 'oll'), pll: prepareCatalog(pllCatalog, 'pll'),
      sources: { oll: ollSources, pll: pllSources },
      onKindChange: (nextKind) => { window.location.hash = `#algorithms/${nextKind}`; },
    });
    catalog.show(kind === 'pll' ? 'pll' : 'oll', caseId);
  } else if (view === 'learn') {
    const requestedCourse = courses.advanced.some((lesson) => lessonUrl(lesson) === hash) ? 'advanced' : 'beginner';
    if (course !== requestedCourse) {
      course = requestedCourse;
      lessons = courses[course];
      byId('mobile-lessons').open = false;
      setupNavigation();
    }
    const requested = lessons.findIndex((lesson) => lessonUrl(lesson) === hash);
    renderLesson(Math.max(requested, 0));
  }
  if (focus) {
    window.scrollTo(0, 0);
    byId(view === 'learn' ? 'lesson-heading' : `${view}-heading`).focus({ preventScroll: true });
  }
}

for (const { label, href } of advancedResources) {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noreferrer';
  byId('advanced-resources').append(link);
}
setupNavigation();
window.addEventListener('hashchange', () => navigate(true));
navigate();
