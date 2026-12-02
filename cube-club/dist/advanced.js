import { invertMoves, parseMoves } from './cube.js';
import { cfopAlgorithms } from './methods.js';

function demo(sequence, goalSetup = []) {
  const moves = parseMoves(sequence);
  return {
    orientation: 'yellowUp',
    moves,
    setup: [...goalSetup, ...invertMoves(moves)],
  };
}

const { edgeOrientation, cornerOrientation, cornerPermutation, edgePermutation } = cfopAlgorithms;
const [[, orientLine]] = edgeOrientation;
const [[, sune]] = cornerOrientation;
const [, [, tPerm], [, yPerm]] = cornerPermutation;
const [[, uaPerm]] = edgePermutation;
const pll = demo(`${tPerm} ${uaPerm}`);
const oll = demo(`${orientLine} ${sune}`, pll.setup);
const f2l = demo("R U R'", oll.setup);
const cross = demo('F2 R2 D', f2l.setup);

const edgeClues = {
  'L shape': 'Two adjacent edge stickers face up at the front and right. The first sequence orients the edges. Sune turns the corners afterward.',
  Dot: 'No edge sticker faces up at first. Two six-turn groups orient the edges, then Sune turns the corners.',
};
const cornerClues = {
  Sune: 'The yellow cross is up. The up-facing yellow corner is at the front left. The other three corners are twisted in the same direction.',
  'Anti-Sune': 'The up-facing yellow corner is at the back right. The other three twist the opposite way from Sune.',
  'H pattern': 'No corners face up. The four twists alternate around the top. Find the two opposite sides that each show two yellow corner stickers.',
  'Pi pattern': 'No corners face up. Find the side with two yellow corner stickers and check the yellow stickers on the adjacent sides.',
  'T pattern': 'Two adjacent corners face up and the other two point outward on opposite sides. Inspect the back corners in this example.',
  'Bow tie': 'The up-facing yellow corners sit diagonally across the top. Compare the yellow stickers on the other two corners.',
  Headlights: 'The front corners show yellow on the same side. The two back corners already face up.',
};
const permutationClues = {
  'Ub perm': 'The corners are in place. The three displaced edges cycle in the reverse direction from Ua.',
  'H perm': 'Every edge is opposite its slot. The sequence swaps both pairs and keeps the corners in place.',
  'Z perm': 'Each wrong edge is next to its slot. The sequence swaps the two neighboring pairs and keeps the corners in place.',
};

function casesFrom(entries, clues, goalSetup) {
  return entries.filter(([name]) => name in clues).map(([title, sequence]) => ({
    title,
    text: clues[title],
    ...demo(sequence, goalSetup),
  }));
}


export const advancedLessons = [
  {
    id: 'cfop-cross',
    title: 'Cross',
    heading: 'Build the cross directly',
    summary: 'Plan the four bottom edges together so each one lines up with its side center.',
    demoTitle: 'Insert two edges together',
    demoCaption: 'In this setup, two half turns bring the last edges down. A final D turn aligns the cross with all four side centers.',
    intro: 'CFOP solves the cross, pairs the first two layers, orients the last layer, and then permutes it. Start with white on the bottom and plan the cross before you turn.',
    steps: [
      { title: 'Find all four edges', text: 'Locate the white edges. Their other colors tell you the order around the white center. Mentally track where every planned turn sends each one.' },
      { title: 'Build on the bottom', text: 'A side half turn can send an up-facing white edge straight down. Use a bottom turn to position a slot for an incoming edge or to move a solved edge out of the way temporarily.' },
      { title: 'Align the group', text: 'The four edges can be in the right order before they match their centers. Use D, D′, or D2 to align them together.' },
    ],
    tip: 'Practice planning two edges without turning the cube. Add a third and fourth as you get comfortable tracking pieces out of sight.',
    goalCaption: 'The four white edges surround the white center and line up with their side centers.',
    ...cross,
  },
  {
    id: 'cfop-f2l',
    title: 'F2L',
    heading: 'Pair corners and edges',
    summary: 'Solve each white corner and its matching middle edge together in one slot.',
    demoTitle: 'Basic right-slot insert',
    demoCaption: 'Follow the white–green–orange corner and green–orange edge. R U R′ brings the two pieces together in the front-right slot.',
    intro: 'F2L means First Two Layers. Keep the white cross underneath. Each of the four slots sits between two side centers and needs one bottom corner and one middle edge.',
    steps: [
      { title: 'Find a matching pair', text: 'Choose a white corner. Find the edge with the corner’s other two colors. If either piece is trapped in a slot, use a short side–top–side sequence to bring it into the top layer.' },
      { title: 'Connect and insert', text: 'Look at the side color and the orientation of the white sticker. Use the top layer to set up a basic insert. Turn a side to open the slot, use U to move the pieces, then undo that side turn to close the slot.' },
      { title: 'Protect completed slots', text: 'Work with the face of an unsolved slot when temporarily hiding a piece. Repeat for all four pairs, checking the cross and any completed slots after each insert.' },
    ],
    tip: 'Turn slowly while tracking the two pieces through the entire insert. Once you can predict where they go, start looking for the next pair during the turn.',
    goalCaption: 'Each first-layer corner and middle edge sits in its matching slot. The bottom two rows on every side are solid.',
    ...f2l,
    cases: [
      { title: 'Basic left-slot insert', text: 'This mirror uses L′ U′ L to insert the white corner and its matching edge into the front-left slot.', ...demo("L' U' L", oll.setup) },
      { title: 'Set up a right-slot insert', text: 'The corner and edge need a top-layer adjustment. Use U first, then insert with R U′ R′.', ...demo("U R U' R'", oll.setup) },
      { title: 'Pair, then insert', text: 'The sequence uses a right trigger to separate the pieces safely. A top turn aligns the pair for the final right-slot insert.', ...demo("R U2 R' U R U' R'", oll.setup) },
    ],
  },
  {
    id: 'cfop-oll',
    title: 'OLL',
    heading: 'Orient the last layer',
    summary: 'Make all nine top stickers face up while keeping the first two layers solved.',
    demoTitle: 'Line, then Sune',
    demoCaption: 'The six-turn edge sequence makes the yellow cross. A seven-turn Sune then orients the corners in this example.',
    intro: 'Orientation of the Last Layer turns the pieces so yellow faces up. Their side colors can still be out of order. Start with two looks, one for edges and one for corners.',
    steps: [
      { title: 'Read the four edge stickers', text: 'Ignore the corners first. A line, an L, or a dot tells you how to orient the edges. For the line, hold it left to right and do F R U R′ U′ F′.' },
      { title: 'Read corner stickers on top and sides', text: 'Once the cross is up, count how many corners face yellow up and inspect the remaining yellow stickers on the side faces. Sune and Anti-Sune start with one yellow corner up, but their side stickers point in different directions.' },
      { title: 'Work toward one-look OLL', text: 'Learn the shared patterns first and add whole-top cases one at a time. One-look OLL recognizes the edge and corner pattern together and orients all eight pieces with one algorithm.' },
    ],
    tip: 'Compare the Sune and Anti-Sune demos from the sides. The top silhouettes look similar, so the direction of the side stickers is useful for recognition.',
    goalCaption: 'Every up-facing sticker is yellow. Side stickers can still be out of order.',
    ...oll,
    cases: [
      ...casesFrom(edgeOrientation.map(([name, sequence]) => [name, `${sequence} ${sune}`]), edgeClues, pll.setup),
      ...casesFrom(cornerOrientation, cornerClues, pll.setup),
      { title: 'One-look T shape', text: 'Recognize the T pattern using the top and side stickers together. This one-look case orients edges and corners in a single algorithm.', ...demo("R U R' U' R' F R F'", pll.setup) },
    ],
  },
  {
    id: 'cfop-pll',
    title: 'PLL',
    heading: 'Permute the last layer',
    summary: 'Move oriented pieces into their final slots so every side matches its center.',
    demoTitle: 'Corners, then edge cycle',
    demoCaption: 'The T perm aligns the last-layer corners in this example. A Ua perm then cycles three edges and completes the solve.',
    intro: 'Permutation of the Last Layer moves the top pieces without changing which stickers face up. First practice identifying corner patterns, then learn to read corner and edge patterns together.',
    steps: [
      { title: 'Compare the two top corners on each side', text: 'A side with two matching corner stickers is a reference. A T perm swaps one adjacent pair of corners (and a pair of edges). A Y perm swaps a diagonal pair of corners (and a pair of edges).' },
      { title: 'Recognize the edges that must cycle', text: 'Once the corners match, an aligned side can anchor a three-edge cycle. Ua and Ub cycle in opposite directions. If no edge matches, look for a two-pair swap.' },
      { title: 'Check the final top turn', text: 'Some cases finish with all the pieces grouped correctly but the top layer shifted. Use U, U′, or U2 to align it with the centers. With one-look PLL, choose one algorithm for the whole pattern.' },
    ],
    tip: 'A full top row of one color can still be rotated away from its center. Include the center when checking whether a side is aligned.',
    goalCaption: 'All six faces are solid colors.',
    ...pll,
    cases: [
      { title: 'One-look T perm', text: 'One algorithm swaps an adjacent corner pair and an edge pair. Here it solves the whole last layer.', ...demo(tPerm) },
      { title: 'One-look Y perm', text: 'Notice how the two displaced corners lie diagonally across the top. One algorithm swaps those corners and the two affected edges.', ...demo(yPerm) },
      ...casesFrom(edgePermutation, permutationClues),
    ],
  },
];

export const advancedResources = [
  { label: 'CubeSkills F2L cases', href: 'https://www.cubeskills.com/tutorials/f2l' },
  { label: 'CubeSkills four-look last layer', href: 'https://www.cubeskills.com/tutorials/4-look-last-layer' },
  { label: 'Full OLL and PLL reference', href: 'https://www.cubeskills.com/tutorials/2-look-last-layer' },
];
