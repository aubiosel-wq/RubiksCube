// Case names follow CubeSkills. Sequences use the same notation as the 3D player.
// CubeDojang supplies fixed-grip alternatives for the cases often taught with rotations.
export const pllSources = [
  { label: 'CubeSkills PLL algorithms', href: 'https://www.cubeskills.com/uploads/pdf/tutorials/pll-algorithms.pdf' },
  { label: 'CubeDojang PLL cases', href: 'https://cubedojang.com/learn/pll/cases/' },
];

const cases = {
  'Edges only': [
    ['Ua', "R U' R U R U R U' R' U' R2"],
    ['Ub', "R2 U R U R' U' R' U' R' U R'"],
    ['H', 'M2 U M2 U2 M2 U M2'],
    ['Z', "M' U M2 U M2 U M' U2 M2 U'"],
  ],
  'Corners only': [
    ['Aa', "R' F R' B2 R F' R' B2 R2"],
    ['Ab', "R B' R F2 R' B R F2 R2"],
    ['E', "R B' R' F R B R' F' R B R' F R B' R' F'"],
  ],
  'Adjacent corner swaps': [
    ['T', "R U R' U' R' F R2 U' R' U' R U R' F'"],
    ['Ja', "R' U L' U2 R U' R' U2 R L"],
    ['Jb', "R U R' F' R U R' U' R' F R2 U' R'"],
    ['Ra', "R U' R' U' R U R D R' U' R D' R' U2 R'"],
    ['Rb', "R' U2 R U2 R' F R U R' U' R' F' R2"],
    ['F', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  ],
  'Diagonal corner swaps': [
    ['Y', "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
    ['V', "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"],
    ['Na', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
    ['Nb', "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
  ],
  'G permutations': [
    ['Ga', "R2 U R' U R' U' R U' R2 U' D R' U R D'"],
    ['Gb', "R' U' R U D' R2 U R' U R U' R U' R2 D"],
    ['Gc', "R2 U' R U' R U R' U R2 U D' R U' R' D"],
    ['Gd', "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  ],
};

export const pllCatalog = Object.entries(cases).flatMap(([group, entries]) =>
  entries.map(([code, algorithm]) => ({ id: code.toLowerCase(), name: `${code} perm`, group, algorithm })),
);
