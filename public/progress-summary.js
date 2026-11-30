'use strict';
// Use the same curriculum keys and checked quiz answers on both sides of the API.
function summarizeProgress(steps,state,clean=false) {
  let practice=0, lessons=0, quizzes=0, passed=0, marks=0, max=0;
  const individual = {}, byTopic = {};
  for (const [key,step] of steps) {
    const topic=key.split('/')[0];
    const counts=byTopic[topic] ||= {done:0,total:0};
    counts.total++;
    if (!step.questions && state.done[key]) counts.done++;
    if (!step.questions) { lessons++; if (state.done[key]) practice++; continue; }
    quizzes++;
    const answers = state.answers[key] || [];
    const correct = step.questions.filter((q,i) => q.answer === answers[i]).length;
    individual[key] = correct;
    marks += correct;
    max += step.questions.length;
    if (state.done[key] && correct === step.questions.length) {passed++;counts.done++;}
    else if (clean) delete state.done[key];
  }
  return {practice,lessons,passed,quizzes,marks,max,individual,byTopic,percentage:(practice+passed)/steps.size};
}
if(typeof module!=='undefined') module.exports=summarizeProgress;
