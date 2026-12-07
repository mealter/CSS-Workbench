const summarizeProgress=require('../public/progress-summary.js');
const topics = [...require('../public/curriculum.js'),...require('../public/html-topics.js')];
const steps = new Map();
for (const topic of topics) for (const section of topic.sections) for (const step of section.steps) {
  steps.set(topic.id + '/' + step.id, step);
}
const empty = () => ({done:{}, code:{}, answers:{}});
function fail(status, message) { throw Object.assign(new Error(message), {status}); }
function validate(state,awards={}) {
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
  const courses=summarizeProgress.courses(steps,state,true,awards);
  return {...courses.css,html:courses.html};
}
function applyOverrides(original,overrides){
  const state=structuredClone(original);
  for(const [key,value] of Object.entries(overrides)){
    if(Array.isArray(value))state.answers[key]=value;
    if(value)state.done[key]=true;else delete state.done[key];
  }
  return state;
}
// Teacher undo history: newest last. A single object is the pre-stack format.
const UNDO_DEPTH=50;
const undoStack=undo=>Array.isArray(undo)?undo:undo&&typeof undo==='object'?[undo]:[];
module.exports = {empty,validate,fail,steps,applyOverrides,undoStack,UNDO_DEPTH};

