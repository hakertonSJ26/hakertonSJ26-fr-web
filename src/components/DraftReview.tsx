import React, { useState } from 'react';
import type { TranscriptDraft } from '../api';
import { C, CATEGORY_NAME } from '../theme';
import { Btn, Card, Chip, H, Row, Stepper, Sub, T, Tag } from '../ui';

const NEW = <Tag title="개설 목록에 없음" bg={C.warnSoft} fg={C.warn} />;

export function TranscriptReview({ courses, onChange }: { courses: TranscriptDraft['courses']; onChange: (courses: TranscriptDraft['courses']) => void }) {
  const [picking, setPicking] = useState<string | null>(null);
  const edit = (i: number, patch: Partial<TranscriptDraft['courses'][number]>) => onChange(courses.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  return (
    <>
      <H>{courses.length}과목 · {courses.reduce((sum, c) => sum + c.credits, 0)}학점</H>
      <Sub>저장하면 지금의 이수 과목 목록이 아래 과목들로 바뀌어요.</Sub>
      {courses.map((c, i) => (
        <Card key={c.courseId} style={{ backgroundColor: C.inset }}>
          <Row style={{ flexWrap: 'wrap' }}><T style={{ fontWeight: '700' }}>{c.name}</T>{c.matched ? null : NEW}</Row>
          <Stepper label="학점" value={c.credits} min={0} max={12} unit="학점" onChange={(credits) => edit(i, { credits })} />
          <Row style={{ flexWrap: 'wrap' }}>
            {picking === c.courseId
              ? Object.entries(CATEGORY_NAME).map(([key, label]) => <Chip key={key} title={label} on={c.category === key} onPress={() => { edit(i, { category: key }); setPicking(null); }} />)
              : <Btn title={`${CATEGORY_NAME[c.category] ?? c.category} · 바꾸기`} tone="soft" onPress={() => setPicking(c.courseId)} />}
            <Btn title="빼기" tone="danger" onPress={() => onChange(courses.filter((_, k) => k !== i))} />
          </Row>
        </Card>
      ))}
    </>
  );
}
