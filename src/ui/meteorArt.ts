// Art for Meteor Defense, drawn in the dragons' cel-shaded look: dark outline, flat base, one
// shadow and one light. The rock is centred on 0,0 so the screen can place it by its middle, and
// its tail points along +x and is turned (--ang) to stream back the way the meteor came.

const LINE = '#24140f';

/** Three rocks, each a lumpy outline with its own craters (x, y, size). */
const ROCKS: Array<{ d: string; craters: Array<[number, number, number]> }> = [
  { d: 'M-8 -45 L16 -43 L31 -31 L44 -12 L41 9 L45 21 L29 38 L7 45 L-15 41 L-25 43 L-42 24 L-45 2 L-38 -16 L-40 -26 L-23 -39 Z', craters: [[-14, -14, 11], [17, 10, 8], [-10, 23, 6], [20, -21, 5]] },
  { d: 'M-18 -41 L4 -46 L21 -38 L27 -39 L43 -20 L46 3 L36 19 L33 32 L12 44 L-9 42 L-30 36 L-34 25 L-46 8 L-41 -14 L-30 -24 Z', craters: [[10, -13, 12], [-20, 4, 8], [9, 23, 7], [-14, -27, 5]] },
  { d: 'M-4 -44 L22 -40 L39 -23 L37 -10 L46 6 L38 27 L18 35 L10 45 L-13 44 L-35 31 L-46 10 L-40 -5 L-43 -19 L-27 -36 L-14 -37 Z', craters: [[-17, 8, 12], [15, -17, 9], [16, 16, 6], [-19, -20, 5]] },
];

const flame = (d: string, fill: string): string => `<g><path d="${d}" fill="${fill}"/></g>`;

export function meteorSvg(kind: number, boss: boolean): string {
  const r = ROCKS[kind % ROCKS.length];
  // The big one is darker, with lava showing through its cracks.
  const [base, shade, light, hole] = boss ? ['#5b3a4a', '#38222f', '#83566a', '#2c1a25'] : ['#8a6a55', '#5d4337', '#b08d72', '#4a342b'];
  const id = `mr${kind % ROCKS.length}${boss ? 'b' : ''}`;
  const craters = r.craters
    .map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${(s * 0.82).toFixed(1)}" fill="${hole}"/><path d="M${x - s} ${y + 1} a${s} ${(s * 0.82).toFixed(1)} 0 0 0 ${s * 2} 0" fill="none" stroke="${light}" stroke-width="2.4" stroke-linecap="round"/>`)
    .join('');
  const lava = boss ? '<path d="M-30 -20 L-14 -4 L-20 12 L-4 22 L-8 40 M-14 -4 L6 -8 L14 -26 M6 -8 L22 2 L38 -2" fill="none" stroke="#ff922b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M-30 -20 L-14 -4 L-20 12 L-4 22 L-8 40 M-14 -4 L6 -8 L14 -26 M6 -8 L22 2 L38 -2" fill="none" stroke="#ffe066" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' : '';
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><defs><clipPath id="${id}"><path d="${r.d}"/></clipPath></defs>
<g class="mt-tail">
${flame('M-34 -50 C10 -66 52 -44 84 -50 C74 -40 92 -32 122 -30 C108 -20 138 -8 196 2 C140 10 118 14 128 26 C98 24 86 34 92 46 C54 38 12 66 -34 50 C-60 30 -60 -30 -34 -50Z', '#e8590c')}
${flame('M-32 -42 C8 -54 40 -34 66 -38 C60 -28 78 -20 104 -18 C94 -8 116 -2 150 2 C112 8 94 8 100 20 C74 18 64 26 68 36 C38 30 8 54 -32 42 C-52 24 -52 -24 -32 -42Z', '#ff922b')}
${flame('M-28 -32 C8 -42 32 -22 52 -24 C50 -14 66 -8 104 2 C70 8 58 8 58 20 C36 18 8 42 -28 32 C-44 18 -44 -18 -28 -32Z', '#ffe066')}
<circle cx="142" cy="-26" r="5" fill="#ff922b"/><circle cx="164" cy="20" r="4" fill="#ffd43b"/><circle cx="116" cy="40" r="3.5" fill="#ff922b"/>
</g>
<path d="${r.d}" fill="${base}"/>
<g clip-path="url(#${id})"><path d="M52 -34 C30 14 2 34 -50 34 L-50 60 L60 60 L60 -34Z" fill="${shade}"/><path d="M-50 -10 C-34 -34 -14 -44 24 -46 L-10 -60 L-60 -50Z" fill="${light}"/>${craters}${lava}<path d="M-50 -6 C-46 26 -26 44 8 50" fill="none" stroke="#ffa94d" stroke-width="7" opacity="0.9"/></g>
<path d="${r.d}" fill="none" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

/** Far and near hills, stretched across the bottom of the sky. */
export const hillsSvg = `<svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 62 L38 30 L66 52 L112 12 L150 46 L186 28 L232 62 L276 22 L316 50 L352 32 L400 60 V120 H0Z" fill="#3a2468"/>
<path d="M112 12 L124 40 L108 52 L150 46Z M276 22 L288 46 L274 56 L316 50Z M38 30 L46 50 L66 52Z" fill="#4e3385"/>
<path d="M0 88 C60 66 120 72 180 84 C250 98 320 74 400 80 V120 H0Z" fill="#2a4a4f"/>
<path d="M0 106 C90 88 170 96 240 102 C310 108 350 96 400 100 V120 H0Z" fill="#1d3438"/></svg>`;

/** The dragon's ledge: a grassy shelf of rock. */
export const ledgeSvg = `<svg viewBox="0 0 300 130" aria-hidden="true">
<path d="M0 62 C40 50 150 50 232 60 C262 64 276 72 270 82 C262 94 236 96 226 112 L216 130 H0Z" fill="#5d4a6b"/>
<path d="M0 98 C60 88 120 104 226 100 L216 130 H0Z" fill="#43344f"/>
<path d="M60 84 L78 104 M130 80 L122 98 L134 112 M188 82 L176 98" fill="none" stroke="#2c2036" stroke-width="4" stroke-linecap="round"/>
<path d="M0 54 C50 40 160 42 236 54 C268 60 280 70 268 78 C256 84 246 74 234 80 C222 88 208 74 194 78 C178 86 164 72 146 76 C128 84 112 70 94 76 C76 84 58 72 40 78 C24 84 10 76 0 80Z" fill="#51a35b"/>
<path d="M0 54 C50 40 160 42 236 54 C254 58 264 62 268 68 C200 54 80 50 0 64Z" fill="#82cf7f"/>
<path d="M0 54 C50 40 160 42 236 54 C268 60 280 70 268 78 C256 84 246 74 234 80 C222 88 208 74 194 78 C178 86 164 72 146 76 C128 84 112 70 94 76 C76 84 58 72 40 78 C24 84 10 76 0 80" fill="none" stroke="#1d1230" stroke-width="4" stroke-linejoin="round"/>
<path d="M270 80 C262 94 236 96 226 112 L216 130" fill="none" stroke="#1d1230" stroke-width="4" stroke-linejoin="round"/></svg>`;
