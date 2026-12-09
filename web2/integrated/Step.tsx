// Lesson and quiz screen (loaded on demand): the practice workspace or the topic quiz, under the step navigation.
// It stays mounted from step to step (the workspace updates in place, like the classic page); a quiz opens fresh.
import { useEffect } from 'react';
import type { Engines } from '../src/legacy/engines';
import { Quiz } from './Quiz';
import { Workspace } from './Workspace';
import { StepNav } from './StepNav';

export default function Step({ engines, topicId, index }: { engines: Engines; topicId: string; index: number }) {
  const T = engines.topics.find(t => t.id === topicId)!, st = T.steps[index];
  // Classic openStep(): every opened step is reported once to activity tracking.
  useEffect(() => { engines.activity.visited(T.id + '/' + st.id); }, [engines, T, st]);
  return (
    <div className="v2-stepscreen">
      <StepNav topic={T} index={index} />
      <div className="v2-stepbody">
        {st.questions ? <Quiz key={T.id + '-' + index} engines={engines} topic={T} index={index} /> : <Workspace engines={engines} topic={T} index={index} />}
      </div>
    </div>
  );
}
