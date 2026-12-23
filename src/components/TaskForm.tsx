import React, { useState } from 'react';
import { View } from 'react-native';
import { Api, type Task, type TaskType } from '../api';
import { TYPE_NAME, dateOf, isDate, isTime, timeOf } from '../theme';
import { Btn, Chip, ErrorBox, Field, InlineField, Label, Row, Sheet } from '../ui';

const TYPES: TaskType[] = ['EVENT', 'ASSIGNMENT', 'EXAM', 'LECTURE', 'BOOK'];

export function TaskForm({ task, date, onClose, onSaved }: { task: Task | null; date: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [type, setType] = useState<TaskType>(task?.type ?? 'EVENT');
  const [day, setDay] = useState(task?.dueAt ? dateOf(task.dueAt) : date);
  const [start, setStart] = useState(task?.startAt ? timeOf(task.startAt) : '18:00');
  const [end, setEnd] = useState(task?.dueAt ? timeOf(task.dueAt) : '20:00');
  const [hours, setHours] = useState(task?.userHours ? String(task.userHours) : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const event = type === 'EVENT';

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await work(); onSaved(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const save = () => {
    const h = hours.trim() === '' ? null : Number(hours);
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (!isDate(day)) return setError('날짜는 2027-03-02 처럼 입력해 주세요.');
    if (!isTime(end) || (event && !isTime(start))) return setError('시각은 18:00 처럼 입력해 주세요.');
    if (event && start >= end) return setError('끝나는 시각이 시작 시각보다 늦어야 해요.');
    if (h !== null && !(h > 0 && h <= 200)) return setError('예상 시간은 0보다 큰 숫자로 입력해 주세요.');
    const input = { title, type, kind: task?.kind ?? null, courseId: task?.courseId ?? null, dueAt: `${day}T${end}:00`, startAt: event ? `${day}T${start}:00` : null, userHours: event ? null : h };
    void run(() => (task ? Api.editTask(task.id, input) : Api.addTask(input)));
  };
  const pickType = (t: TaskType) => { setType(t); if (!task) setEnd(t === 'EVENT' ? '20:00' : '23:59'); };

  return (
    <Sheet title={task ? '일정 고치기' : '일정 추가'} onClose={onClose}>
      <Field label="제목" value={title} onChangeText={setTitle} placeholder="예: 팀플 회의" autoFocus={!task} />
      <View style={{ gap: 5 }}>
        <Label>종류</Label>
        <Row style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>{TYPES.map((t) => <Chip key={t} title={TYPE_NAME[t]} on={type === t} onPress={() => pickType(t)} />)}</Row>
      </View>
      <Field label="날짜" value={day} onChangeText={setDay} placeholder="2027-03-02" />
      {event ? (
        <Row style={{ gap: 24 }}>
          <InlineField label="시작" value={start} onChangeText={setStart} placeholder="18:00" />
          <InlineField label="끝" value={end} onChangeText={setEnd} placeholder="20:00" />
        </Row>
      ) : <Field label="마감 시각" value={end} onChangeText={setEnd} placeholder="23:59" />}
      {event ? null : <Field label="예상 시간 (비우면 자동으로 계산해요)" value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="예: 3" />}
      <ErrorBox message={error} />
      <Btn title="저장" disabled={busy} onPress={save} />
      {task ? <Btn title={sure ? '한 번 더 누르면 지워져요' : '일정 지우기'} tone="danger" disabled={busy} onPress={() => (sure ? void run(() => Api.deleteTask(task.id)) : setSure(true))} /> : null}
    </Sheet>
  );
}
