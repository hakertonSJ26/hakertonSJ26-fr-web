import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Api, ApiError, type AiStatus, type Catalog, type RequirementsDraft, type SyllabusDraft, type SyllabusStatus, type SyllabusStatuses, type TranscriptDraft, type UploadFile } from '../api';
import { C } from '../theme';
import { Btn, ErrorBox, Field, H, Loading, Row, Sheet, Sub, T } from '../ui';
import { RequirementsReview, TranscriptReview } from './DraftReview';
import { SCHOOL_HAS, SchoolTag, SyllabusItems } from './SyllabusItems';
import { findSection } from './TimetableGrid';

export type UploadKind = 'requirements' | 'transcript' | 'syllabus';
type Draft = ({ kind: 'syllabus' } & SyllabusDraft) | ({ kind: 'requirements' } & RequirementsDraft) | ({ kind: 'transcript' } & TranscriptDraft);

const TITLE: Record<UploadKind, string> = { requirements: '졸업요건 올리기', transcript: '이수 내역 올리기', syllabus: '강의계획서 올리기' };
const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

/** 문서를 올리면 AI가 읽고, 확인하고 고친 뒤에 저장한다. 저장하기 전에는 아무것도 바뀌지 않는다. */
export function UploadSheet({ kind, sectionId, catalog, currentIds, demo, school, onSchoolStatus, onClose, onSaved }: {
  kind: UploadKind; sectionId?: string; catalog: Catalog; currentIds: string[]; demo: boolean; school: SyllabusStatuses;
  onSchoolStatus: (sectionId: string, status: SyllabusStatus) => void; onClose: () => void; onSaved: () => void;
}) {
  const [section, setSection] = useState(sectionId ?? null);
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reading, setReading] = useState<number | null>(null); // 읽기 시작한 뒤 지난 초
  const [fromSchool, setFromSchool] = useState(false); // 학교에서 받아 읽는 중
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = reading !== null;

  useEffect(() => { Api.aiStatus().then(setAi, () => setAi(null)); }, []);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setReading((x) => (x === null ? x : x + 1)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const found = section ? findSection(catalog, section) : null;
  const local = demo || ai?.provider === 'MOCK';
  const missing = !!section && school[section] === 'NOT_FOUND';

  const add = (picked: UploadFile[]) => {
    const fit = picked.filter((f) => TYPES.includes(f.type) && (f.size ?? 0) <= MAX_BYTES);
    const all = [...files, ...fit];
    setFiles(all.slice(0, MAX_FILES));
    setError(fit.length < picked.length ? 'PDF·PNG·JPG·WEBP 파일만, 하나에 10MB까지 올릴 수 있어요.' : all.length > MAX_FILES ? `파일은 ${MAX_FILES}개까지만 올릴 수 있어요.` : null);
  };
  const pickDocuments = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: TYPES, multiple: true, copyToCacheDirectory: true });
      if (!r.canceled) add(r.assets.map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/pdf', size: a.size, file: a.file })));
    } catch { setError('파일을 고르지 못했어요.'); }
  };
  const pickImages = async () => {
    try {
      // 압축하면 아이폰의 HEIC 사진도 JPG 로 바뀐다.
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_FILES, quality: 0.7 });
      if (!r.canceled) add(r.assets.map((a) => ({ uri: a.uri, name: a.file?.name ?? a.uri.split('/').pop() ?? 'photo.jpg', type: a.mimeType ?? 'image/jpeg', size: a.fileSize, file: a.file })));
    } catch { setError('사진을 고르지 못했어요.'); }
  };

  const start = () => {
    const control = new AbortController();
    abort.current = control;
    setError(null);
    setReading(0);
    return control;
  };
  const read = async () => {
    const control = start();
    setFromSchool(false);
    const input = { files, text };
    try {
      const next: Draft = kind === 'syllabus' ? { kind, ...(await Api.extractSyllabus(section!, input, control.signal)) }
        : kind === 'requirements' ? { kind, ...(await Api.extractRequirements(input, control.signal)) }
        : { kind, ...(await Api.extractTranscript(input, control.signal)) };
      if (!control.signal.aborted) setDraft(next);
    } catch (e) { if (!control.signal.aborted) setError((e as Error).message); }
    if (abort.current === control) setReading(null);
  };
  const readSchool = async () => {
    const id = section!;
    const control = start();
    setFromSchool(true);
    try {
      const next = await Api.extractSchoolSyllabus(id, control.signal);
      if (!control.signal.aborted) {
        setDraft({ kind: 'syllabus', ...next });
        if (!next.sample) onSchoolStatus(id, 'FETCHED'); // 예시 결과는 학교에서 받은 것이 아니다
      }
    } catch (e) {
      // 학교에 없다는 답은 버튼 아래 문구로 보여 준다.
      if (!control.signal.aborted) {
        if (e instanceof ApiError && e.code === 'SYLLABUS_NOT_FOUND') onSchoolStatus(id, 'NOT_FOUND');
        else setError((e as Error).message);
      }
    }
    if (abort.current === control) setReading(null);
  };
  const cancel = () => { abort.current?.abort(); setReading(null); };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      if (draft.kind === 'syllabus') await Api.saveSyllabus(section!, draft.items);
      else if (draft.kind === 'transcript') await Api.saveTranscript(draft.courses.map(({ courseId, name, credits, category }) => ({ courseId, name, credits, category })));
      else {
        await Api.saveRequirements(draft.requirements);
        await Api.saveCourseRules(draft.courseRules);
      }
      onSaved();
    } catch (e) { setError((e as Error).message); setSaving(false); }
  };
  const empty = draft?.kind === 'syllabus' ? !draft.items.length : draft?.kind === 'transcript' ? !draft.courses.length : draft?.kind === 'requirements' ? !draft.requirements.groups.length : false;

  return (
    <Sheet title={TITLE[kind]} onClose={onClose}>
      {found ? <T style={{ fontWeight: '700' }}>{found.course.name} {found.section.no}분반 · {found.section.professor}</T> : null}
      {found && school[found.section.id] === 'FETCHED' ? <Row><SchoolTag /></Row> : null}
      {kind === 'syllabus' && !found ? <SectionPicker catalog={catalog} currentIds={currentIds} school={school} onPick={setSection} /> : null}

      {!draft && (kind !== 'syllabus' || found) ? (
        <>
          {kind === 'transcript' ? (
            <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 14, borderWidth: 2, borderColor: C.danger }}>
              <T style={{ color: C.danger, fontWeight: '800', fontSize: 18 }}>⚠️ 이름과 학번을 가리고 올려 주세요</T>
              <Sub style={{ color: C.danger }}>과목명, 학점, 이수구분만 있으면 돼요.</Sub>
            </View>
          ) : null}
          {kind === 'syllabus' && !busy ? (
            <>
              <Btn title={demo ? '학교 강의계획서 불러오기 (예시)' : '학교 강의계획서 불러오기'} disabled={missing || ai?.provider === 'OFF'} onPress={() => void readSchool()} />
              {missing || !local ? <Sub>{missing ? '학교에 올라온 계획서가 없어요' : '강의계획서는 AI(Claude)로 보내져요'}</Sub> : null}
              <H>직접 올리기</H>
            </>
          ) : null}
          {busy && fromSchool ? null : <Notice>{local ? '지금은 파일 내용을 AI로 보내지 않고, 준비한 예시 결과를 보여 줘요.' : '파일 내용은 AI(Claude)로 보내져요.'}</Notice>}
          {ai?.provider === 'OFF' ? <ErrorBox message="AI 키가 없어서 지금은 문서를 읽을 수 없어요." /> : null}
          {busy ? (
            <>
              <Loading label={fromSchool ? `학교에서 받아 읽는 중 · ${reading}초 (최대 4분)` : `읽는 중이에요 · ${reading}초 (최대 3분)`} />
              <Btn title="그만 읽기" tone="soft" onPress={cancel} />
            </>
          ) : (
            <>
              <Row style={{ flexWrap: 'wrap' }}>
                <Btn title="PDF·파일 고르기" tone="soft" onPress={() => void pickDocuments()} />
                <Btn title="사진 고르기" tone="soft" onPress={() => void pickImages()} />
              </Row>
              {files.map((f, i) => <Row key={f.uri + i} style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }} lines={1}>{f.name}</T><Btn title="빼기" tone="danger" onPress={() => setFiles(files.filter((_, k) => k !== i))} /></Row>)}
              <Field label="또는 글 붙여넣기" value={text} onChangeText={setText} multiline maxLength={50000} placeholder="문서 내용을 복사해 붙여 넣어 주세요" />
              <Btn title="읽어 오기" tone={kind === 'syllabus' ? 'soft' : 'main'} disabled={!files.length && !text.trim()} onPress={() => void read()} />
            </>
          )}
        </>
      ) : null}

      {draft ? (
        <>
          {draft.sample ? (
            <View style={{ backgroundColor: C.warnSoft, borderRadius: 10, padding: 12 }}>
              <T style={{ color: C.warn, fontWeight: '800' }}>{draft.kind === 'syllabus' && draft.source === 'SCHOOL' ? '예시 결과예요. 학교 강의계획서를 읽은 것이 아니에요.' : '예시 결과예요. 올린 파일을 읽은 것이 아니에요.'}</T>
            </View>
          ) : null}
          <Sub>확인하고 저장해 주세요.</Sub>
          {draft.warnings.map((w, i) => <Notice key={i}>{w}</Notice>)}
          {draft.kind === 'syllabus' ? <SyllabusItems items={draft.items} weeks={catalog.semester.weeks} removable onChange={(items) => setDraft({ ...draft, items })} /> : null}
          {draft.kind === 'requirements' ? <RequirementsReview catalog={catalog} draft={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} /> : null}
          {draft.kind === 'transcript' ? <TranscriptReview courses={draft.courses} onChange={(courses) => setDraft({ ...draft, courses })} /> : null}
          {empty ? <Sub>저장할 내용이 없어요. 다른 파일로 다시 읽어 주세요.</Sub> : null}
        </>
      ) : null}

      <ErrorBox message={error} />
      {draft ? (
        <Row style={{ flexWrap: 'wrap' }}>
          <Btn title={draft.kind === 'syllabus' && draft.source === 'SCHOOL' ? '돌아가기' : '다시 올리기'} tone="soft" disabled={saving} onPress={() => { setDraft(null); setError(null); }} />
          <Btn title={saving ? '저장하는 중' : draft.sample ? '예시 내용 저장' : '확인했어요, 저장'} disabled={saving || empty} style={{ flex: 1 }} onPress={() => void save()} />
        </Row>
      ) : null}
    </Sheet>
  );
}

const Notice = ({ children }: { children: React.ReactNode }) => <View style={{ backgroundColor: C.warnSoft, borderRadius: 10, padding: 12 }}><Sub style={{ color: C.warn }}>{children}</Sub></View>;

/** 강의계획서를 올릴 분반. 지금 시간표의 분반을 먼저 보여 주고, 나머지는 이름으로 찾는다. */
function SectionPicker({ catalog, currentIds, school, onPick }: { catalog: Catalog; currentIds: string[]; school: SyllabusStatuses; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const word = query.trim().toLowerCase();
  const current = currentIds.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const matches = word ? catalog.courses.filter((c) => c.sections.length && c.name.toLowerCase().includes(word)).slice(0, 8).flatMap((course) => course.sections.map((section) => ({ course, section }))) : [];
  const button = ({ course, section }: (typeof current)[number]) => <Btn key={section.id} tone="soft" title={`${course.name} ${section.no}분반 · ${section.professor}${school[section.id] === 'FETCHED' ? ` · ${SCHOOL_HAS}` : ''}`} onPress={() => onPick(section.id)} />;
  return (
    <>
      <H>어느 분반의 강의계획서인가요?</H>
      {current.map(button)}
      <Field label="과목 이름으로 찾기" value={query} onChangeText={setQuery} placeholder="예: 자료구조" />
      {matches.map(button)}
      {word && !matches.length ? <Sub>개설 목록에 그런 과목이 없어요.</Sub> : null}
    </>
  );
}
