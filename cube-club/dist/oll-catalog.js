// One-look OLL alternatives, in conventional case-number order.
// Sources supply the case diagrams and standard notation. The library renders
// its own patterns from these executable formulas.
const algorithms = [
  "R U2 R2 F R F' U2 R' F R F'", // 01
  "r U r' U2 r U2 R' U2 R U' r'",
  "f R U R' U' f' U' F R U R' U' F'",
  "f R U R' U' f' U F R U R' U' F'",
  "r' U2 R U R' U r",
  "r U2 R' U' R U' r'",
  "r U R' U R U2 r'",
  "r' U' R U' R' U2 r",
  "R U R' U' R' F R2 U R' U' F'",
  "R U R' U R' F R F' R U2 R'", // 10
  "r' R2 U R' U R U2 R' U M'",
  "M' R' U' R U' R' U2 R U' M",
  "F U R U' R2 F' R U R U' R'",
  "R' F R U R' F' R F U' F'",
  "r' U' r R' U' R U r' U r",
  "r U r' R U R' U' r U' r'",
  "R U R' U R' F R F' U2 R' F R F'",
  "R U2 R2 F R F' U2 M' U R U' r'",
  "M U R U R' U' M' R' F R F'",
  "M U R U R' U' M2 U R U' r'", // 20
  "R U2 R' U' R U R' U' R U' R'",
  "R U2 R2 U' R2 U' R2 U2 R",
  "R2 D R' U2 R D' R' U2 R'",
  "r U R' U' r' F R F'",
  "F' r U R' U' r' F R",
  "R U2 R' U' R U' R'",
  "R U R' U R U2 R'",
  "r U R' U' M U R U' R'",
  "M U R U R' U' R' F R F' M'",
  "F U R U2 R' U' R U2 R' U' F'", // 30
  "R' U' F U R U' R' F' R",
  "R U B' U' R' U R B R'",
  "R U R' U' R' F R F'",
  "R U R2 U' R' F R U R U' F'",
  "R U2 R2 F R F' R U2 R'",
  "L' U' L U' L' U L U L F' L' F",
  "F R' F' R U R U' R'",
  "R U R' U R U' R' U' R' F R F'",
  "L F' L' U' L U F U' L'",
  "R' F R U R' U' F' U R", // 40
  "R U R' U R U2 R' F R U R' U' F'",
  "R' U' R U' R' U2 R F R U R' U' F'",
  "f' L' U' L U f",
  "F U R U' R' F'",
  "F R U R' U' F'",
  "R' U' R' F R F' U R",
  "F' L' U' L U L' U' L U F",
  "F R U R' U' R U R' U' F'",
  "r U' r2 U r2 U r2 U' r",
  "r' U r2 U' r2 U' r2 U r'", // 50
  "f R U R' U' R U R' U' f'",
  "R U R' U R U' B U' B' R'",
  "r' U' R U' R' U R U' R' U2 r",
  "r U R' U R U' R' U R U2 r'",
  "R U2 R2 U' R U' R' U2 F R F'",
  "r U r' U R U' R' U R U' R' r U' r'",
  "R U R' U' M' U R U' r'",
];

const groups = [
  ['Dot', [1, 2, 3, 4, 17, 18, 19, 20]],
  ['Square', [5, 6]],
  ['Lightning bolt', [7, 8, 11, 12, 39, 40]],
  ['Fish', [9, 10, 35, 37]],
  ['Knight move', [13, 14, 15, 16]],
  ['Top cross', [21, 22, 23, 24, 25, 26, 27]],
  ['Edges only', [28, 57]],
  ['Awkward shape', [29, 30, 41, 42]],
  ['P shape', [31, 32, 43, 44]],
  ['T shape', [33, 45]],
  ['C shape', [34, 46]],
  ['W shape', [36, 38]],
  ['L shape', [47, 48, 49, 50, 53, 54]],
  ['Line', [51, 52, 55, 56]],
];

const groupByNumber = new Map(groups.flatMap(([group, numbers]) => numbers.map((number) => [number, group])));
const nicknames = {
  21: ['H'], 22: ['Pi'], 23: ['Headlights'], 24: ['Chameleon'], 25: ['Bow tie'],
  26: ['Anti-Sune'], 27: ['Sune'],
};

export const ollCatalog = algorithms.map((algorithm, index) => {
  const number = index + 1;
  const label = String(number).padStart(2, '0');
  return {
    id: `oll-${label}`,
    number,
    name: `OLL ${label}`,
    group: groupByNumber.get(number),
    algorithm,
    aliases: nicknames[number] || [],
  };
});

export const ollSources = [
  { label: 'CubeSkills OLL algorithms', href: 'https://www.cubeskills.com/tutorials/oll-algorithms' },
  { label: 'Cube Dojang OLL reference', href: 'https://cubedojang.com/pdf/en/oll.pdf' },
];
