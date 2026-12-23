import React, { useState } from 'react';
import type { Catalog, RequirementsDraft, TranscriptDraft } from '../api';
import { C, CATEGORY_NAME } from '../theme';
import { Btn, Card, Chip, H, Row, Stepper, Sub, T, Tag } from '../ui';

const NEW = <Tag title="개설 목록에 없음" bg={C.warnSoft} fg={C.warn} />;

/** AI가 읽은 졸업요건과 과목 규칙(선이수, 권장 학년). */
export function RequirementsReview({ catalog, draft, onChange }: { catalog: Catalog; draft: RequirementsDraft; onChange: (patch: Partial<RequirementsDraft>) => void }) {
  const { requirements, courseRules, unmatched } = draft;
  // 개설 목록에 없는 과목의 id 는 X-<공백을 뺀 과목명> 이다.
  const name = (id: string) => catalog.courses.find((c) => c.id === id)?.name ?? unmatched.find((x) => `X-${x.replace(/\s/g, '')}` === id) ?? id.replace(/^X-/, '');
  const group = (i: number, patch: Partial<(typeof requirements.groups)[number]>) => onChange({ requirements: { ...requirements, groups: requirements.groups.map((g, k) => (k === i ? { ...g, ...patch } : g)) } });
  const rule = (i: number, patch: Partial<(typeof courseRules)[number]>) => onChange({ courseRules: courseRules.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  return (
    <>
      <Card style={{ backgroundColor: C.inset }}>
        <Stepper label="졸업 학점" value={requirements.totalCredits} min={0} max={200} unit="학점" onChange={(totalCredits) => onChange({ requirements: { ...requirements, totalCredits } })} />
        <Sub>근거: {requirements.evidence}</Sub>
      </Card>
      {requirements.groups.map((g, i) => (
        <Card key={g.category} style={{ backgroundColor: C.inset }}>
          <Stepper label={g.name} value={g.credits} min={0} max={200} unit="학점" onChange={(credits) => group(i, { credits })} />
          {g.requiredCourses.length ? <Sub>필수 과목 (누르면 빠져요)</Sub> : null}
          <Row style={{ flexWrap: 'wrap' }}>{g.requiredCourses.map((id) => <Chip key={id} title={`${name(id)} ✕`} onPress={() => group(i, { requiredCourses: g.requiredCourses.filter((x) => x !== id) })} />)}</Row>
          <Sub>근거: {g.evidence}</Sub>
        </Card>
      ))}
      {courseRules.length ? <H>과목 규칙</H> : null}
      {courseRules.map((r, i) => (
        <Card key={r.courseId} style={{ backgroundColor: C.inset }}>
          <T style={{ fontWeight: '700' }}>{name(r.courseId)}</T>
          <Stepper label="권장 학년" value={r.year} min={0} max={4} unit="학년" onChange={(year) => rule(i, { year })} />
          {r.prereqs.length ? <><Sub>먼저 들어야 하는 과목 (누르면 빠져요)</Sub><Row style={{ flexWrap: 'wrap' }}>{r.prereqs.map((id) => <Chip key={id} title={`${name(id)} ✕`} onPress={() => rule(i, { prereqs: r.prereqs.filter((x) => x !== id) })} />)}</Row></> : null}
          <Btn title="이 규칙 빼기" tone="danger" onPress={() => onChange({ courseRules: courseRules.filter((_, k) => k !== i) })} />
        </Card>
      ))}
      {unmatched.length ? <Card style={{ backgroundColor: C.inset }}><Row>{NEW}</Row><T>{unmatched.join(', ')}</T><Sub>이번 학기 개설 목록에서 못 찾은 과목이에요. 이름이 틀렸다면 저장 전에 빼 주세요.</Sub></Card> : null}
    </>
  );
}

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
