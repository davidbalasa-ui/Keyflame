// Class review: the teacher puts one question at a time on the projector, the class works it out
// together, then the teacher shows the answer and the steps. Teacher-led only: no kid devices, no
// names, no scores, nothing per kid on screen (so it is safe to project). Questions are built on
// this device; a teacher's own question stays on this device too.

import { answerText } from '../game/mathSkills/num';
import { GRADES, skillById, skillsIn } from '../game/mathSkills/catalog';
import type { GradeId, MathSkill, Problem } from '../game/mathSkills/types';
import { buildProblem, newSeed } from '../game/mathSeed';
import { speakMath, speakSteps } from '../game/mathSpeech';
import { button, h } from './dom';
import { problemCard } from './mathAnswer';
import { canSpeak, hush, speak } from './speech';

const OWN_KEY = 'keyflame-review-own';
const LEVELS: Array<{ lv: 0 | 1 | 2; label: string }> = [
  { lv: 0, label: 'Start' },
  { lv: 1, label: 'Middle' },
  { lv: 2, label: 'Challenge' },
];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface Own {
  q: string;
  a: string;
}

function readOwn(): Own[] {
  try {
    const v = JSON.parse(localStorage.getItem(OWN_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x?.q === 'string' && typeof x?.a === 'string').slice(0, 20) : [];
  } catch {
    return [];
  }
}
function writeOwn(list: Own[]): void {
  try {
    localStorage.setItem(OWN_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Private mode: the question still shows, it just isn't kept.
  }
}

/** Opens Class review full screen. With a skill (from a sticky spot), it starts on that skill and level. */
export function openClassReview(start?: { skill: string; level?: 0 | 1 | 2 }): void {
  let skill: MathSkill | null = start ? skillById(start.skill) : null;
  let level: 0 | 1 | 2 = start?.level ?? 0;
  let grade: GradeId = skill?.grade ?? '3';
  let problem: Problem | null = null;
  let own: Own | null = null;
  let shown = false;
  let count = 0;
  const opener = document.activeElement as HTMLElement | null;

  const body = h('div', { class: 'cr-body' });
  const head = h('div', { class: 'cr-head' });
  const close = (): void => {
    hush();
    document.removeEventListener('keydown', onKey);
    overlay.remove();
    document.body.classList.remove('cr-open');
    opener?.focus?.({ preventScroll: true });
  };
  const overlay = h('div', { class: 'cr-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Class review' }, head, body);

  const seg = <T,>(items: Array<{ v: T; label: string }>, on: T, pick: (v: T) => void, label: string): HTMLElement =>
    h('div', { class: 'seg small', role: 'group', 'aria-label': label }, ...items.map((x) => button(x.label, () => pick(x.v), `seg-btn${x.v === on ? ' on' : ''}`, { 'aria-pressed': String(x.v === on) })));

  const drawHead = (): void => {
    head.replaceChildren(
      h('strong', { class: 'cr-title' }, '📽 Class review', skill && !own ? h('small', {}, ` · ${skill.title}`) : ''),
      skill && !own ? seg(LEVELS.map((l) => ({ v: l.lv, label: l.label })), level, (v) => ((level = v), nextQ()), 'Level') : '',
      skill || own ? button('Change', () => ((skill = null), (own = null), (problem = null), draw()), 'btn ghost small') : '',
      button('✕ Close', close, 'btn ghost small cr-close'),
    );
  };

  const picker = (): HTMLElement => {
    const ownList = readOwn();
    const q = h('textarea', { class: 'cr-own-q', rows: 2, maxlength: 200, placeholder: 'Type a question for the board', 'aria-label': 'Your question', autocomplete: 'off' }) as HTMLTextAreaElement;
    const a = h('input', { type: 'text', class: 'label-input cr-own-a', maxlength: 40, placeholder: 'Its answer (optional)', 'aria-label': 'Its answer', autocomplete: 'off' }) as HTMLInputElement;
    return h(
      'div',
      { class: 'cr-picker' },
      h('h3', {}, 'Pick a skill'),
      seg(GRADES.map((g) => ({ v: g.id, label: g.short })), grade, (v) => ((grade = v), draw()), 'Grade'),
      h(
        'div',
        { class: 'tms-picker cr-skills' },
        ...skillsIn(grade).map((s) => button(h('span', {}, h('strong', {}, s.title), h('small', {}, s.sample)), () => ((skill = s), (own = null), nextQ()), 'tms-skill')),
      ),
      h('h3', {}, 'Or your own question'),
      h('p', { class: 'fine' }, 'Stays on this device. Only you and the board see it.'),
      q,
      a,
      button('Show it', () => {
        const text = q.value.trim();
        if (!text) return q.focus();
        own = { q: text.slice(0, 200), a: a.value.trim().slice(0, 40) };
        writeOwn([own, ...ownList.filter((x) => x.q !== own!.q)]);
        skill = null;
        shown = false;
        count++;
        draw();
      }, 'btn small cr-own-go'),
      ownList.length
        ? h('div', { class: 'cr-own-list' }, ...ownList.slice(0, 6).map((o) => button(o.q.length > 40 ? `${o.q.slice(0, 40)}…` : o.q, () => ((own = o), (skill = null), (shown = false), count++, draw()), 'btn ghost small')))
        : '',
    );
  };

  const questionView = (): HTMLElement => {
    const say = (): void => {
      if (own) return speak(own.q);
      if (!problem) return;
      const t = shown ? `${speakMath(problem) ?? ''} ${speakSteps(problem, true) ?? ''}` : speakMath(problem);
      if (t) speak(t);
    };
    const hear = canSpeak() && (own || (problem && speakMath(problem))) ? button('🔊', say, 'btn ghost cr-hear', { 'aria-label': 'Read it out loud' }) : '';
    const card = own
      ? h('div', { class: 'mp-card cr-own-card' }, h('p', { class: 'mp-text' }, own.q))
      : problem
        ? problemCard(problem, 'cr-card')
        : h('div');
    const choices = problem && !own && problem.answer.kind === 'choice' ? h('ol', { class: 'cr-choices' }, ...problem.answer.options.map((o, i) => h('li', { class: shown && problem!.answer.kind === 'choice' && problem!.answer.correct === i ? 'right' : '' }, h('b', {}, `${LETTERS[i]} `), o))) : '';
    const answer = own ? own.a : problem ? answerText(problem.answer) : '';
    return h(
      'div',
      { class: 'cr-question' },
      h('p', { class: 'cr-count' }, `Question ${count}`),
      card,
      choices,
      shown
        ? h(
            'div',
            { class: 'cr-answer', 'aria-live': 'polite' },
            answer ? h('p', { class: 'cr-ans' }, 'Answer: ', h('b', {}, answer)) : '',
            problem && !own ? h('ol', { class: 'cr-steps' }, ...problem.steps.map((s) => h('li', {}, s))) : '',
          )
        : '',
      h(
        'div',
        { class: 'cr-btns' },
        hear,
        !shown && (answer || problem) ? button('Show answer', () => ((shown = true), draw(), (overlay.querySelector('.cr-next') as HTMLElement | null)?.focus()), 'btn cr-show') : '',
        own ? '' : button('Next question ›', nextQ, `btn ${shown ? '' : 'ghost '}cr-next`),
      ),
    );
  };

  const draw = (): void => {
    drawHead();
    body.replaceChildren(skill || own ? questionView() : picker());
  };

  function nextQ(): void {
    if (!skill) return draw();
    hush();
    problem = buildProblem(skill.id, level, newSeed(), false, null)?.problem ?? null;
    shown = false;
    count++;
    draw();
    (overlay.querySelector('.cr-show') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    // Keep Tab inside the board: the dashboard behind it is covered.
    const stops = [...overlay.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
    if (!stops.length) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || !overlay.contains(at))) (e.preventDefault(), last.focus());
    else if (!e.shiftKey && (at === last || !overlay.contains(at))) (e.preventDefault(), first.focus());
  };
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  document.body.classList.add('cr-open');
  if (skill) nextQ();
  else draw();
  (overlay.querySelector('.cr-close') as HTMLElement | null)?.focus({ preventScroll: true });
}
