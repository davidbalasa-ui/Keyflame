// Draws a math problem's picture (clock, fraction bar, number line, shapes, graphs) as SVG markup.
// Every value comes from our own generators, never from typed text.

import type { Visual } from '../game/mathSkills/types';
import { show } from '../game/mathSkills/num';

const INK = '#f1ecff';
const SOFT = '#9d8fd6';
const FILL = '#ffd43b';
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const txt = (x: number, y: number, s: string, size = 14, anchor = 'middle', fill = INK): string => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}" font-family="inherit" font-weight="600">${esc(s)}</text>`;

export function visualSvg(v: Visual): string {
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
      return `<svg viewBox="0 0 240 60" role="img" aria-label="A bar cut into ${v.parts} equal parts, ${v.shaded} shaded">${cells}</svg>`;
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
      return `<svg viewBox="0 0 300 80" role="img" aria-label="A number line from ${v.min} to ${v.max} with a dot"><line x1="14" y1="40" x2="286" y2="40" stroke="${INK}" stroke-width="3"/>${marks}${dot}</svg>`;
    }
    case 'rect': {
      const s = Math.min(200 / v.w, 120 / v.h, 30);
      const W = v.w * s;
      const H = v.h * s;
      let grid = '';
      if (v.grid) for (let i = 1; i < v.w; i++) grid += `<line x1="${30 + i * s}" y1="20" x2="${30 + i * s}" y2="${20 + H}" stroke="${SOFT}"/>`;
      if (v.grid) for (let j = 1; j < v.h; j++) grid += `<line x1="30" y1="${20 + j * s}" x2="${30 + W}" y2="${20 + j * s}" stroke="${SOFT}"/>`;
      const u = v.unit ? ` ${v.unit}` : '';
      return `<svg viewBox="0 0 ${W + 70} ${H + 50}" role="img" aria-label="A rectangle ${v.w} by ${v.h}"><rect x="30" y="20" width="${W}" height="${H}" fill="#2f6f73" stroke="${INK}" stroke-width="3"/>${grid}${txt(30 + W / 2, H + 42, `${v.w}${u}`)}${txt(W + 36, 25 + H / 2, `${v.h}${u}`, 14, 'start')}</svg>`;
    }
    case 'angle': {
      const a = (v.deg * Math.PI) / 180;
      const x2 = 30 + 90 * Math.cos(a);
      const y2 = 100 - 90 * Math.sin(a);
      const arcX = 30 + 26 * Math.cos(a);
      const arcY = 100 - 26 * Math.sin(a);
      const mark = v.deg === 90 ? `<path d="M48 100 V82 H30" fill="none" stroke="${FILL}" stroke-width="2"/>` : `<path d="M56 100 A26 26 0 ${v.deg > 180 ? 1 : 0} 0 ${arcX} ${arcY}" fill="none" stroke="${FILL}" stroke-width="3"/>`;
      return `<svg viewBox="-70 0 210 120" role="img" aria-label="An angle"><line x1="30" y1="100" x2="125" y2="100" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><line x1="30" y1="100" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${mark}</svg>`;
    }
    case 'triangle':
      return `<svg viewBox="0 0 220 130" role="img" aria-label="A triangle"><path d="M20 110 L200 110 L80 20 Z" fill="#2f6f73" stroke="${INK}" stroke-width="3"/><line x1="80" y1="20" x2="80" y2="110" stroke="${FILL}" stroke-dasharray="5 4" stroke-width="2"/>${txt(110, 128, v.a)}${txt(86, 70, v.b, 13, 'start', FILL)}</svg>`;
    case 'rightTri':
      return `<svg viewBox="0 0 220 140" role="img" aria-label="A right triangle"><path d="M30 110 L190 110 L30 20 Z" fill="#2f6f73" stroke="${INK}" stroke-width="3"/><path d="M30 96 H44 V110" fill="none" stroke="${INK}" stroke-width="2"/>${txt(16, 70, v.a, 15, 'end')}${txt(110, 130, v.b, 15)}${txt(120, 58, v.c, 15, 'start', FILL)}</svg>`;
    case 'grid': {
      const n = v.size;
      const lo = v.centered ? -n : 0;
      const span = v.centered ? 2 * n : n;
      const cell = 200 / span;
      const X = (x: number): number => 30 + (x - lo) * cell;
      const Y = (y: number): number => 210 - (y - lo) * cell;
      let lines = '';
      for (let i = 0; i <= span; i++) {
        lines += `<line x1="${X(lo + i)}" y1="${Y(lo)}" x2="${X(lo + i)}" y2="${Y(lo + span)}" stroke="#3a2e74"/><line x1="${X(lo)}" y1="${Y(lo + i)}" x2="${X(lo + span)}" y2="${Y(lo + i)}" stroke="#3a2e74"/>`;
        if ((lo + i) % (span > 10 ? 2 : 1) === 0) lines += txt(X(lo + i), (v.centered ? Y(0) : Y(lo)) + 16, String(lo + i), 10) + (lo + i !== 0 || !v.centered ? txt((v.centered ? X(0) : X(lo)) - 6, Y(lo + i) + 4, String(lo + i), 10, 'end') : '');
      }
      const ax = v.centered ? 0 : lo;
      lines += `<line x1="${X(lo)}" y1="${Y(ax)}" x2="${X(lo + span)}" y2="${Y(ax)}" stroke="${INK}" stroke-width="2"/><line x1="${X(ax)}" y1="${Y(lo)}" x2="${X(ax)}" y2="${Y(lo + span)}" stroke="${INK}" stroke-width="2"/>`;
      const pts = v.points.map((p) => (p.label === '•' ? `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="6" fill="${FILL}"/>` : txt(X(p.x), Y(p.y) + 7, p.label ?? '●', 20))).join('');
      return `<svg viewBox="0 0 250 235" role="img" aria-label="A coordinate grid">${lines}${pts}</svg>`;
    }
    case 'bars': {
      const max = Math.max(...v.values, v.step * 4);
      const top = Math.ceil(max / v.step) * v.step;
      const H = 140;
      let s = '';
      for (let t = 0; t <= top; t += v.step) {
        const y = 160 - (t / top) * H;
        s += `<line x1="40" y1="${y}" x2="250" y2="${y}" stroke="#3a2e74"/>`;
        if (top / v.step <= 12 || (t / v.step) % 2 === 0) s += txt(34, y + 4, String(t), 11, 'end');
      }
      const colors = ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b', '#da77f2'];
      v.values.forEach((val, i) => {
        const h = (val / top) * H;
        const x = 55 + i * (190 / v.values.length);
        s += `<rect x="${x}" y="${160 - h}" width="${190 / v.values.length - 14}" height="${h}" rx="4" fill="${colors[i % colors.length]}"/>${txt(x + (190 / v.values.length - 14) / 2, 178, v.labels[i], 12)}`;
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
      return `<svg viewBox="0 0 ${L + D + 80} ${H + D + 60}" role="img" aria-label="A box ${v.l} by ${v.w} by ${v.h}"><path d="M${x0} ${y0} h${L} v${H} h${-L} Z" fill="#2f6f73" stroke="${INK}" stroke-width="2"/><path d="M${x0} ${y0} l${D} ${-D} h${L} l${-D} ${D} Z" fill="#3c8f8a" stroke="${INK}" stroke-width="2"/><path d="M${x0 + L} ${y0} l${D} ${-D} v${H} l${-D} ${D} Z" fill="#24585b" stroke="${INK}" stroke-width="2"/>${txt(x0 + L / 2, y0 + H + 20, String(v.l))}${txt(x0 + L + D + 8, y0 - D + H / 2, String(v.h), 14, 'start')}${txt(x0 + L + D / 2 + 10, y0 - D / 2 + 2, String(v.w), 14, 'start')}</svg>`;
    }
    case 'circle':
      return `<svg viewBox="0 0 160 140" role="img" aria-label="A circle"><circle cx="80" cy="70" r="60" fill="#2f6f73" stroke="${INK}" stroke-width="3"/>${v.show === 'r' ? `<line x1="80" y1="70" x2="140" y2="70" stroke="${FILL}" stroke-width="3"/>${txt(110, 62, `r = ${v.r}`, 13)}` : `<line x1="20" y1="70" x2="140" y2="70" stroke="${FILL}" stroke-width="3"/>${txt(80, 62, `d = ${2 * v.r}`, 13)}`}<circle cx="80" cy="70" r="3" fill="${INK}"/></svg>`;
    case 'parallel': {
      // Two flat lines crossed by a slanted one; the given angle is top right at the upper crossing.
      const a = (v.deg * Math.PI) / 180;
      const dx = 60 / Math.tan(a);
      const P = { x: 120, y: 50 };
      const Q = { x: 120 - dx, y: 110 };
      const markAt = v.ask === 'corresponding' ? Q : v.ask === 'vertical' ? P : Q;
      const label = v.ask === 'corresponding' ? 'top right' : v.ask === 'vertical' ? 'bottom left' : v.ask === 'alternate' ? 'top left' : 'top right';
      void label;
      const given = `<path d="M${P.x + 22} ${P.y} A22 22 0 0 0 ${P.x + 22 * Math.cos(a)} ${P.y - 22 * Math.sin(a)}" fill="none" stroke="${INK}" stroke-width="3"/>${txt(P.x + 30, P.y - 10, `${v.deg}°`, 13, 'start')}`;
      const qm =
        v.ask === 'corresponding'
          ? `<path d="M${markAt.x + 22} ${markAt.y} A22 22 0 0 0 ${markAt.x + 22 * Math.cos(a)} ${markAt.y - 22 * Math.sin(a)}" fill="none" stroke="${FILL}" stroke-width="3"/>`
          : v.ask === 'vertical'
            ? `<path d="M${P.x - 22} ${P.y} A22 22 0 0 0 ${P.x - 22 * Math.cos(a)} ${P.y + 22 * Math.sin(a)}" fill="none" stroke="${FILL}" stroke-width="3"/>`
            : v.ask === 'alternate'
              ? `<path d="M${Q.x - 22} ${Q.y} A22 22 0 0 1 ${Q.x - 22 * Math.cos(a)} ${Q.y + 22 * Math.sin(a)}" fill="none" stroke="${FILL}" stroke-width="3"/>`
              : `<path d="M${Q.x + 22 * Math.cos(a)} ${Q.y - 22 * Math.sin(a)} A22 22 0 0 0 ${Q.x - 22} ${Q.y}" fill="none" stroke="${FILL}" stroke-width="3"/>`;
      const mx = v.ask === 'vertical' ? P.x - 36 : v.ask === 'alternate' ? Q.x - 40 : v.ask === 'corresponding' ? Q.x + 26 : Q.x - 30;
      const my = v.ask === 'vertical' ? P.y + 22 : v.ask === 'alternate' ? Q.y + 22 : Q.y - 10;
      return `<svg viewBox="0 0 260 160" role="img" aria-label="Two parallel lines crossed by a third line"><line x1="10" y1="${P.y}" x2="250" y2="${P.y}" stroke="${INK}" stroke-width="3"/><line x1="10" y1="${Q.y}" x2="250" y2="${Q.y}" stroke="${INK}" stroke-width="3"/><line x1="${P.x + 40 / Math.tan(a)}" y1="${P.y - 40}" x2="${Q.x - 40 / Math.tan(a)}" y2="${Q.y + 40}" stroke="${INK}" stroke-width="3"/>${given}${qm}${txt(mx, my, '?', 16, 'middle', FILL)}</svg>`;
    }
  }
}
