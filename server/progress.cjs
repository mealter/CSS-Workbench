const summarizeProgress=require('../public/progress-summary.js');
const topics = require('../public/curriculum.js');
const steps = new Map();
for (const topic of topics) for (const section of topic.sections) for (const step of section.steps) {
  steps.set(topic.id + '/' + step.id, step);
}
const empty = () => ({done:{}, code:{}, answers:{}});
function fail(status, message) { throw Object.assign(new Error(message), {status}); }
function validate(state) {
  const invalid = () => fail(422, 'Natijalar formati noto‘g‘ri.');
  const record = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!record(state) || Object.keys(state).length !== 3) invalid();
  for (const field of ['done','answers','code']) {
    if (!record(state[field])) invalid();
    for (const [key,value] of Object.entries(state[field])) {
      const step = steps.get(key);
      if (!step) invalid();
      if (field === 'done' && value !== true) invalid();
      if (field === 'code' && (step.questions || typeof value !== 'string')) invalid();
      if (field === 'answers' && (!step.questions || !Array.isArray(value) || value.length > step.questions.length ||
        value.some((a,i) => a !== null && !(Number.isInteger(a) && a >= 0 && a < step.questions[i].options.length)))) invalid();
    }
  }
  return summarizeProgress(steps,state,true);
}
module.exports = {empty,validate,fail};

