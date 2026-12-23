import type { Role, TaskType, Kind } from './api';

/** CampuStar UI(Figma) 색. 어두운 보라 배경 위에 반투명 패널을 올린다. */
export const C = {
  bg: '#0D0B18', bgEnd: '#443A7E', card: 'rgba(217,217,217,0.2)', field: 'rgba(203,172,255,0.2)', badge: 'rgba(172,122,255,0.2)', edge: 'rgba(255,255,255,0.3)', inset: 'rgba(255,255,255,0.1)', sheet: '#2E2756', bar: 'rgba(92,85,135,0.985)',
  ink: '#FFFBF1', sub: '#DAD6E8', line: 'rgba(255,255,255,0.24)', white: '#FFFBF1',
  main: '#AC7AFF', gold: '#FFE29B', pink: '#FF9FCE', cream: '#FFFBF1', dark: '#211B3F', darkSub: '#6B7280', faint: '#ADB5BD', done: '#A0A0A0', deep: '#443A7E', text: '#1F2328',
  call: '#FFE29B', callSoft: 'rgba(255,226,155,0.18)', accept: '#52E7BA', reject: '#E73268', quiet: '#5D5490',
  storm: '#E0CCFF', stormSoft: 'rgba(172,122,255,0.3)', danger: '#FFB9CC', dangerSoft: 'rgba(255,90,130,0.24)', warn: '#FFE29B', warnSoft: 'rgba(255,226,155,0.18)',
  classBlock: '#FFF3BF', workBlock: '#CBACFF', eventBlock: '#FF9FCE',
};
/** 화면 전체 배경. 아래로 갈수록 밝은 보라가 된다. */
export const SKY = { backgroundColor: C.bg, backgroundImage: `linear-gradient(180deg, ${C.bg} 0%, ${C.bgEnd} 100%)` };
/** Figma 유리 효과. 왼쪽 위와 오른쪽 아래 테두리만 밝다. */
export const GLASS = { boxShadow: 'inset 1px 1px 1px rgba(255,255,255,0.42), inset -1px -1px 1px rgba(255,255,255,0.3)' };
/** 수강 계획 화면의 어두운 유리 패널. 배경이 비치고 테두리만 밝다. */
export const PANEL = { backgroundColor: 'rgba(13,11,24,0.22)', borderRadius: 29, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', boxShadow: `${GLASS.boxShadow}, 0 4px 14px rgba(0,0,0,0.22)` };
/** 과목마다 다른 색. 글자는 모두 어두운 색(dark)으로 올린다. */
export const COURSE_COLORS = ['#FFF0BE', '#C49FFF', '#FF9FCE', '#A9D8FF', '#B5EBCF', '#FFC9A3', '#E3DAFF', '#F2E27A'];

export const ROLES: Record<Role, { name: string; face: string; color: string; soft: string }> = {
  GRAD: { name: '졸업 AI', face: '🎓', color: '#FFE29B', soft: 'rgba(255,226,155,0.14)' },
  LIFE: { name: '워라밸 AI', face: '😴', color: '#A6EBCB', soft: 'rgba(166,235,203,0.14)' },
  GRADE: { name: '학점 AI', face: '📈', color: '#FFB5D9', soft: 'rgba(255,159,206,0.16)' },
  HOST: { name: '일정이', face: '📞', color: '#FFFBF1', soft: 'rgba(255,255,255,0.1)' },
  DEFENSE: { name: '변호인 AI', face: '🧑‍⚖️', color: '#A6EBCB', soft: 'rgba(166,235,203,0.14)' },
  PROSECUTOR: { name: '검사 AI', face: '🔥', color: '#FFB9CC', soft: 'rgba(255,90,130,0.2)' },
  JUDGE: { name: '판사 AI', face: '⚖️', color: '#FFE29B', soft: 'rgba(172,122,255,0.3)' },
};
export const TYPE_NAME: Record<TaskType, string> = { ASSIGNMENT: '과제', EXAM: '시험', LECTURE: '온라인 강의', BOOK: '도서', NOTICE: '공지', EVENT: '약속' };
/** 점 색. 학교에서 정해진 일은 노랑, 내가 할 작업은 보라, 개인 일정은 분홍. */
export const TYPE_COLOR: Record<TaskType, string> = { ASSIGNMENT: '#AC7AFF', EXAM: '#FFE29B', LECTURE: '#FFE29B', BOOK: '#A9D8FF', NOTICE: '#DAD6E8', EVENT: '#FF9FCE' };
export const KIND_NAME: Record<Kind, string> = { REPORT: '보고서', CODING: '코딩', TEAM: '팀 프로젝트', QUIZ: '퀴즈', EXAM: '시험', PRESENTATION: '발표' };
export const CATEGORY_NAME: Record<string, string> = { MAJOR_REQ: '전공필수', MAJOR_ELEC: '전공선택', MAJOR_BASIC: '전공기초', GEN_REQ: '교양필수', GEN_BAL: '균형교양', GEN_BASIC: '기초필수', GEN_ELEC: '교양선택', ETC: '기타' };
export const DAYS = ['', '월', '화', '수', '목', '금', '토', '일'];

export const pad = (n: number) => String(n).padStart(2, '0');
/** 서버가 준 '2027-04-28T23:59' 형식을 시간대 변환 없이 그대로 읽는다. */
export const dateOf = (iso: string) => iso.slice(0, 10);
export const timeOf = (iso: string) => iso.slice(11, 16);
export const parseDate = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day); };
export const toDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d: string, n: number) => { const x = parseDate(d); x.setDate(x.getDate() + n); return toDate(x); };
export const weekday = (d: string) => parseDate(d).getDay() || 7;
export const shortDate = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일 (${DAYS[weekday(d)]})`;
export const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && toDate(parseDate(d)) === d;
export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
