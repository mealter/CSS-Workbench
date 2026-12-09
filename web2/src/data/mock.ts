// Fictional data for the prototype only. No production service is called and no real student
// appears here; names are invented and numbers are generated from a fixed seed.
import { COURSES, courseSteps, topicSteps, type Course } from './curriculum';

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

// ---------------------------------------------------------------- the signed-in student's progress
const DONE_HTML = ['html-intro', 'html-document', 'html-syntax', 'html-attributes', 'html-comments', 'html-debugging'];
const DONE_CSS = ['syntax', 'selectors', 'colors', 'width', 'height'];
const PARTIAL: Record<string, number> = { 'html-headings': 5, borders: 6, 'text-shadow': 3 };
export const done = new Set<string>();
for (const c of COURSES) for (const t of c.topics) {
  const steps = topicSteps(t);
  const n = DONE_HTML.includes(t.id) || DONE_CSS.includes(t.id) ? steps.length : PARTIAL[t.id] ?? 0;
  steps.slice(0, n).forEach(s => done.add(s.key));
}
export const RESUME_KEY = 'text-shadow/glow';
export function courseProgress(c: Course) {
  const steps = courseSteps(c);
  const d = steps.filter(s => done.has(s.key));
  return { total: steps.length, done: d.length, pct: d.length / steps.length, practice: d.filter(s => s.kind === 'practice').length, practiceTotal: steps.filter(s => s.kind === 'practice').length, quizzes: d.filter(s => s.kind === 'quiz').length, quizTotal: steps.filter(s => s.kind === 'quiz').length };
}
export const PRACTICE_DONE = [...done].filter(k => !COURSES.some(c => courseSteps(c).some(s => s.key === k && s.kind === 'quiz'))).length;

export const ME = { id: 'u-07', name: 'Madina Yusupova', first: 'Madina', login: 'madina.y', group: '9-B', streak: 12, best: 19, todayActive: 74 * 60, todayCoding: 48 * 60, rank: 4 };

// Seconds per day for the last 7 days (Mon..Sun), active and coding.
export const WEEK = [
  { d: 'Du', active: 52, coding: 31 }, { d: 'Se', active: 64, coding: 40 }, { d: 'Ch', active: 18, coding: 9 },
  { d: 'Pa', active: 81, coding: 55 }, { d: 'Ju', active: 47, coding: 30 }, { d: 'Sh', active: 96, coding: 62 }, { d: 'Ya', active: 74, coding: 48 },
].map(x => ({ ...x, active: x.active * 60, coding: x.coding * 60 }));

// ---------------------------------------------------------------- class roster
const NAMES = ['Aziz Karimov', 'Nilufar Ismoilova', 'Sardor Tursunov', 'Madina Yusupova', 'Jasur Abdullayev', 'Zarina Qodirova', 'Bekzod Nazarov', 'Shahzoda Ergasheva',
  'Otabek Mirzayev', 'Malika Saidova', 'Javohir Rasulov', 'Kamola Xolmatova', 'Doston Umarov', 'Sevara Hasanova', 'Islom Yo‘ldoshev', 'Laylo Sobirova',
  'Temur Aliyev', 'Muslima Rustamova', 'Behruz Sharipov', 'Gulnoza Fayzullayeva', 'Asadbek Komilov', 'Robiya Nurmatova', 'Firdavs Ahmedov', 'Mohira Jo‘rayeva',
  'Sanjar Valiyev', 'Durdona Tojiyeva', 'Abdulloh Qosimov', 'Feruza Murodova'];
export interface Student { id: string; name: string; group: string; html: number; css: number; overall: number; active: number; coding: number; exercises: number; streak: number; lastSeen: string; weekly: number | null; frame: string; badges: number; online: boolean }
const r = rng(42);
const FRAMES = ['none', 'none', 'bamboo', 'none', 'sakura', 'none', 'gold', 'none'];
export const STUDENTS: Student[] = NAMES.map((name, i) => {
  const me = name === ME.name;
  const skill = me ? 0.62 : Math.max(0.04, Math.min(1, 0.95 - i * 0.032 + (r() - 0.5) * 0.25));
  const html = me ? courseProgress(COURSES[0]).pct : Math.min(1, skill * 1.15 + r() * 0.1);
  const css = me ? courseProgress(COURSES[1]).pct : Math.min(1, skill * 0.8 + r() * 0.08);
  const zero = i === 26;
  return {
    id: 'u-' + String(i).padStart(2, '0'), name, group: '9-B',
    html: zero ? 0 : html, css: zero ? 0 : css, overall: zero ? 0 : (html * 77 + css * 183) / 260,
    active: me ? 7.2 * 3600 : zero ? 0 : Math.round((0.5 + skill * 6 + r() * 3) * 3600), coding: me ? 4.6 * 3600 : zero ? 0 : Math.round((0.3 + skill * 4 + r() * 2) * 3600),
    exercises: me ? 23 : zero ? 0 : Math.round(skill * 30 + r() * 8), streak: me ? ME.streak : zero ? 0 : Math.round(skill * 16 + r() * 6),
    lastSeen: zero ? '2 hafta oldin' : me ? '1 soat oldin' : ['hozir', '5 daq oldin', '1 soat oldin', 'kecha', '3 kun oldin', 'kecha'][Math.floor(r() * 6)],
    weekly: !zero && r() > 0.18 ? Math.round(40 + skill * 55 + r() * 5) : null, frame: me ? 'sakura' : FRAMES[i % FRAMES.length], badges: me ? 5 : Math.round(skill * 9), online: !zero && r() > 0.6,
  };
});

/** A year of daily active minutes for the heatmap (deterministic per student). */
export function yearActivity(id: string) {
  const g = rng(id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 97);
  return Array.from({ length: 364 }, (_, i) => { const school = i > 250 || (i > 20 && i < 150); const wd = i % 7 < 5; const v = g(); return school && v > (wd ? 0.25 : 0.6) ? Math.round(v * v * 110) : 0; });
}

// ---------------------------------------------------------------- weekly tests
export const WEEKLY_TESTS = [
  { id: 'w-48', title: '48-hafta: Fonlar va soyalar', due: 'Juma, 18:00', questions: 10, state: 'open' as const, answered: 4, score: null as number | null },
  { id: 'w-47', title: '47-hafta: Chegaralar', due: 'Tugagan', questions: 10, state: 'done' as const, answered: 10, score: 9 },
  { id: 'w-46', title: '46-hafta: HTML formatlash', due: 'Tugagan', questions: 8, state: 'done' as const, answered: 8, score: 6 },
];
