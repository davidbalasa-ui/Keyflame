// Draws a math problem's picture (clock, fraction bar, number line, shapes, graphs) as SVG markup.
// Every value comes from our own generators, never from typed text.

import type { Visual } from '../game/mathSkills/types';
import { show } from '../game/mathSkills/num';
import type { VisualSlot } from '../game/mathSkills/slot';

const INK = '#f1ecff';
const SOFT = '#9d8fd6';
const FILL = '#ffd43b';
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const txt = (x: number, y: number, s: string, size = 14, anchor = 'middle', fill = INK): string => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}" font-family="inherit" font-weight="600">${esc(s)}</text>`;

/** The gap the kid's answer lands in: a gold ? with a dark edge, so it reads over lines and colors. */
const gap = (x: number, y: number, size = 18, anchor = 'middle', s = '?'): string =>
  `<text class="vis-slot" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${FILL}" stroke="#0b1030" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="inherit" font-weight="700">${s}</text>`;

/** One marked angle: its corner, and the two directions it opens between (radians, counterclockwise). */
export interface AngleMark {
  at: { x: number; y: number };
  from: number;
  to: number;
}

/** Two flat lines crossed by a slanted one: where the given angle and the asked one sit. */
export function parallelMarks(deg: number, ask: 'corresponding' | 'alternate' | 'same-side' | 'vertical'): { up: AngleMark['at']; low: AngleMark['at']; a: number; given: AngleMark; asked: AngleMark } {
  const a = (deg * Math.PI) / 180;
  const lean = 42 / Math.tan(a);
  const up = { x: 130 + lean, y: 44 };
  const low = { x: 130 - lean, y: 128 };
  const topRight = (at: AngleMark['at']): AngleMark => ({ at, from: 0, to: a });
  const bottomLeft = (at: AngleMark['at']): AngleMark => ({ at, from: Math.PI, to: Math.PI + a });
  const bottomRight = (at: AngleMark['at']): AngleMark => ({ at, from: Math.PI + a, to: 2 * Math.PI });
  // Interior pairs sit between the two lines: alternate on opposite sides, same-side on one side.
  if (ask === 'alternate') return { up, low, a, given: topRight(low), asked: bottomLeft(up) };
  if (ask === 'same-side') return { up, low, a, given: topRight(low), asked: bottomRight(up) };
  return { up, low, a, given: topRight(up), asked: ask === 'vertical' ? bottomLeft(up) : topRight(low) };
}

/** One flame pip (a dragon shot or an ember), centered at x, y. */
const flame = (x: number, y: number, r: number, fill = '#ff922b'): string =>
  `<path d="M${x} ${y - r * 1.4} C${x + r} ${y - r * 0.4} ${x + r} ${y + r} ${x} ${y + r} C${x - r} ${y + r} ${x - r} ${y - r * 0.4} ${x} ${y - r * 1.4} Z" fill="${fill}" stroke="#7a2e00" stroke-width="0.8"/><circle cx="${x}" cy="${y + r * 0.3}" r="${r * 0.4}" fill="#ffe066"/>`;

/** A falling meteor: a lumpy rock with a flame tail streaming up and to the right (where it came from). */
const meteorPip = (cx: number, cy: number): string =>
  `<path d="M${cx + 9} ${cy + 7} Q${cx + 15} ${cy - 5} ${cx + 21} ${cy - 23} Q${cx + 5} ${cy - 15} ${cx - 7} ${cy - 9} Z" fill="#ff6b1a" opacity="0.9"/>` +
  `<path d="M${cx + 6} ${cy + 3} Q${cx + 11} ${cy - 5} ${cx + 15} ${cy - 16} Q${cx + 5} ${cy - 11} ${cx - 2} ${cy - 6} Z" fill="#ffd43b"/>` +
  `<path d="M${cx - 11} ${cy - 3} L${cx - 6} ${cy - 10} L${cx + 2} ${cy - 11} L${cx + 9} ${cy - 6} L${cx + 11} ${cy + 2} L${cx + 7} ${cy + 9} L${cx - 1} ${cy + 11} L${cx - 8} ${cy + 8} Z" fill="#8c6a4f" stroke="#3d2b1f" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M${cx - 8} ${cy - 2} L${cx - 4} ${cy - 7} L${cx + 2} ${cy - 8}" fill="none" stroke="#b08a68" stroke-width="1.6" stroke-linecap="round"/>` +
  `<circle cx="${cx - 2}" cy="${cy + 2}" r="3" fill="#6b4f3a"/><circle cx="${cx + 5}" cy="${cy - 2}" r="2" fill="#6b4f3a"/>`;

/** A small dragon head, drawn in the game's own shapes, that marks a point on a grid (its nose ring sits on the point). */
const dragonMark = (x: number, y: number): string =>
  `<g transform="translate(${x} ${y})"><path d="M-9 -3 L-13 -15 L-4 -9 Z M9 -3 L13 -15 L4 -9 Z" fill="#ffd43b" stroke="#5c3b0a" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 -12 C8 -12 11 -6 10 0 C9 6 5 10 0 10 C-5 10 -9 6 -10 0 C-11 -6 -8 -12 0 -12 Z" fill="#ff6b3d" stroke="#7a1f0a" stroke-width="1.4"/><circle cx="-4" cy="-3" r="2" fill="#fff"/><circle cx="4" cy="-3" r="2" fill="#fff"/><circle cx="-4" cy="-3" r="0.9" fill="#1a1a2e"/><circle cx="4" cy="-3" r="0.9" fill="#1a1a2e"/><circle cx="0" cy="0" r="2.2" fill="#fff3bf" stroke="#1a1a2e" stroke-width="1"/></g>`;
/** A treasure gem that marks a point on a grid. */
const gemMark = (x: number, y: number): string =>
  `<path d="M${x} ${y - 10} L${x + 9} ${y - 2} L${x} ${y + 10} L${x - 9} ${y - 2} Z" fill="#4dd4ff" stroke="#0b5a75" stroke-width="1.5" stroke-linejoin="round"/><path d="M${x - 9} ${y - 2} H${x + 9}" stroke="#0b5a75" stroke-width="1"/><circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/>`;

/** A pile of gems for the hoard: chests of 100, pouches of 10, single gems. Returns markup and width. */
function pile(n: number, x0: number, faded: boolean): { s: string; w: number; h: number } {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  let s = '';
  let x = x0;
  let bottom = 26;
  const grid = (count: number, cell: number, draw: (cx: number, cy: number) => string): void => {
    if (!count) return;
    const cols = Math.min(3, count);
    bottom = Math.max(bottom, 14 + Math.ceil(count / 3) * cell);
    for (let i = 0; i < count; i++) s += draw(x + (i % cols) * cell + cell / 2, 14 + Math.floor(i / 3) * cell + cell / 2);
    x += cols * cell + 6;
  };
  grid(hundreds, 22, (cx, cy) => `<rect x="${cx - 9}" y="${cy - 7}" width="18" height="14" rx="2" fill="#c98a2b" stroke="#5c3b0a" stroke-width="1.2"/><rect x="${cx - 9}" y="${cy - 7}" width="18" height="5" rx="2" fill="#e0a43a" stroke="#5c3b0a" stroke-width="1"/><rect x="${cx - 2}" y="${cy - 3}" width="4" height="4" fill="#ffd43b"/>`);
  grid(tens, 16, (cx, cy) => `<path d="M${cx - 6} ${cy + 6} Q${cx - 7} ${cy - 2} ${cx - 3} ${cy - 4} L${cx - 4} ${cy - 7} H${cx + 4} L${cx + 3} ${cy - 4} Q${cx + 7} ${cy - 2} ${cx + 6} ${cy + 6} Z" fill="#9775fa" stroke="#3b2a80" stroke-width="1.1"/>${txt(cx, cy + 4, '10', 6.5)}`);
  grid(ones, 12, (cx, cy) => `<path d="M${cx} ${cy - 5} L${cx + 4.5} ${cy - 1} L${cx} ${cy + 5} L${cx - 4.5} ${cy - 1} Z" fill="#4dd4ff" stroke="#0b5a75" stroke-width="1"/>`);
  if (x === x0) x += 10;
  const w = x - x0 - 6;
  return { s: faded ? `<g opacity="0.5">${s}</g>` : s, w, h: bottom };
}

/** One log from (x1, y1) to (x2, y2), with bark lines and round ends. */
const log = (x1: number, y1: number, x2: number, y2: number): string =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#5c3a17" stroke-width="12" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a9733a" stroke-width="8" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="4" fill="#e0b177" stroke="#5c3a17" stroke-width="1.2"/><circle cx="${x2}" cy="${y2}" r="4" fill="#e0b177" stroke="#5c3a17" stroke-width="1.2"/>`;

/** The picture. With `slot`, it carries a ? where the answer goes (see slot.ts). */
export function visualSvg(v: Visual, slot: VisualSlot | null = null): string {
  switch (v.kind) {
    case 'clock': {
      const ticks = Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return txt(60 + 40 * Math.sin(a), 65 - 40 * Math.cos(a), String(i || 12), 12);
      }).join('');
      const ma = (v.m / 60) * 2 * Math.PI;
      const ha = (((v.h % 12) + v.m / 60) / 12) * 2 * Math.PI;
      return `<svg viewBox="0 0 120 120" role="img" aria-label="A clock"><circle cx="60" cy="60" r="54" fill="#1b1536" stroke="${INK}" stroke-width="4"/>${ticks}<line x1="60" y1="60" x2="${60 + 26 * Math.sin(ha)}" y2="${60 - 26 * Math.cos(ha)}" stroke="${FILL}" stroke-width="6" stroke-linecap="round"/><line x1="60" y1="60" x2="${60 + 40 * Math.sin(ma)}" y2="${60 - 40 * Math.cos(ma)}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="60" r="4" fill="${INK}"/></svg>`;
    }
    case 'fracBar': {
      const w = 220 / v.parts;
      const cells = Array.from({ length: v.parts }, (_, i) => `<rect x="${10 + i * w}" y="10" width="${w}" height="40" fill="${i < v.shaded ? FILL : '#2f2560'}" stroke="${INK}" stroke-width="2"/>`).join('');
      return `<svg viewBox="0 0 240 ${slot ? 92 : 60}" role="img" aria-label="A bar cut into ${v.parts} equal parts, ${v.shaded} shaded">${cells}${slot ? gap(120, 82, 28) : ''}</svg>`;
    }
    case 'numberLine': {
      const n = Math.round((v.max - v.min) / v.step);
      const x = (val: number): number => 20 + ((val - v.min) / (v.max - v.min)) * 260;
      let marks = '';
      for (let i = 0; i <= n; i++) {
        const val = v.min + i * v.step;
        const end = i === 0 || i === n;
        marks += `<line x1="${x(val)}" y1="${end ? 26 : 30}" x2="${x(val)}" y2="${end ? 54 : 50}" stroke="${INK}" stroke-width="2"/>`;
        if (end || (v.labels && (n <= 10 || i % 5 === 0))) marks += txt(x(val), 72, show(Math.round(val * 1000) / 1000), 13);
      }
      const dot = v.mark === undefined ? '' : `<circle cx="${x(v.mark)}" cy="40" r="8" fill="${FILL}" stroke="#2a1200" stroke-width="2"/>`;
      return `<svg viewBox="0 0 300 80" role="img" aria-label="A number line from ${v.min} to ${v.max} with a dot"><line x1="14" y1="40" x2="286" y2="40" stroke="${INK}" stroke-width="3"/>${marks}${dot}${slot && v.mark !== undefined ? gap(Math.min(272, Math.max(28, x(v.mark))), 20) : ''}</svg>`;
    }
    case 'rect': {
      const s = Math.min(200 / v.w, 120 / v.h, 30);
      const W = v.w * s;
      const H = v.h * s;
      let grid = '';
      if (v.grid) for (let i = 1; i < v.w; i++) grid += `<line x1="${30 + i * s}" y1="20" x2="${30 + i * s}" y2="${20 + H}" stroke="${SOFT}"/>`;
      if (v.grid) for (let j = 1; j < v.h; j++) grid += `<line x1="30" y1="${20 + j * s}" x2="${30 + W}" y2="${20 + j * s}" stroke="${SOFT}"/>`;
      const u = v.unit ? ` ${v.unit}` : '';
      return `<svg viewBox="0 0 ${W + 70} ${H + 50}" role="img" aria-label="A rectangle ${v.w} by ${v.h}"><rect x="30" y="20" width="${W}" height="${H}" fill="#2f6f73" stroke="${INK}" stroke-width="3"/>${grid}${txt(30 + W / 2, H + 42, `${v.w}${u}`)}${txt(W + 36, 25 + H / 2, `${v.h}${u}`, 14, 'start')}${slot ? gap(30 + W / 2, 28 + H / 2, 24) : ''}</svg>`;
    }
    case 'angle': {
      const a = (v.deg * Math.PI) / 180;
      const x2 = 30 + 90 * Math.cos(a);
      const y2 = 100 - 90 * Math.sin(a);
      const arcX = 30 + 26 * Math.cos(a);
      const arcY = 100 - 26 * Math.sin(a);
      const mark = v.deg === 90 ? `<path d="M48 100 V82 H30" fill="none" stroke="${FILL}" stroke-width="2"/>` : `<path d="M56 100 A26 26 0 ${v.deg > 180 ? 1 : 0} 0 ${arcX} ${arcY}" fill="none" stroke="${FILL}" stroke-width="3"/>`;
      return `<svg viewBox="-70 0 210 120" role="img" aria-label="An angle"><line x1="30" y1="100" x2="125" y2="100" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><line x1="30" y1="100" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${mark}${slot ? gap(30 + 58 * Math.cos(a / 2), 106 - 58 * Math.sin(a / 2), 16, 'middle', '') : ''}</svg>`;
    }
    case 'triangle':
      return `<svg viewBox="0 0 220 130" role="img" aria-label="A triangle"><path d="M20 110 L200 110 L80 20 Z" fill="#2f6f73" stroke="${INK}" stroke-width="3"/><line x1="80" y1="20" x2="80" y2="110" stroke="${FILL}" stroke-dasharray="5 4" stroke-width="2"/>${txt(110, 128, v.a)}${txt(86, 70, v.b, 13, 'start', FILL)}${slot ? gap(112, 100, 20) : ''}</svg>`;
    case 'rightTri':
      return `<svg viewBox="0 0 220 140" role="img" aria-label="A right triangle"><path d="M30 110 L190 110 L30 20 Z" fill="#2f6f73" stroke="${INK}" stroke-width="3"/><path d="M30 96 H44 V110" fill="none" stroke="${INK}" stroke-width="2"/>${txt(16, 70, v.a, 15, 'end')}${slot && v.b === '?' ? gap(110, 132) : txt(110, 130, v.b, 15)}${slot && v.c === '?' ? gap(120, 58, 18, 'start') : txt(120, 58, v.c, 15, 'start', FILL)}</svg>`;
    case 'grid': {
      const n = v.size;
      const lo = v.centered ? -n : 0;
      const span = v.centered ? 2 * n : n;
      const cell = 200 / span;
      const X = (x: number): number => 30 + (x - lo) * cell;
      const Y = (y: number): number => 210 - (y - lo) * cell;
      let lines = '';
      for (let i = 0; i <= span; i++) {
        lines += `<line x1="${X(lo + i)}" y1="${Y(lo)}" x2="${X(lo + i)}" y2="${Y(lo + span)}" stroke="#4f7f86"/><line x1="${X(lo)}" y1="${Y(lo + i)}" x2="${X(lo + span)}" y2="${Y(lo + i)}" stroke="#4f7f86"/>`;
        if ((lo + i) % (span > 10 ? 2 : 1) === 0) lines += txt(X(lo + i), (v.centered ? Y(0) : Y(lo)) + 18, String(lo + i), 13) + (lo + i !== 0 || !v.centered ? txt((v.centered ? X(0) : X(lo)) - 6, Y(lo + i) + 5, String(lo + i), 13, 'end') : '');
      }
      const ax = v.centered ? 0 : lo;
      lines += `<line x1="${X(lo)}" y1="${Y(ax)}" x2="${X(lo + span)}" y2="${Y(ax)}" stroke="${INK}" stroke-width="2"/><line x1="${X(ax)}" y1="${Y(lo)}" x2="${X(ax)}" y2="${Y(lo + span)}" stroke="${INK}" stroke-width="2"/>`;
      const pts = v.points.map((p) => (p.label === '•' ? `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="6" fill="${FILL}"/>` : p.label === 'dragon' ? dragonMark(X(p.x), Y(p.y)) : p.label === 'gem' ? gemMark(X(p.x), Y(p.y)) : txt(X(p.x), Y(p.y) + 7, p.label ?? '●', 20))).join('');
      const at = v.points[0];
      const spot = slot && at ? gap(Math.min(212, Math.max(54, X(at.x))), Y(at.y) < 50 ? Y(at.y) + 30 : Y(at.y) - 20, 18) : '';
      return `<svg viewBox="0 0 250 235" role="img" aria-label="A coordinate grid">${lines}${pts}${spot}</svg>`;
    }
    case 'bars': {
      const max = Math.max(...v.values, v.step * 4);
      const top = Math.ceil(max / v.step) * v.step;
      const H = 140;
      let s = '';
      for (let t = 0; t <= top; t += v.step) {
        const y = 160 - (t / top) * H;
        s += `<line x1="40" y1="${y}" x2="250" y2="${y}" stroke="#3a2e74"/>`;
        if (top / v.step <= 12 || (t / v.step) % 2 === 0) s += txt(34, y + 4, String(t), top / v.step <= 8 ? 13 : 11, 'end');
      }
      const colors = ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b', '#da77f2'];
      v.values.forEach((val, i) => {
        const h = (val / top) * H;
        const x = 55 + i * (190 / v.values.length);
        s += `<rect x="${x}" y="${160 - h}" width="${190 / v.values.length - 14}" height="${h}" rx="4" fill="${colors[i % colors.length]}"/>${txt(x + (190 / v.values.length - 14) / 2, 179, v.labels[i], 13)}`;
      });
      return `<svg viewBox="0 0 260 185" role="img" aria-label="A bar graph">${s}<line x1="40" y1="160" x2="250" y2="160" stroke="${INK}" stroke-width="2"/></svg>`;
    }
    case 'dots': {
      const s = Math.min(36, 220 / v.cols, 140 / v.rows);
      let eggs = '';
      for (let r = 0; r < v.rows; r++) for (let c = 0; c < v.cols; c++) eggs += `<ellipse cx="${20 + c * s + s / 2}" cy="${10 + r * s + s / 2}" rx="${s * 0.32}" ry="${s * 0.4}" fill="#ffa94d" stroke="#2a1200" stroke-width="1.5"/>`;
      return `<svg viewBox="0 0 ${40 + v.cols * s} ${20 + v.rows * s}" role="img" aria-label="${v.rows} rows of ${v.cols} eggs">${eggs}</svg>`;
    }
    case 'blocks': {
      let s = '';
      let x = 10;
      for (let i = 0; i < v.hundreds; i++, x += 46) s += `<rect x="${x}" y="10" width="40" height="40" fill="#4dabf7" stroke="${INK}"/><path d="${Array.from({ length: 9 }, (_, k) => `M${x + 4 * (k + 1)} 10 V50 M${x} ${10 + 4 * (k + 1)} H${x + 40}`).join(' ')}" stroke="#1c7ed6" stroke-width="0.6"/>`;
      x += 6;
      for (let i = 0; i < v.tens; i++, x += 8) s += `<rect x="${x}" y="10" width="5" height="40" fill="#51cf66" stroke="${INK}" stroke-width="0.8"/>`;
      x += 8;
      for (let i = 0; i < v.ones; i++) s += `<rect x="${x + (i % 3) * 8}" y="${10 + Math.floor(i / 3) * 8}" width="6" height="6" fill="#ffd43b" stroke="${INK}" stroke-width="0.8"/>`;
      return `<svg viewBox="0 0 ${x + 30} 60" role="img" aria-label="${v.hundreds} hundreds, ${v.tens} tens and ${v.ones} ones blocks">${s}</svg>`;
    }
    case 'prism': {
      const k = 120 / Math.max(v.l, v.w, v.h);
      const L = v.l * k;
      const H = v.h * k * 0.8;
      const D = v.w * k * 0.45;
      const x0 = 20;
      const y0 = 30 + D;
      return `<svg viewBox="0 0 ${L + D + 80} ${H + D + 60}" role="img" aria-label="A box ${v.l} by ${v.w} by ${v.h}"><path d="M${x0} ${y0} h${L} v${H} h${-L} Z" fill="#2f6f73" stroke="${INK}" stroke-width="2"/><path d="M${x0} ${y0} l${D} ${-D} h${L} l${-D} ${D} Z" fill="#3c8f8a" stroke="${INK}" stroke-width="2"/><path d="M${x0 + L} ${y0} l${D} ${-D} v${H} l${-D} ${D} Z" fill="#24585b" stroke="${INK}" stroke-width="2"/>${txt(x0 + L / 2, y0 + H + 20, String(v.l))}${txt(x0 + L + D + 8, y0 - D + H / 2, String(v.h), 14, 'start')}${txt(x0 + L + D / 2 + 10, y0 - D / 2 + 2, String(v.w), 14, 'start')}${slot ? gap(x0 + L / 2, y0 + H / 2 + 8, 24) : ''}</svg>`;
    }
    case 'circle':
      return `<svg viewBox="0 0 160 140" role="img" aria-label="A circle"><circle cx="80" cy="70" r="60" fill="#2f6f73" stroke="${INK}" stroke-width="3"/>${v.show === 'r' ? `<line x1="80" y1="70" x2="140" y2="70" stroke="${FILL}" stroke-width="3"/>${txt(110, 62, `r = ${v.r}`, 13)}` : `<line x1="20" y1="70" x2="140" y2="70" stroke="${FILL}" stroke-width="3"/>${txt(80, 62, `d = ${2 * v.r}`, 13)}`}<circle cx="80" cy="70" r="3" fill="${INK}"/>${slot ? gap(80, 108, 22) : ''}</svg>`;
    case 'meteors': {
      const cell = 48;
      let out = '';
      for (let i = 0; i < v.count; i++) {
        const cx = 10 + i * cell + cell / 2;
        out += meteorPip(cx, 27);
        for (let k = 0; k < v.shots; k++) out += flame(cx - 12 + (k % 3) * 12, 54 + Math.floor(k / 3) * 14, 4.2);
      }
      const h = 54 + Math.ceil(v.shots / 3) * 14;
      return `<svg viewBox="0 0 ${20 + v.count * cell} ${h}" role="img" aria-label="${v.count} meteors, each with ${v.shots} shots under it">${out}</svg>`;
    }
    case 'nests': {
      const cell = 62;
      const W = Math.max(20 + v.nests * cell, 200);
      let out = '';
      let top = 0;
      if (!v.each) {
        // The embers waiting to be shared, in rows above the empty nests.
        const per = Math.max(6, Math.floor((W - 20) / 14));
        for (let i = 0; i < v.total; i++) out += flame(16 + (i % per) * 14, 14 + Math.floor(i / per) * 16, 4.5);
        top = Math.ceil(v.total / per) * 16 + 6;
      }
      for (let n = 0; n < v.nests; n++) {
        const cx = (W - v.nests * cell) / 2 + n * cell + cell / 2;
        const cy = top + 40;
        if (v.each) for (let k = 0; k < v.each; k++) out += flame(cx - 14 + (k % 3) * 14, cy - 22 + Math.floor(k / 3) * 11 - (v.each > 6 ? 8 : 0), 4.2);
        out += `<path d="M${cx - 26} ${cy - 4} Q${cx} ${cy + 26} ${cx + 26} ${cy - 4} Z" fill="#a9733a" stroke="#4a2c0c" stroke-width="2"/><path d="M${cx - 22} ${cy + 2} q8 4 14 0 M${cx - 4} ${cy + 6} q8 4 16 -2" stroke="#6e4317" stroke-width="1.5" fill="none"/>`;
        if (v.each) out += txt(cx, cy + 34, String(v.each), 13);
      }
      const label = v.each ? `${v.nests} nests with ${v.each} embers in each` : `${v.total} embers and ${v.nests} empty nests`;
      return `<svg viewBox="0 0 ${W} ${top + 76}" role="img" aria-label="${label}">${out}</svg>`;
    }
    case 'hoard': {
      // Each pile has its number right under it; the svg is only as tall as the taller pile.
      const left = pile(v.a, 8, false);
      const label = (x: number, w: number, y: number, n: number, faded = false): string => txt(x + w / 2, y + 18, String(n), 15, 'middle', faded ? SOFT : INK);
      if (v.b === undefined) return `<svg viewBox="0 0 ${left.w + 16} ${left.h + 26}" role="img" aria-label="${v.a} gems: chests are 100, pouches are 10">${left.s}${label(8, left.w, left.h, v.a)}</svg>`;
      const opX = 8 + left.w + 16;
      const right = pile(v.b, opX + 18, v.op === '−');
      const H = Math.max(left.h, right.h);
      const W = opX + 18 + right.w + 10;
      return `<svg viewBox="0 0 ${W + (slot ? 74 : 0)} ${H + 26}" role="img" aria-label="${v.a} gems ${v.op === '−' ? 'take away' : 'and'} ${v.b} gems: chests are 100, pouches are 10">${left.s}${label(8, left.w, H, v.a)}${txt(opX, H / 2 + 12, v.op ?? '+', 24)}${right.s}${label(opX + 18, right.w, H, v.b, v.op === '−')}${slot ? txt(W + 6, H / 2 + 12, '=', 24) + gap(W + 20, H / 2 + 12, 24, 'start') : ''}</svg>`;
    }
    case 'logs': {
      // A regular nest shape; each log is labeled with its length on the outside.
      const R = 70;
      const pts = Array.from({ length: v.sides }, (_, i) => {
        const a = -Math.PI / 2 + Math.PI / v.sides + (i * 2 * Math.PI) / v.sides;
        return { x: 110 + R * Math.cos(a), y: 92 + R * Math.sin(a) };
      });
      let out = `<polygon points="${pts.map((q) => `${q.x},${q.y}`).join(' ')}" fill="#3b2a1a" opacity="0.6"/>`;
      pts.forEach((q, i) => {
        const n = pts[(i + 1) % pts.length];
        out += log(q.x, q.y, n.x, n.y);
        const mx = (q.x + n.x) / 2;
        const my = (q.y + n.y) / 2;
        const k = 1 + 22 / Math.hypot(mx - 110, my - 92);
        out += txt(110 + (mx - 110) * k, 92 + (my - 92) * k + 5, `${v.len} ${v.unit}`, 13);
      });
      return `<svg viewBox="0 0 220 190" role="img" aria-label="A nest made of ${v.sides} logs, each ${v.len} ${v.unit} long">${out}</svg>`;
    }
    case 'logRect': {
      const k = Math.min(170 / v.w, 100 / v.h);
      const W = v.w * k;
      const H = v.h * k;
      const x0 = 60;
      const y0 = 20;
      let out = `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="#3b2a1a" opacity="0.6"/>`;
      if (v.grid) {
        for (let i = 1; i < v.w; i++) out += `<line x1="${x0 + i * k}" y1="${y0}" x2="${x0 + i * k}" y2="${y0 + H}" stroke="${SOFT}" stroke-width="1"/>`;
        for (let j = 1; j < v.h; j++) out += `<line x1="${x0}" y1="${y0 + j * k}" x2="${x0 + W}" y2="${y0 + j * k}" stroke="${SOFT}" stroke-width="1"/>`;
      }
      out += log(x0, y0, x0 + W, y0) + log(x0 + W, y0, x0 + W, y0 + H) + log(x0, y0 + H, x0 + W, y0 + H) + log(x0, y0, x0, y0 + H);
      out += (slot === 'side' ? gap(x0 + W / 2, y0 + H + 28) : v.hideW ? '' : txt(x0 + W / 2, y0 + H + 26, `${v.w} ${v.unit}`)) + (slot === 'spot' ? gap(x0 + W / 2, y0 + H / 2 + 8, 24) : '') + txt(x0 - 12, y0 + H / 2 + 5, `${v.h} ${v.unit}`, 14, 'end');
      return `<svg viewBox="0 0 ${x0 + W + 30} ${y0 + H + 36}" role="img" aria-label="A nest of logs, ${v.hideW ? 'unknown' : v.w} by ${v.h} ${v.unit}">${out}</svg>`;
    }
    case 'areaModel': {
      // Split each side into tens and ones so 34 × 27 becomes four easy rectangles.
      const split = (n: number): number[] => [Math.floor(n / 10) * 10, n % 10].filter(Boolean);
      const ws = split(v.w);
      const hs = split(v.h);
      const k = Math.min(200 / v.w, 130 / v.h);
      const px = (n: number): number => Math.max(n * k, 26);
      const x0 = 30;
      const y0 = 24;
      let out = '';
      let y = y0;
      const colors = ['#2f6f73', '#3c8f8a', '#24585b', '#4a9a8f'];
      hs.forEach((hh, j) => {
        let x = x0;
        ws.forEach((ww, i) => {
          out += `<rect x="${x}" y="${y}" width="${px(ww)}" height="${px(hh)}" fill="${colors[(i + j) % 4]}" stroke="${INK}" stroke-width="2"/>`;
          if (v.products) out += txt(x + px(ww) / 2, y + px(hh) / 2 + 5, show(ww * hh), 13, 'middle', FILL);
          if (j === 0) out += txt(x + px(ww) / 2, y0 - 8, String(ww), 13);
          x += px(ww);
        });
        out += txt(x0 - 6, y + px(hh) / 2 + 5, String(hh), 13, 'end');
        y += px(hh);
      });
      const W = x0 + ws.reduce((s2, n) => s2 + px(n), 0) + 10;
      return `<svg viewBox="0 0 ${W} ${y + 8}" role="img" aria-label="An area model of ${v.w} by ${v.h}, split into tens and ones">${out}</svg>`;
    }
    case 'parallel': {
      const { up, low, a, given, asked } = parallelMarks(v.deg, v.ask);
      const run = 34 / Math.tan(a);
      const arc = (m: AngleMark, color: string): string => {
        const at = (t: number): string => `${(m.at.x + 22 * Math.cos(t)).toFixed(1)} ${(m.at.y - 22 * Math.sin(t)).toFixed(1)}`;
        return `<path d="M${at(m.from)} A22 22 0 0 0 ${at(m.to)}" fill="none" stroke="${color}" stroke-width="3"/>`;
      };
      // A label sits on the middle line of its angle, farther out when the angle is narrow.
      const spot = (m: AngleMark): { x: number; y: number } => {
        const mid = (m.from + m.to) / 2;
        const d = Math.max(39, 14 / Math.sin((m.to - m.from) / 2));
        return { x: m.at.x + d * Math.cos(mid) * 1.1, y: m.at.y - d * Math.sin(mid) + 5 };
      };
      const g = spot(given);
      const q = spot(asked);
      const flat = (y: number): string => `<line x1="10" y1="${y}" x2="250" y2="${y}" stroke="${INK}" stroke-width="3"/>`;
      return `<svg viewBox="0 0 260 172" role="img" aria-label="Two parallel lines crossed by a third line">${flat(up.y)}${flat(low.y)}<line x1="${(up.x + run).toFixed(1)}" y1="${up.y - 34}" x2="${(low.x - run).toFixed(1)}" y2="${low.y + 34}" stroke="${INK}" stroke-width="3"/>${arc(given, INK)}${arc(asked, FILL)}${txt(g.x, g.y, `${v.deg}°`, 13)}${gap(q.x, q.y, 16)}</svg>`;
    }
  }
}
