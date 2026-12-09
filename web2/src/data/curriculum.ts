import raw from './curriculum.json';

export interface Step { id: string; key: string; title: string; kind: 'practice' | 'quiz'; questions?: number }
export interface Section { title: string; steps: Step[] }
export interface Topic { id: string; title: string; blurb: string; isNew: boolean; sections: Section[] }
export interface Course { id: 'html' | 'css'; title: string; topics: Topic[] }
export interface Sample { learn: string; task: string; example: string; hint: string; html: string; css: string; editor: string; checks: string[][]; tests: string[] }
export interface Question { q: string; code: string; options: string[]; answer: number; why: string }

const data = raw as unknown as { courses: Course[]; samples: Record<string, Sample>; quizzes: Record<string, Question[]> };
export const COURSES = data.courses;
export const SAMPLES = data.samples;
export const QUIZZES = data.quizzes;
export const course = (id: 'html' | 'css') => COURSES.find(c => c.id === id)!;
export const topicSteps = (t: Topic) => t.sections.flatMap(s => s.steps);
export const courseSteps = (c: Course) => c.topics.flatMap(topicSteps);
export const ALL_STEPS = COURSES.flatMap(courseSteps);
export const findStep = (key: string) => {
  for (const c of COURSES) for (const t of c.topics) { const steps = topicSteps(t); const i = steps.findIndex(s => s.key === key); if (i >= 0) return { course: c, topic: t, step: steps[i], index: i, steps }; }
  return null;
};
