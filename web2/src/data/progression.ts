// Mock achievement catalogue. Progress is computed from the prototype's fictional numbers; there is
// no tracking, storage or server logic here, only the shape the future feature will need.
import { COURSES } from './curriculum';
import { ME, PRACTICE_DONE, courseProgress } from './mock';

export type RewardKind = 'theme' | 'wallpaper' | 'editor' | 'frame' | 'bar' | 'title' | 'badge';
export interface Achievement { id: string; title: string; detail: string; kanji: string; current: number; goal: number; unit: string; reward: { kind: RewardKind; id: string; label: string }; tier: 'ink' | 'bronze' | 'silver' | 'gold' }

const html = courseProgress(COURSES[0]), css = courseProgress(COURSES[1]);
const cssPct = Math.round(css.pct * 100);
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-practice', title: 'Birinchi qadam', detail: 'Birinchi amaliy mashqni bajaring', kanji: '一', current: Math.min(1, PRACTICE_DONE), goal: 1, unit: 'mashq', reward: { kind: 'badge', id: 'brush', label: 'Mo‘yqalam nishoni' }, tier: 'ink' },
  { id: 'practice-10', title: 'O‘nta mashq', detail: '10 ta amaliy mashqni bajaring', kanji: '十', current: Math.min(10, PRACTICE_DONE), goal: 10, unit: 'mashq', reward: { kind: 'frame', id: 'bamboo', label: 'Bambuk ramka' }, tier: 'bronze' },
  { id: 'css-10', title: 'CSS 10%', detail: 'CSS kursining 10% qismini tugating', kanji: '色', current: Math.min(10, cssPct), goal: 10, unit: '%', reward: { kind: 'wallpaper', id: 'bamboo-morning', label: '“Bambuk tongi” fon rasmi' }, tier: 'bronze' },
  { id: 'css-25', title: 'CSS 25%', detail: 'CSS kursining chorak qismi', kanji: '桜', current: Math.min(25, cssPct), goal: 25, unit: '%', reward: { kind: 'theme', id: 'sakura', label: '“Sakura” mavzusi' }, tier: 'silver' },
  { id: 'streak-7', title: 'Bir hafta izchil', detail: '7 kun ketma-ket o‘qing', kanji: '週', current: Math.min(7, ME.streak), goal: 7, unit: 'kun', reward: { kind: 'theme', id: 'tokyo', label: '“Tungi Tokio” mavzusi' }, tier: 'silver' },
  { id: 'focus-60', title: 'Diqqat soati', detail: 'Tanaffuslar bilan 60 daqiqa kod yozing', kanji: '心', current: 48, goal: 60, unit: 'daq', reward: { kind: 'bar', id: 'pill', label: '“Tosh” status paneli' }, tier: 'silver' },
  { id: 'css-50', title: 'CSS yarmi', detail: 'CSS kursining 50% qismi', kanji: '半', current: Math.min(50, cssPct), goal: 50, unit: '%', reward: { kind: 'theme', id: 'mocha', label: '“Mocha” mavzusi' }, tier: 'silver' },
  { id: 'html-done', title: 'HTML ustasi', detail: 'HTML kursini to‘liq tugating', kanji: '骨', current: html.done, goal: html.total, unit: 'qadam', reward: { kind: 'theme', id: 'dreamscape', label: '“Tush manzarasi” mavzusi' }, tier: 'gold' },
  { id: 'css-75', title: 'CSS 75%', detail: 'CSS kursining to‘rtdan uch qismi', kanji: '虹', current: Math.min(75, cssPct), goal: 75, unit: '%', reward: { kind: 'editor', id: 'phosphor', label: '“Fosfor” muharrir ranglari' }, tier: 'gold' },
  { id: 'streak-30', title: 'Bir oy izchil', detail: '30 kun ketma-ket o‘qing', kanji: '月', current: Math.min(30, ME.streak), goal: 30, unit: 'kun', reward: { kind: 'theme', id: 'ronin', label: '“Ronin” mavzusi' }, tier: 'gold' },
  { id: 'practice-100', title: 'Yuz mashq', detail: '100 ta haqiqiy amaliy mashq', kanji: '百', current: Math.min(100, PRACTICE_DONE), goal: 100, unit: 'mashq', reward: { kind: 'theme', id: 'celestial', label: '“Samoviy” mavzusi' }, tier: 'gold' },
  { id: 'css-done', title: 'CSS ustasi', detail: 'CSS kursini to‘liq tugating', kanji: '極', current: css.done, goal: css.total, unit: 'qadam', reward: { kind: 'theme', id: 'overclock', label: '“Overclock” mavzusi' }, tier: 'gold' },
  { id: 'both-done', title: 'Veb-ustoz', detail: 'Ikkala kursni ham tugating', kanji: '師', current: html.done + css.done, goal: html.total + css.total, unit: 'qadam', reward: { kind: 'title', id: 'sensei', label: '“Veb-ustoz” unvoni' }, tier: 'gold' },
];
export const isUnlocked = (a: Achievement) => a.current >= a.goal;
export const achievementFor = (kind: RewardKind, id: string) => ACHIEVEMENTS.find(a => a.reward.kind === kind && a.reward.id === id);

export const FRAMES = [
  { id: 'none', name: 'Oddiy', unlock: null as string | null },
  { id: 'bamboo', name: 'Bambuk', unlock: 'practice-10' },
  { id: 'sakura', name: 'Sakura', unlock: 'css-25' },
  { id: 'gold', name: 'Oltin muhr', unlock: 'html-done' },
  { id: 'neon', name: 'Neon', unlock: 'streak-7' },
  { id: 'ronin', name: 'Ronin', unlock: 'streak-30' },
];
export const frameUnlocked = (id: string) => { const f = FRAMES.find(x => x.id === id); if (!f || !f.unlock) return true; const a = ACHIEVEMENTS.find(x => x.id === f.unlock); return !!a && isUnlocked(a); };
