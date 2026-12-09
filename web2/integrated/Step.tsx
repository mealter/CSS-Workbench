// Exercise and quiz screen: filled in phases 2 and 3. Until then the classic page opens the same step.
import type { Engines } from '../src/legacy/engines';
import { Window } from './kit';
import { stepHash } from './router';

export default function Step({ engines, topicId, index }: { engines: Engines; topicId: string; index: number }) {
  const T = engines.topics.find(t => t.id === topicId)!, st = T.steps[index];
  return (
    <div className="mx-auto max-w-[720px] px-6 pt-16">
      <Window title={'~/' + T.id} bodyClassName="p-6">
        <h1 className="text-h3 font-semibold">{st.title}</h1>
        <a className="btn mt-5" data-variant="primary" href={'/#' + stepHash(T.id, index)}>Klassik interfeysda ochish</a>
      </Window>
    </div>
  );
}
