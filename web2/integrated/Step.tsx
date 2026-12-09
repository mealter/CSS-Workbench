// Lesson and quiz screen (loaded on demand). Quizzes run here; practice lessons open in the classic page until the
// workspace lands (phase 3).
import { useEffect } from 'react';
import type { Engines } from '../src/legacy/engines';
import { Quiz } from './Quiz';
import { stepHash } from './router';
import { StepNav } from './StepNav';

export default function Step({ engines, topicId, index }: { engines: Engines; topicId: string; index: number }) {
  const T = engines.topics.find(t => t.id === topicId)!, st = T.steps[index];
  // Classic openStep(): every opened step is reported once to activity tracking.
  useEffect(() => { engines.activity.visited(T.id + '/' + st.id); }, [engines, T, st]);
  return (
    <div className="v2-stepscreen">
      <StepNav topic={T} index={index} />
      <div className="v2-stepbody">
        {st.questions ? <Quiz engines={engines} topic={T} index={index} /> : (
          <div className="p-8">
            <h1 className="text-h3 font-semibold">{st.title}</h1>
            <a className="btn mt-5" data-variant="primary" href={'/#' + stepHash(T.id, index)}>Klassik interfeysda ochish</a>
          </div>
        )}
      </div>
    </div>
  );
}
