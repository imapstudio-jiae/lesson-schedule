// ── 👤 학생 카드 · 기본 명단과 공용 도우미 ──
// feeDefaults.js 의 ROSTER(14명 명단)를 바탕으로, 실제 연락처까지 채운 학생 카드 기본값.
// 저장 키: Supabase studio_schedule 의 students_v1 (localStorage 에는 보조 백업만 둔다)
// 악기/과목은 수업 기록에서 확인되는 학생만 적고, 확인되지 않은 학생은 '기타'로 둔다.

export const STUDENTS_KEY = 'students_v1';
export const STUDENTS_LOCAL_KEY = 'music_studio_students_v1';

export const STUDENT_STATUSES = [
  { key: 'active', label: '수강 중', desc: '지금 레슨 중' },
  { key: 'paused', label: '휴원', desc: '잠시 쉬는 중' },
  { key: 'trial', label: '상담/체험', desc: '상담·체험 단계' }
];

export function studentStatusMeta(status) {
  return STUDENT_STATUSES.find((s) => s.key === status) || STUDENT_STATUSES[0];
}

export const STUDENT_FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'active', label: '수강 중' },
  { key: 'paused', label: '휴원' },
  { key: 'trial', label: '상담/체험' }
];

const nf = new Intl.NumberFormat('ko-KR');
export function formatWon(n) {
  return `${nf.format(Math.round(Number(n) || 0))}원`;
}

// 수업 형태(LESSON_TYPES)에서 학생 카드의 수업 시간 구분만 뽑는다
export function formFromLessonType(type) {
  const t = String(type || '');
  if (t.includes('40분')) return '40분';
  if (t.includes('30분')) return '30분';
  if (t.includes('예약')) return '예약제';
  return '1시간';
}

// 학생 카드 → 시간표 카드에 넣을 수업 형태
export function lessonTypeOfStudent(student) {
  if (student?.lessonType) return student.lessonType;
  const form = student?.form || '1시간';
  return form === '예약제' ? '성인 그룹 레슨' : `${form} 정규 레슨`;
}

function makeDefaultList() {
  return [
    {
      id: 'student-1',
      name: '김재용',
      status: 'active',
      subject: '통기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '화',
      time: '14:00',
      schedule: '화 14:00 · 토 15:10 (성인 앙상블)',
      fee: 160000,
      phone: '010-8843-8235',
      parentPhone: '',
      parentLabel: '모',
      memo: '교재4권(바람의 시, 시바의 여왕, 네버엔딩 스토리, 황혼) · 토 15:10 성인 앙상블 포함',
      registeredAt: '2024-05-16'
    },
    {
      id: 'student-2',
      name: '김준오',
      status: 'active',
      subject: '기타',
      form: '40분',
      lessonType: '40분 정규 레슨',
      freq: '주 2회',
      day: '목',
      time: '16:30',
      schedule: '목 16:30 · 토 13:00 (학생 합주)',
      fee: 210000,
      phone: '010-3284-9392',
      parentPhone: '010-3280-9392',
      parentLabel: '부',
      memo: '교재2권 스모크 온더 워터 · 토 13:00 학생 합주 포함',
      registeredAt: '2025-07-01'
    },
    {
      id: 'student-3',
      name: '박준희',
      status: 'active',
      subject: '통기타',
      form: '40분',
      lessonType: '40분 정규 레슨',
      freq: '주 2회',
      day: '수',
      time: '15:30',
      schedule: '수 15:30 · 토 13:00 (학생 합주)',
      fee: 210000,
      phone: '010-4009-0206',
      parentPhone: '010-5353-0206',
      parentLabel: '모',
      memo: '교재2권 · 토 13:00 학생 합주 포함',
      registeredAt: '2025-08-27'
    },
    {
      id: 'student-4',
      name: '윤하준',
      status: 'active',
      subject: '일렉기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 2회',
      day: '화',
      time: '16:30',
      schedule: '화 16:30 · 금 19:30',
      fee: 260000,
      phone: '010-5154-0716',
      parentPhone: '010-9699-0716',
      parentLabel: '모',
      memo: '교회 반주곡 위주 · 유튜브 악보 병행',
      registeredAt: '2026-02-25'
    },
    {
      id: 'student-5',
      name: '황용하',
      status: 'active',
      subject: '통기타',
      form: '40분',
      lessonType: '40분 정규 레슨',
      freq: '주 2회',
      day: '화',
      time: '16:30',
      schedule: '화 16:30 · 토 14:00',
      fee: 210000,
      phone: '010-7721-6738',
      parentPhone: '',
      parentLabel: '모',
      memo: '교재1권 찬송가 반주',
      registeredAt: '2026-05-06'
    },
    {
      id: 'student-6',
      name: '최수연',
      status: 'active',
      subject: '통기타',
      form: '1시간',
      lessonType: '성인 그룹 레슨',
      freq: '예약제 · 비고정',
      day: '수',
      time: '16:00',
      schedule: '수 16:00 (예약) · 토 15:10 (성인 앙상블)',
      fee: 160000,
      phone: '010-9916-5778',
      parentPhone: '',
      parentLabel: '모',
      memo: '곽진언 「일종의 고백」 · 성인 앙상블 포함 · 4회권 차감',
      registeredAt: '2024-10-17'
    },
    {
      id: 'student-7',
      name: '최성현',
      status: 'active',
      subject: '드럼',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '목',
      time: '15:30',
      schedule: '목 15:30 · 토 13:00 (학생 합주)',
      fee: 160000,
      phone: '010-4175-4063',
      parentPhone: '010-4152-4063',
      parentLabel: '모',
      memo: '링링 / 검정치마 · 솔로 공연 예정곡 · 학생 합주 포함',
      registeredAt: '2024-02-01'
    },
    {
      id: 'student-8',
      name: '박채린',
      status: 'active',
      subject: '기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '목',
      time: '15:30',
      schedule: '목 15:30 · 토 13:00 (학생 합주)',
      fee: 160000,
      phone: '010-5541-4806',
      parentPhone: '010-2227-7875',
      parentLabel: '부',
      memo: '합주곡 연습 위주 · 교재 병행 · 학생 합주 포함',
      registeredAt: '2025-11-28'
    },
    {
      id: 'student-9',
      name: '이안',
      status: 'active',
      subject: '일렉기타',
      form: '40분',
      lessonType: '40분 정규 레슨',
      freq: '주 2회',
      day: '목',
      time: '16:00',
      schedule: '목 16:00 · 토 13:00 (학생 합주)',
      fee: 210000,
      phone: '010-5542-1598',
      parentPhone: '010-3323-5719',
      parentLabel: '모',
      memo: '개인 희망곡 · 토 13:00 학생 합주 포함',
      registeredAt: '2025-01-11'
    },
    {
      id: 'student-10',
      name: '박은정',
      status: 'active',
      subject: '통기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '보강 · 성인 앙상블',
      day: '목',
      time: '18:30',
      schedule: '목 18:30 (보강) · 토 15:10 (성인 앙상블)',
      fee: 160000,
      phone: '010-8749-4607',
      parentPhone: '',
      parentLabel: '모',
      memo: '반주 「사랑밖에 난 몰라」 · 교재는 6월부터 휴지 중 · 성인 앙상블 포함',
      registeredAt: '2022-08-09'
    },
    {
      id: 'student-11',
      name: '신서정',
      status: 'active',
      subject: '기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '토',
      time: '11:00',
      schedule: '토 11:00',
      fee: 160000,
      phone: '010-6365-1374',
      parentPhone: '',
      parentLabel: '모',
      memo: '11월 결석분 보강 예정',
      registeredAt: '2026-08-22'
    },
    {
      id: 'student-12',
      name: '박서현',
      status: 'paused',
      subject: '기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '토',
      time: '12:00',
      schedule: '토 12:00',
      fee: 160000,
      phone: '010-3967-2651',
      parentPhone: '010-3967-2464',
      parentLabel: '모',
      memo: '엄지손가락 부상으로 휴원 · 손가락 회복 후 복귀 예정',
      registeredAt: '2026-01-08'
    },
    {
      id: 'student-13',
      name: '정유나',
      status: 'active',
      subject: '베이스기타',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '토',
      time: '13:00',
      schedule: '토 13:00 (학생 합주)',
      fee: 160000,
      phone: '',
      parentPhone: '010-3003-3237',
      parentLabel: '모',
      memo: '학생 합주 포함 · 1시간 정규 160,000원',
      registeredAt: '2025-11-06'
    },
    {
      id: 'student-14',
      name: '한수연',
      status: 'active',
      subject: '드럼',
      form: '1시간',
      lessonType: '1시간 정규 레슨',
      freq: '정규 주 1회',
      day: '토',
      time: '13:00',
      schedule: '토 13:00 (학생 합주)',
      fee: 150000,
      phone: '010-9702-8408',
      parentPhone: '010-2274-8408',
      parentLabel: '모',
      memo: '1만 원 할인(1시간 정규 160,000원 기준) · 토 13:00 합주 멤버',
      registeredAt: '2022-12-15'
    }
  ];
}

// 매번 새 배열을 준다 (기본값을 화면에서 고쳐도 원본이 오염되지 않도록)
export function defaultStudents() {
  return makeDefaultList().map((s) => ({ ...s }));
}

function cleanText(value) {
  return typeof value === 'string' ? value : '';
}

// 저장된 데이터(배열 또는 { students: [...] })를 화면에서 쓸 수 있는 형태로 맞춘다
export function normalizeStudentsData(raw) {
  const list = Array.isArray(raw)
    ? raw
    : raw && Array.isArray(raw.students)
      ? raw.students
      : null;
  if (!list) return null;

  return list
    .filter((s) => s && typeof s === 'object')
    .map((s, i) => {
      const status = ['active', 'paused', 'trial'].includes(s.status) ? s.status : 'active';
      const form = cleanText(s.form) || formFromLessonType(s.lessonType);
      return {
        id: cleanText(s.id) || `student-${i + 1}`,
        name: cleanText(s.name),
        status,
        subject: cleanText(s.subject),
        form,
        lessonType: cleanText(s.lessonType) || (form === '예약제' ? '성인 그룹 레슨' : `${form} 정규 레슨`),
        freq: cleanText(s.freq),
        day: cleanText(s.day),
        time: cleanText(s.time),
        schedule: cleanText(s.schedule),
        fee: Number(s.fee) || 0,
        phone: cleanText(s.phone),
        parentPhone: cleanText(s.parentPhone),
        parentLabel: cleanText(s.parentLabel) || '모',
        memo: cleanText(s.memo),
        registeredAt: cleanText(s.registeredAt),
        createdAt: Number(s.createdAt) || 0
      };
    })
    .filter((s) => s.name);
}

export function studentsPayload(list) {
  return { version: 1, students: list, updatedAt: Date.now() };
}

export function loadLocalStudents() {
  try {
    const raw = localStorage.getItem(STUDENTS_LOCAL_KEY);
    if (!raw) return null;
    return normalizeStudentsData(JSON.parse(raw));
  } catch (e) {
    return null;
  }
}

export function saveLocalStudents(list) {
  try {
    localStorage.setItem(STUDENTS_LOCAL_KEY, JSON.stringify(studentsPayload(list)));
  } catch (e) {
    // 저장 공간 문제는 조용히 넘어간다 (클라우드 저장은 따로 한다)
  }
}

export function todayStamp() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatDateLabel(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  return `${m[1]}.${m[2]}.${m[3]}`;
}

// ── 첫 레슨 경력 표시 ──
// registeredAt(YYYY-MM-DD)부터 오늘(KST)까지 지난 개월 수로 '○년 ○개월 차'를 만든다.
// 달이 바뀌면 화면을 열 때마다 자동으로 한 달씩 올라간다.
export const TENURE_UPCOMING = '첫 수업 예정';

// 오늘 날짜를 KST 기준 연·월·일로 본다 (해외에서 열어도 한국 날짜로 계산)
function kstYmd(date) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const get = (type) => Number((parts.find((p) => p.type === type) || {}).value) || 0;
    return { y: get('year'), m: get('month'), d: get('day') };
  } catch (e) {
    return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
  }
}

// '2022-08-09' + 오늘 → '4년 5개월 차' / '6개월 차' / '첫 수업 예정'
export function formatLessonTenure(registeredAt, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(registeredAt || ''));
  if (!m) return '';
  const startY = Number(m[1]);
  const startM = Number(m[2]);
  const startD = Number(m[3]);

  const today = kstYmd(now);

  // 시작일이 오늘보다 미래면 '첫 수업 예정' (오늘이 첫 수업이면 1개월 차부터)
  const startNum = startY * 10000 + startM * 100 + startD;
  const todayNum = today.y * 10000 + today.m * 100 + today.d;
  if (todayNum < startNum) return TENURE_UPCOMING;

  const elapsed =
    (today.y - startY) * 12 + (today.m - startM) - (today.d < startD ? 1 : 0);
  const nthMonth = Math.max(0, elapsed) + 1;

  if (nthMonth < 12) return `${nthMonth}개월 차`;

  const years = Math.floor(nthMonth / 12);
  const months = nthMonth % 12;
  return months === 0 ? `${years}년 차` : `${years}년 ${months}개월 차`;
}

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

// 문의(홈페이지 상담 신청)와 학생 카드를 이어 준다 — 전화번호 숫자 또는 이름이 같으면 같은 사람
export function findStudentForInquiry(students, row) {
  if (!Array.isArray(students) || !row) return null;
  const name = String(row.name || '').trim();
  const phone = digitsOnly(row.phone);

  if (name) {
    const byName = students.find((s) => s.name && s.name.trim() === name);
    if (byName) return byName;
  }
  if (phone.length >= 9) {
    const byPhone = students.find((s) => {
      const a = digitsOnly(s.phone);
      const b = digitsOnly(s.parentPhone);
      return (a.length >= 9 && (a === phone || a.endsWith(phone.slice(-8)))) ||
        (b.length >= 9 && (b === phone || b.endsWith(phone.slice(-8))));
    });
    if (byPhone) return byPhone;
  }
  return null;
}

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

// 문의의 희망 날짜(YYYY-MM-DD)를 '12월 5일 (토)'로
export function inquiryHopeText(row) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(row?.date || ''));
  if (!m) return '희망 일시 미정';
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const weekday = DAY_LABELS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${mo}월 ${d}일 (${weekday})`;
}

// 희망 날짜의 요일 → 시간표 요일 키 (일요일은 시간표에 없어 월요일로 둔다)
export function inquiryDayKey(row) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(row?.date || ''));
  if (!m) return 'mon';
  const idx = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
  return ['mon', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][idx];
}

// 문의 유형에서 악기/과목 추측 — 확인되지 않으면 빈 값으로 두고 화면에서 고르게 한다
export function subjectFromInquiry(row) {
  const text = `${row?.type || ''} ${row?.mainType || ''} ${row?.subType || ''} ${row?.notes || ''}`;
  if (/드럼/.test(text)) return '드럼';
  if (/베이스/.test(text)) return '베이스기타';
  if (/일렉/.test(text)) return '일렉기타';
  if (/클래식/.test(text)) return '클래식기타';
  if (/통기타|어쿠스틱|기타/.test(text)) return '통기타';
  return '';
}

// 문의 한 건 → 학생 카드 초안 (이름·연락처·과목·첫 메모 자동 채움)
export function studentDraftFromInquiry(row) {
  const hope = inquiryHopeText(row);
  const time = row?.time ? ` ${row.time}` : '';
  const parts = [`${hope}${time} 희망`];
  if (row?.contactMethod) parts.push(`${row.contactMethod} 연락`);
  if (row?.notes) parts.push(row.notes);

  return {
    name: row?.name || '',
    phone: row?.phone || '',
    subject: subjectFromInquiry(row),
    memo: parts.join(' · '),
    day: inquiryDayKey(row),
    time: row?.time || '15:00'
  };
}
