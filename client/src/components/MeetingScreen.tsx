import { useState } from 'react';
import { useGame } from '../context';
import { EvidenceList, HostButton, PeopleList, RewindMap, RoleCard, Tabs, WitnessLog } from './Panels';
import TopBar from './TopBar';

type Tab = 'board' | 'witness' | 'mine' | 'people';

/** 회의와 투표 화면이 같이 쓰는 사건 파일 */
export function CaseFile() {
  const { view } = useGame();
  const [tab, setTab] = useState<Tab>('board');
  const hidden = view.myEvidence.filter((c) => !c.revealed).length;
  return (
    <>
      <Tabs<Tab>
        tabs={[
          ['board', `공개 증거 ${view.revealedEvidence.length}`],
          ['mine', `내 증거${hidden ? ` (${hidden} 비공개)` : ''}`],
          ['witness', '증인 진술'],
          ['people', '인물'],
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className="tab-body">
        {tab === 'board' && (
          <EvidenceList cards={view.revealedEvidence} empty="아직 아무도 증거를 공개하지 않았어요." />
        )}
        {tab === 'mine' && (
          <>
            <p className="muted small">공개할지는 당신이 정합니다. 공개한 증거만 모두에게 보여요.</p>
            <EvidenceList cards={view.myEvidence} canReveal empty="찾은 증거가 없어요." />
            <RoleCard />
          </>
        )}
        {tab === 'witness' && <WitnessLog />}
        {tab === 'people' && <PeopleList />}
      </div>
    </>
  );
}

export default function MeetingScreen() {
  const { view } = useGame();
  return (
    <div className="screen">
      <TopBar />
      <p className="muted small">
        회의 중에는 움직일 수 없어요. 찾은 증거를 공개하고, 알리바이를 따져 보세요. 특정 증거가 공개되면 시간 되감기가
        열립니다.
      </p>
      <RewindMap view={view} />
      <HostButton label="회의 끝내고 2차 수사로" confirmText="회의를 끝내고 2차 수사를 시작할까요?" />
      <CaseFile />
    </div>
  );
}
