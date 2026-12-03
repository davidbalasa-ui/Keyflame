// The teacher's (or grown-up's) Math and Spelling panel: pick math skills and type a spelling
// list for the wing, then see each kid's SmartScore on the assigned skills.
// Names stay on this device: the server knows badges and rider ids, and the roster here names them.

import { MAX_ASSIGNED_SKILLS, cleanSkills, cleanWords } from '../game/assignments';
import { GRADES, gradeLabel, skillById, skillsIn } from '../game/mathSkills/catalog';
import type { GradeId } from '../game/mathSkills/types';
import { MASTERED } from '../game/smartScore';
import { classAssignments, setAssignments, teacherSkillScores, type SkillScoreRow, type TeacherClass } from '../net/classApi';
import { button, h } from './dom';

export interface Kid {
  id: string;
  badge: number;
  name: string;
}

export function mathSpellingPanel(t: TeacherClass, kids: () => Kid[], family: boolean): { el: HTMLElement; refresh: () => void } {
  let math: string[] = [];
  let words: string[] = [];
  let saved = { math: '', words: '' };
  let scores: SkillScoreRow[] = [];
  let grade: GradeId = '3';
  const status = h('p', { class: 'fine', role: 'status' });
  const chosen = h('div', { class: 'tms-chosen' });
  const picker = h('div', { class: 'tms-picker' });
  const gradeRow = h('div', { class: 'seg small tms-grades', role: 'group', 'aria-label': 'Grade' });
  const results = h('div', { class: 'tms-results' });
  const wordBox = h('textarea', {
    class: 'tms-words',
    rows: 4,
    maxlength: 2000,
    placeholder: 'cloud, shout, mouth, found',
    'aria-label': 'Spelling words',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: 'false',
  }) as HTMLTextAreaElement;
  const wordNote = h('small', { class: 'fine', role: 'status' });
  const saveBtn = button('Save', () => void save(), 'btn small tms-save') as HTMLButtonElement;

  const dirty = (): boolean => math.join() !== saved.math || cleanWords(wordBox.value).words.join() !== saved.words;
  const drawSave = (): void => {
    saveBtn.disabled = !dirty();
  };

  const drawChosen = (): void => {
    chosen.replaceChildren(
      ...(math.length
        ? math.map((id) => {
            const s = skillById(id);
            return button(
              h('span', {}, `${s?.title ?? id} `, h('small', {}, s ? GRADES.find((g) => g.id === s.grade)?.short ?? '' : ''), ' ✕'),
              () => {
                math = math.filter((x) => x !== id);
                drawChosen();
                drawPicker();
              },
              'tms-chip',
              { 'aria-label': `Take off ${s?.title ?? id}` },
            );
          })
        : [h('small', { class: 'fine' }, 'No skills yet. Pick some below.')]),
    );
    drawSave();
  };
  const drawPicker = (): void => {
    gradeRow.replaceChildren(
      ...GRADES.map((g) => button(g.short, () => ((grade = g.id), drawPicker()), `seg-btn${g.id === grade ? ' on' : ''}`, { 'aria-pressed': String(g.id === grade), 'aria-label': g.label })),
    );
    picker.replaceChildren(
      ...skillsIn(grade).map((s) => {
        const on = math.includes(s.id);
        return button(
          h('span', {}, h('strong', {}, s.title), h('small', {}, s.sample)),
          () => {
            if (on) math = math.filter((x) => x !== s.id);
            else if (math.length < MAX_ASSIGNED_SKILLS) math = [...math, s.id];
            drawChosen();
            drawPicker();
          },
          `tms-skill${on ? ' on' : ''}`,
          { 'aria-pressed': String(on) },
        );
      }),
    );
  };
  const drawWords = (): void => {
    const { words: w, left } = cleanWords(wordBox.value);
    wordNote.textContent = `${w.length} word${w.length === 1 ? '' : 's'}${left.length ? `. Left out (letters only, 2 to 16, kid-safe): ${left.slice(0, 8).join(', ')}${left.length > 8 ? '…' : ''}` : ''}`;
    drawSave();
  };
  wordBox.addEventListener('input', drawWords);

  /** For each assigned skill: how many kids mastered it, and each kid's score. */
  const drawResults = (): void => {
    const list = kids();
    if (!math.length) {
      results.replaceChildren();
      return;
    }
    const byKid = new Map(list.map((k) => [k.id, k]));
    // The first skill anyone has practised starts open, so progress shows without a tap.
    const firstActive = math.find((id) => scores.some((r) => r.skill === id && byKid.has(r.rider_id)));
    results.replaceChildren(
      h('h3', {}, 'SmartScores'),
      ...math.map((id) => {
        const s = skillById(id);
        const rows = scores.filter((r) => r.skill === id && byKid.has(r.rider_id)).sort((a, b) => byKid.get(a.rider_id)!.badge - byKid.get(b.rider_id)!.badge);
        const mastered = rows.filter((r) => r.best >= MASTERED).length;
        return h(
          'details',
          { class: 'tms-skill-result', open: id === firstActive },
          h(
            'summary',
            {},
            h('strong', {}, s?.title ?? id),
            h('small', {}, ` ${s ? gradeLabel(s.grade) : ''}`),
            h('span', { class: 'tms-sum' }, `⭐ ${mastered} · ✏️ ${rows.length} of ${list.length}`),
          ),
          rows.length
            ? h(
                'ul',
                { class: 'tms-kids' },
                ...rows.map((r) => {
                  const k = byKid.get(r.rider_id)!;
                  return h(
                    'li',
                    {},
                    h('span', { class: 'badge-num' }, String(k.badge)),
                    h('span', { class: 'tms-kid' }, k.name),
                    h('span', { class: `tms-score${r.best >= MASTERED ? ' done' : ''}` }, r.best >= MASTERED ? `⭐ ${r.score}` : String(r.score)),
                    h('small', {}, `${r.answered} answered`),
                  );
                }),
              )
            : h('p', { class: 'fine' }, family ? 'No one has practised this yet.' : 'No students have practised this yet.'),
        );
      }),
    );
  };

  const save = async (): Promise<void> => {
    const w = cleanWords(wordBox.value).words;
    saveBtn.disabled = true;
    status.textContent = 'Saving…';
    try {
      const ok = await setAssignments(t, math, w);
      if (!ok) throw new Error('refused');
      saved = { math: math.join(), words: w.join() };
      words = w;
      wordBox.value = words.join(', ');
      drawWords();
      status.textContent = family ? 'Saved. Your kids see it next time they open Math or Spelling.' : 'Saved. Students see it next time they open Math or Spelling.';
      drawResults();
    } catch {
      status.textContent = 'Can’t reach Keyflame right now. Check the Wi-Fi, then Save again.';
      drawSave();
    }
  };

  const refresh = (): void => {
    Promise.all([classAssignments(t.code), teacherSkillScores(t).catch(() => [] as SkillScoreRow[])])
      .then(([a, rows]) => {
        scores = rows;
        // Don't overwrite unsaved picks.
        if (!dirty() || (!saved.math && !saved.words && !math.length && !wordBox.value)) {
          math = cleanSkills(a?.math ?? []);
          words = a?.words ?? [];
          saved = { math: math.join(), words: words.join() };
          wordBox.value = words.join(', ');
          const first = math.length ? skillById(math[0]) : null;
          if (first) grade = first.grade;
          drawChosen();
          drawPicker();
          drawWords();
        }
        drawResults();
      })
      .catch(() => {
        status.textContent = 'Can’t reach Keyflame right now. Check the Wi-Fi.';
      });
  };

  drawChosen();
  drawPicker();
  drawWords();
  const el = h(
    'section',
    { class: 'board-panel tms-panel' },
    h('div', { class: 'board-head' }, h('h2', {}, '🔢 Math and 🔤 Spelling'), saveBtn),
    status,
    h('h3', {}, 'Math skills'),
    chosen,
    gradeRow,
    picker,
    h('h3', {}, 'Spelling words'),
    wordBox,
    wordNote,
    results,
  );
  refresh();
  return { el, refresh };
}
