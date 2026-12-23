import Constants from 'expo-constants';
import { session } from './session';

export type Kind = 'REPORT' | 'CODING' | 'TEAM' | 'QUIZ' | 'EXAM' | 'PRESENTATION';
export type TaskType = 'ASSIGNMENT' | 'EXAM' | 'LECTURE' | 'BOOK' | 'NOTICE' | 'EVENT';
export type Persona = 'FRIEND' | 'TA' | 'MOM';
export type Role = 'GRAD' | 'LIFE' | 'GRADE' | 'HOST' | 'DEFENSE' | 'PROSECUTOR' | 'JUDGE';

export type ClassTime = { day: number; start: string; end: string };
export type SyllabusItem = { week: number; kind: Kind; title: string; weight: number; estimated: boolean; evidence: string };
export type Section = { id: string; no: number; professor: string; times: ClassTime[]; teamwork: boolean; items: SyllabusItem[] };
export type Course = { id: string; name: string; credits: number; category: string; year: number; tags: string[]; prereqs: string[]; offering: string; sections: Section[] };
export type Catalog = { sample: boolean; department: string; /** basis: 시간표가 아직 없어 대신 쓴 1년 전 학기 */ semester: { name: string; firstMonday: string; weeks: number; basis?: string | null }; courses: Course[] };
export type BusyBlock = { label: string; day: number; start: string; end: string };
export type Weights = { grad: number; life: number; grade: number };
export type Profile = {
  year: number; completedCourses: string[]; otherCredits: number; targetCredits: number; interests: string[]; avoidBefore: string; freeDays: number[];
  maxConsecutive: number; preferredProfessors: string[]; dislikedProfessors: string[]; avoidTeamwork: boolean; busyBlocks: BusyBlock[]; weights: Weights;
  weeklyCapacity: number; dailyStudyHours: number; callTime: string; callEnabled: boolean; persona: Persona;
};
export type Pick = { courseId: string; name: string; credits: number; category: string; must: boolean; score: number; reasons: string[] };
export type Graduation = {
  sample: boolean; totalRequired: number; totalEarned: number; totalLeft: number; evidence: string;
  groups: { category: string; name: string; required: number; earned: number; left: number; missingCourses: string[]; evidence: string }[];
  must: Pick[]; recommended: Pick[]; blocked: string[]; /** 남은 필수인데 이 학기에 열리지 않는 과목. 옛 서버는 주지 않는다. */ notOpen?: string[];
};
export type WeekItem = { sectionId: string; course: string; title: string; kind: Kind; hours: number; estimated: boolean; evidence: string };
export type Week = { week: number; start: string; hours: number; byCourse: Record<string, number>; due: WeekItem[]; storm: boolean; energy: number };
export type Forecast = { weeks: Week[]; peakWeek: number; peakHours: number; collapseWeek: number | null; capacity: number };
export type Placed = { sectionId: string; courseId: string; name: string; no: number };
export type Plan = {
  sections: Placed[]; credits: number; score: number; grad: number; life: number; grade: number; forecast: Forecast;
  checks: { name: string; ok: boolean; detail: string }[]; reasons: string[];
};
/** 과목마다 워라밸·학점이 원한 분반과 실제로 뽑힌 분반. */
export type Decision = { courseId: string; lifePick: string; gradePick: string; chosen: string };
export type GenerateResult = { plans: Plan[]; decisions?: Decision[]; blockedBy: string[]; searched: number; millis: number };
export type Swap = { fromSection: string; toSection: string; label: string; peakWeek: number; peakBefore: number; peakAfter: number };
export type SwapResult = { single: Swap[]; bestSections: string[]; bestPeak: number; currentPeak: number };
export type Task = {
  id: number; title: string; type: TaskType; kind: Kind | null; courseId: string | null; courseName: string | null; dueAt: string | null; startAt: string | null;
  status: 'TODO' | 'DONE' | 'UNKNOWN'; source: 'SYLLABUS' | 'SCHOOL' | 'MANUAL'; sample: boolean; estimated: boolean; evidence: string | null; link: string | null;
  syncedAt: string | null; userHours: number | null; actualHours: number | null; postponeCount: number; note: string | null;
  changedAt: string | null; doneAt: string | null; autoDone: boolean; actualBasis: string | null; blockFor: number | null;
};
export type TaskInput = { title: string; type: TaskType; kind: Kind | null; courseId: string | null; dueAt: string; startAt: string | null; userHours: number | null };
export type Todo = { task: Task; reason: string; estimate: { hours: number; records: number; basis: string }; remainingHours: number; startBy: string; partialMinutes: number };
export type Verdict = 'POSTPONE' | 'PARTIAL' | 'DO_TODAY';
export type Line = { role: Role; text: string };
export type TrialFacts = { verdict: Verdict; minutes: number; remainingHours: number; freeToday: number; freeLater: number; fatigue: boolean };
export type TrialField = 'freeTodayHours' | 'freeLaterHours' | 'remainingHours' | 'fatigue';
/** hours·before 의 단위는 시간(0.5 = 30분). fatigue(컨디션 반영)만 0·1 표시값이다. quote 는 내가 쓴 말이고, 직접 골랐으면 null. */
export type TrialChange = { field: TrialField; label: string; hours: number; before: number; quote: string | null };
export type TrialProposal = { proposalId: string; changes: TrialChange[] };
export type TrialMessage = { messageId: string; role: Role | 'USER'; text: string };
export type TrialSession = {
  trialId: string; taskId: number; revision: number; verdict: Verdict; minutes: number; facts: TrialFacts; messages: TrialMessage[]; lines: Line[];
  pendingTarget: TrialField | null; proposal: TrialProposal | null; fallback: boolean;
};
export type TrialReply = {
  status: 'NEEDS_CLARIFICATION' | 'READY_FOR_REVIEW' | 'NO_CHANGE'; speaker: Role; message: string; pendingTarget: TrialField | null;
  proposal: TrialProposal | null; revision: number; fallback: boolean;
};
export type TrialRevised = {
  trialId: string; revision: number; verdict: Verdict; minutes: number; verdictChanged: boolean; previousVerdict: Verdict; previousMinutes: number;
  facts: TrialFacts; lines: Line[]; fallback: boolean;
};
export type Future = { facts: { week: number; weeksLeft: number; hours: number; arrived: boolean } | null; text: string | null };
export type Semester = { forecast: Forecast; lines: string[]; ending: string };
export type Briefing = { lines: string[]; facts: { urgency: 'CALM' | 'FIRM' | 'URGENT'; persona: Persona } };
export type CommitteeEvent =
  | { type: 'topic'; courseId: string; name: string; must: boolean }
  | ({ type: 'speech' } & Line)
  | { type: 'checks'; items: string[] }
  | ({ type: 'place'; section: Placed } & Line)
  | { type: 'done'; result: GenerateResult }
  | { type: 'blocked'; reasons: string[] }
  | { type: 'reset' };

export type Mode = { mode: 'DEMO' | 'REAL'; semester: string; lastSyncAt: string | null; syncError: string | null; loginRequired: boolean };
/** 포털에서 받은 학적. classicReading 은 고전독서 인증여부. */
export type Student = { name: string | null; department: string | null; year: number | null; entryYear: number | null; status: string | null; classicReading: string | null };
export type CollectState = 'NONE' | 'RUNNING' | 'DONE' | 'FAILED';
export type SyncResult = { imported: number; removed: number; courses: number; syncedAt: string };
export type AiStatus = { provider: 'MOCK' | 'CLAUDE' | 'OFF'; model: string | null; calls: number; callLimit: number; estimatedCostUsd: number; spentUsd: number | null; budgetUsd: number };
export type CommitteeRun = { events: CommitteeEvent[]; next: number; finished: boolean; ai: boolean };
export type TakenCourse = { courseId: string; name: string; credits: number; category: string };
export type SyllabusDraft = { sample: boolean; items: SyllabusItem[]; warnings: string[]; source?: 'SCHOOL' };
/** 학교에서 분반의 강의계획서를 받아 둔 상태. */
export type SyllabusStatus = 'FETCHED' | 'NOT_FOUND' | 'FAILED' | 'UNSUPPORTED' | 'NONE';
export type SyllabusStatuses = Record<string, SyllabusStatus>;
/** 시간표에 넣은 분반의 강의계획서를 서버가 자동으로 읽는 상태. */
export type ReadStates = Record<string, 'READING' | 'DONE' | 'NOT_FOUND' | 'FAILED'>;
/** code 는 서버가 준 오류 코드. */
export class ApiError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}
export type TranscriptDraft = { sample: boolean; courses: (TakenCourse & { matched: boolean })[]; totalCredits: number; warnings: string[] };
/** 올릴 파일. 웹은 file, 휴대폰은 uri 로 보낸다. */
export type UploadFile = { uri: string; name: string; type: string; size?: number; file?: Blob };
export type UploadInput = { files: UploadFile[]; text: string };


// --- 화면 흐름 v2 ---
export type Feed = { key: string; label: string; count: number; done: boolean };
export type Onboarding = { connected: boolean; connectedAt: string | null; sources: Feed[]; student: Student | null };
export type Alert = 'DEADLINE' | 'NOTICE' | 'LAST_CHANCE';
export type CallSettings = { enabled: boolean; alerts: Alert[]; from: string; until: string; skipDuringClass: boolean };
export type PendingCall = { ring: boolean; key: string | null; alert: Alert | null; taskId: number | null; title: string | null; reason: string | null };
export type Compare = { taskId: number; title: string; classHours: number; records: number; basis: string; myRatio: number | null; myRecords: number; myHours: number; remainingHours: number; freeHours: number; missChance: number };
export type Block = { start: string; end: string };
export type BlockChoice = 'TONIGHT' | Verdict;
export type Condition = { key: string; label: string; on: boolean; basis: string };
export type Inferred = { conditions: Condition[]; profile: Profile };
export type WeekCompare = { week: number; predicted: number; actual: number | null };
export type SemesterRecap = { semester: string; done: number; total: number; autoDone: number; busiest: WeekCompare | null; ratio: number | null; ratioRecords: number;
  mostPostponed: string | null; mostPostponedCount: number; trials: number; leadDays: number | null; type: string | null; next: string[] };

// Expo Go 에서는 개발 서버를 띄운 컴퓨터의 주소를 그대로 쓴다.
const host = Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${host}:8080`;

/** 수강 계획을 세우는 학기. null 이면 서버가 정한 학기다. 수강 계획 화면의 요청에만 붙이고, 캘린더와 할 일은 늘 서버가 정한 학기를 쓴다. */
let term: string | null = null;
export const planTerm = { get: () => term, set: (next: string | null) => { term = next; } };
const forTerm = (): Record<string, string> => (term ? { 'X-Semester': term } : {});
const plan = <T,>(method: string, path: string, body?: unknown) => api<T>(method, path, body, forTerm());

async function api<T>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<T> {
  const sent = session.token();
  let res: Response;
  try {
    res = await fetch(API_URL + '/api/v1' + path, { method, headers: { 'Content-Type': 'application/json', ...auth(sent), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error(OFFLINE);
  }
  const text = await res.text();
  if (!res.ok) {
    let reply: any = null;
    try { reply = JSON.parse(text); } catch { /* JSON 이 아닌 오류 화면 */ }
    expired(reply?.code, sent);
    throw new ApiError(reply?.message ?? '요청을 처리하지 못했어요.', reply?.code);
  }
  return (text ? JSON.parse(text) : null) as T;
}

const auth = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});
/** 늦게 온 옛 토큰의 401 이 새 로그인을 지우지 않게, 보낸 토큰이 지금 것일 때만 끝낸다. */
const expired = (code: string | undefined, sent: string | null) => { if (code === 'LOGIN_REQUIRED' && sent && sent === session.token()) session.end(); };

/** 비밀번호를 암호화하지 않고 인터넷으로 보내지 않는다. 이 컴퓨터와 같은 와이파이의 개발 서버만 http 를 허용한다. */
const safe = /^https:/.test(API_URL) || /^http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(API_URL);

const OFFLINE = '서버에 연결하지 못했어요. 서버가 켜져 있고 같은 와이파이인지 확인해 주세요.';

/** AI가 문서를 읽는 데 3분까지 걸린다(서버가 90초씩 두 번까지 시도한다). fetch 는 휴대폰에서 1분이면 끊기므로 XMLHttpRequest 로 보낸다. */
function upload<T>(path: string, input: UploadInput, signal: AbortSignal, fields: Record<string, string> = {}): Promise<T> {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  input.files.forEach((f) => {
    if (f.file) form.append('files', f.file, f.name);
    else form.append('files', { uri: f.uri, name: f.name, type: f.type } as unknown as Blob);
  });
  if (input.text.trim()) form.append('text', input.text.trim());
  return post<T>(path, form, signal, 200_000, '읽는 데 너무 오래 걸려요. 파일을 나눠 올리거나 글을 붙여 넣어 주세요.', '파일을 읽지 못했어요.');
}

/** body 가 글이면 JSON 으로, FormData 면 브라우저가 정한 형식으로 보낸다. */
function post<T>(path: string, body: FormData | string, signal: AbortSignal, timeout: number, timedOut: string, failed: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', API_URL + '/api/v1' + path);
    if (typeof body === 'string') xhr.setRequestHeader('Content-Type', 'application/json');
    const sent = session.token();
    Object.entries({ ...auth(sent), ...forTerm() }).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.timeout = timeout;
    xhr.onload = () => {
      let reply: any = null;
      try { reply = JSON.parse(xhr.responseText); } catch { /* JSON 이 아닌 오류 화면 */ }
      if (xhr.status >= 200 && xhr.status < 300 && reply) resolve(reply as T);
      else { expired(reply?.code, sent); reject(new ApiError(reply?.message ?? failed, reply?.code)); }
    };
    xhr.onerror = () => reject(new Error(OFFLINE));
    xhr.ontimeout = () => reject(new Error(timedOut));
    signal.addEventListener('abort', () => xhr.abort());
    xhr.send(body);
  });
}

export const Api = {
  mode: () => api<Mode>('GET', '/mode'),
  /** 학번과 비밀번호는 이 요청에만 쓴다. */
  login: async (studentId: string, password: string) => {
    if (!safe) throw new Error('안전하지 않은 주소(http)라서 비밀번호를 보내지 않았어요. 서버를 https 로 열어 주세요.');
    return api<{ token: string; student: Student }>('POST', '/auth/login', { studentId, password });
  },
  collectProgress: () => api<{ ecampus: CollectState; library: CollectState; courses?: CollectState | null }>('GET', '/auth/progress'),
  logout: () => api<void>('POST', '/auth/logout'),
  sync: () => api<SyncResult>('POST', '/sync'),
  aiStatus: () => api<AiStatus>('GET', '/ai/status'),
  extractSyllabus: (sectionId: string, input: UploadInput, signal: AbortSignal) => upload<SyllabusDraft>('/extract/syllabus', input, signal, { sectionId }),
  /** 학교 서버에서 받아 AI가 읽는다. backend 최악 시간(받기 65초 + PDF 전달 40초 + AI 100초)보다 길게 4분 기다린다. */
  extractSchoolSyllabus: (sectionId: string, signal: AbortSignal) =>
    post<SyllabusDraft>('/extract/syllabus/school', JSON.stringify({ sectionId }), signal, 240_000, '읽는 데 너무 오래 걸려요. 잠시 뒤 다시 불러오거나 파일을 올려 주세요.', '학교 강의계획서를 불러오지 못했어요.'),
  readSyllabi: (sectionIds: string[]) => plan<{ items: ReadStates }>('POST', '/syllabi/read', { sectionIds }),
  syllabusStatus: () => plan<{ items: SyllabusStatuses }>('GET', '/syllabi/status'),
  extractTranscript: (input: UploadInput, signal: AbortSignal) => upload<TranscriptDraft>('/extract/transcript', input, signal),
  saveTranscript: (courses: TakenCourse[]) => api<Profile>('PUT', '/import/transcript', { courses }),
  clock: () => api<{ now: string }>('GET', '/clock'),
  catalog: () => api<Catalog>('GET', '/catalog'),
  /** 고를 수 있는 학기. 첫째가 서버가 정한 학기다. */
  planTerms: () => api<Catalog['semester'][]>('GET', '/timetables/terms'),
  planCatalog: () => plan<Catalog>('GET', '/catalog'),
  profile: () => api<Profile>('GET', '/profile'),
  saveProfile: (p: Profile) => api<Profile>('PUT', '/profile', p),
  /** 이수 과목을 고치지 않은 저장. 화면을 연 뒤에 학교에서 들어온 이수 과목을 옛값으로 지우지 않는다. */
  savePreferences: async (p: Profile) => {
    const { completedCourses, otherCredits } = await api<Profile>('GET', '/profile');
    return api<Profile>('PUT', '/profile', { ...p, completedCourses, otherCredits });
  },
  graduation: () => plan<Graduation>('GET', '/graduation'),
  swaps: (sectionIds: string[]) => plan<SwapResult>('POST', '/timetables/swaps', { sectionIds }),
  confirm: (sectionIds: string[]) => plan<{ sections: Placed[]; forecast: Forecast }>('POST', '/timetables/confirm', { sectionIds }),
  current: () => api<{ sections: Placed[]; forecast: Forecast | null }>('GET', '/timetables/current'),
  planCurrent: () => plan<{ sections: Placed[]; forecast: Forecast | null }>('GET', '/timetables/current'),
  saveSyllabus: (sectionId: string, items: SyllabusItem[]) => plan<Section>('PUT', `/import/syllabi/${sectionId}`, items),
  tasks: () => api<Task[]>('GET', '/tasks'),
  today: () => api<Todo[]>('GET', '/today'),
  addTask: (t: TaskInput) => api<Task>('POST', '/tasks', t),
  editTask: (id: number, t: TaskInput) => api<Task>('PUT', `/tasks/${id}`, t),
  deleteTask: (id: number) => api<void>('DELETE', `/tasks/${id}`),
  complete: (id: number, hours: number | null) => api<Task>('POST', `/tasks/${id}/complete`, { hours }),
  reopen: (id: number) => api<Task>('POST', `/tasks/${id}/reopen`),
  /** trialId 가 있으면 그 재판에서 다시 나온 판결의 분량을 쓴다. */
  postpone: (id: number, choice: Verdict, trialId?: string) => api<Task>('POST', `/tasks/${id}/postpone`, { choice, trialId }),
  partialDone: (id: number) => api<Task>('POST', `/tasks/${id}/partial-done`),
  moveToday: (today: string) => api<{ now: string }>('PUT', '/demo/today', { today }),
  reset: () => api<{ now: string }>('POST', '/demo/reset'),
  openTrial: (taskId: number) => api<TrialSession>('POST', `/tasks/${taskId}/trial-sessions`),
  getTrial: (trialId: string) => api<TrialSession>('GET', `/trial-sessions/${trialId}`),
  /** 의견을 쓰거나(text) 시간을 직접 고른다(manual). 실패하면 같은 messageId 로 다시 보낸다. */
  sayTrial: (trialId: string, body: { messageId: string; baseRevision: number; text?: string; manual?: { field: TrialField; hours: number } }) =>
    api<TrialReply>('POST', `/trial-sessions/${trialId}/messages`, body),
  confirmTrial: (trialId: string, body: { proposalId: string; baseRevision: number; requestId: string }) => api<TrialRevised>('POST', `/trial-sessions/${trialId}/confirm`, body),
  futureSelf: () => api<Future>('GET', '/future-self'),
  futureSelfFor: (sectionIds: string[]) => plan<Future>('POST', '/future-self', { sectionIds }),
  semester: (sectionIds: string[]) => plan<Semester>('POST', '/semester', { sectionIds }),
  briefing: () => api<Briefing>('GET', '/briefing'),
  startCommittee: (profile: Profile, pinned: string[], excludedCourses: string[]) => plan<{ id: string }>('POST', '/committee/runs', { profile, pinned, excludedCourses }),
  committeeRun: (id: string, after: number) => api<CommitteeRun>('GET', `/committee/runs/${id}?after=${after}`),
  onboarding: () => api<Onboarding>('GET', '/onboarding'),
  connect: () => api<Onboarding>('POST', '/onboarding/connect'),
  callSettings: () => api<CallSettings>('GET', '/call/settings'),
  saveCallSettings: (c: CallSettings) => api<CallSettings>('PUT', '/call/settings', c),
  pendingCall: () => api<PendingCall>('GET', '/call/pending'),
  callMade: (key: string) => api<void>('POST', '/call/made', { key }),
  compare: (id: number) => api<Compare>('GET', `/tasks/${id}/compare`),
  correctActual: (id: number, hours: number) => api<Task>('PUT', `/tasks/${id}/actual`, { hours }),
  suggestBlocks: (id: number, choice: BlockChoice, trialId?: string) => api<Block[]>('GET', `/tasks/${id}/blocks/suggest?choice=${choice}${trialId ? `&trialId=${trialId}` : ''}`),
  addBlocks: (id: number, blocks: Block[]) => api<Task[]>('POST', `/tasks/${id}/blocks`, blocks),
  inferred: () => api<Inferred>('GET', '/profile/inferred'),
  semesterRecap: () => api<SemesterRecap>('GET', '/recap/semester'),
};
