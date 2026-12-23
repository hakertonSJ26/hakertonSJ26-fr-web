import React from 'react';
import type { SyllabusItem } from '../api';
import { C, KIND_NAME } from '../theme';
import { Btn, Card, Row, Stepper, Sub, T, Tag } from '../ui';

export const SCHOOL_HAS = '학교 계획서 있음';
export const SchoolTag = () => <Tag title={SCHOOL_HAS} bg={C.callSoft} fg={C.call} />;

/** 강의계획서에서 뽑은 항목의 주차와 배점을 고친다. removable 이면 잘못 뽑힌 항목을 뺄 수 있다. */
export function SyllabusItems({ items, weeks, onChange, removable }: { items: SyllabusItem[]; weeks: number; onChange: (items: SyllabusItem[]) => void; removable?: boolean }) {
  // 사용자가 확인하고 고친 항목은 더 이상 추정이 아니다.
  const edit = (i: number, patch: Partial<SyllabusItem>) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch, estimated: false } : it)));
  return (
    <>
      {items.map((it, i) => (
        <Card key={i} style={{ backgroundColor: C.inset }}>
          <Row style={{ flexWrap: 'wrap' }}><T style={{ fontWeight: '700' }}>{it.title}</T><Tag title={KIND_NAME[it.kind]} bg={C.inset} />{it.estimated ? <Tag title="추정" bg={C.warnSoft} fg={C.warn} /> : null}</Row>
          <Sub>{it.evidence}</Sub>
          <Stepper label="주차" value={it.week} min={1} max={weeks} onChange={(week) => edit(i, { week })} unit="주" />
          <Stepper label="배점" value={it.weight} min={0} max={100} step={5} onChange={(weight) => edit(i, { weight })} unit="%" />
          {removable ? <Btn title="이 항목 빼기" tone="danger" onPress={() => onChange(items.filter((_, k) => k !== i))} /> : null}
        </Card>
      ))}
    </>
  );
}
