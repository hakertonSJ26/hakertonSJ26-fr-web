import React, { useState } from 'react';
import { View } from 'react-native';
import { Api, type Catalog, type ReadStates, type SyllabusItem, type SyllabusStatuses } from '../api';
import { DAYS } from '../theme';
import { Btn, ErrorBox, H, Row, Sheet, Sub } from '../ui';
import { SCHOOL_HAS, SchoolTag, SyllabusItems } from './SyllabusItems';
import { findSection } from './TimetableGrid';

/** 과목 하나를 고정·교체·제외하고, 강의계획서에서 뽑은 항목을 확인해 고친다. */
export function SectionSheet({ catalog, sectionId, school, reading, pinned, onPin, onExclude, onReplace, onClose, onUpload, onSyllabusSaved }: {
  catalog: Catalog; sectionId: string; school: SyllabusStatuses; reading?: ReadStates[string]; pinned: boolean; onPin: () => void; onExclude: () => void; onReplace: (to: string) => void; onClose: () => void; onUpload: () => void; onSyllabusSaved: () => void;
}) {
  const found = findSection(catalog, sectionId);
  const [items, setItems] = useState<SyllabusItem[]>(found?.section.items ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!found) return null;
  const { course, section } = found;
  const changed = JSON.stringify(items) !== JSON.stringify(section.items);
  const save = async () => {
    setBusy(true);
    setError(null);
    try { await Api.saveSyllabus(sectionId, items); onSyllabusSaved(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Sheet title={`${course.name} ${section.no}분반`} onClose={onClose}>
      <Sub>{section.professor} · {section.times.map((t) => `${DAYS[t.day]} ${t.start.slice(0, 5)}~${t.end.slice(0, 5)}`).join(', ')}</Sub>
      {school[sectionId] === 'FETCHED' ? <Row><SchoolTag /></Row> : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Btn title={pinned ? '고정 풀기' : '📌 이 분반 고정'} tone="soft" onPress={onPin} />
        <Btn title="이 과목 빼기" tone="danger" onPress={onExclude} />
      </Row>
      {course.sections.length > 1 ? <H>다른 분반으로 바꾸기</H> : null}
      {course.sections.filter((x) => x.id !== sectionId).map((x) => (
        <Btn key={x.id} tone="soft" title={`${x.no}분반 · ${x.professor} · ${x.times.map((t) => `${DAYS[t.day]} ${t.start.slice(0, 5)}`).join(', ')}${school[x.id] === 'FETCHED' ? ` · ${SCHOOL_HAS}` : ''}`} onPress={() => onReplace(x.id)} />
      ))}
      <H>강의계획서에서 뽑은 일정</H>
      {items.length ? null : <Sub>{reading === 'READING' ? '학교 강의계획서를 AI가 읽고 있어요.' : reading === 'NOT_FOUND' ? '학교에 올라온 강의계획서가 없어요.' : reading === 'FAILED' ? '강의계획서를 읽지 못했어요. 잠시 뒤 다시 읽어 볼게요.' : '아직 강의계획서가 없어요.'}</Sub>}
      <SyllabusItems items={items} weeks={catalog.semester.weeks} onChange={setItems} />
      {reading === 'READING' ? null : <Btn title={items.length ? '강의계획서 새로 올리기' : '강의계획서 올리기'} tone="soft" onPress={onUpload} />}
      <ErrorBox message={error} />
      <View>{changed ? <Btn title="고친 내용 저장" disabled={busy} onPress={() => void save()} /> : null}</View>
    </Sheet>
  );
}
