// Builds the prototype's curriculum outline from the real course files (titles, IDs and step
// kinds only, plus a few full sample exercises and quizzes). No student data is read.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const css = require('../../public/curriculum.js');
const html = require('../../public/html-topics.js');
// U+02BB (ʻ) is missing from the interface font; show the U+2018 form the rest of the course uses.
const uz = s => String(s || '').replace(/\u02bb/g, '\u2018');
const strip = s => uz(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const SAMPLE_PRACTICE = ['text-shadow', 'backgrounds', 'borders', 'html-formatting'];
const samples = {}, quizzes = {};
function course(id, title, topics) {
  return {
    id, title,
    topics: topics.map(t => ({
      id: t.id, title: t.title, blurb: strip(t.blurb), isNew: ['backgrounds', 'text-formatting', 'text-shadow'].includes(t.id),
      sections: t.sections.map(s => ({
        title: s.title,
        steps: s.steps.map(st => {
          const key = t.id + '/' + st.id;
          if (st.questions) {
            if (Object.keys(quizzes).length < 3 && ['text-shadow', 'borders', 'html-formatting'].includes(t.id))
              quizzes[key] = st.questions.map(q => ({ q: strip(q.q), code: q.code || '', options: q.options.map(strip), answer: q.answer, why: strip(q.why) }));
            return { id: st.id, key, title: st.title, kind: 'quiz', questions: st.questions.length };
          }
          if (SAMPLE_PRACTICE.includes(t.id) && Object.keys(samples).filter(k => k.startsWith(t.id + '/')).length < 4)
            samples[key] = { learn: st.learn || '', task: st.task || '', example: st.example || '', hint: strip(st.hint), html: st.html || '', css: st.css || '', editor: st.editor || 'css', checks: Array.isArray(st.checks) && Array.isArray(st.checks[0]) ? st.checks : [], tests: (st.tests || []).map(x => strip(Array.isArray(x) ? x[0] : x.label || '')) .concat((st.checks || []).filter(c => !Array.isArray(c)).map(c => strip(c.label))) };
          return { id: st.id, key, title: st.title, kind: 'practice' };
        }),
      })),
    })),
  };
}
const out = JSON.parse(uz(JSON.stringify({ courses: [course('html', 'HTML', html), course('css', 'CSS', css)], samples, quizzes })));
const count = c => c.topics.flatMap(t => t.sections.flatMap(s => s.steps)).reduce((a, s) => (a[s.kind]++, a), { practice: 0, quiz: 0 });
writeFileSync(new URL('../src/data/curriculum.json', import.meta.url), JSON.stringify(out));
console.log(out.courses.map(c => c.id + ' ' + JSON.stringify(count(c))).join(' | '), 'samples', Object.keys(samples).length, 'quizzes', Object.keys(quizzes).length);
