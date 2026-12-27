// ── 레슨비 정산 · 월별 기본값 (구글 시트 「레슨비」 14명 명단 + 실제 단가) ──
// 1시간 정규(주 1회) 160,000 / 40분 주 2회 210,000 / 1시간 주 2회 260,000
// 한수연 150,000 (1만 원 할인) → 합계 2,530,000원 · 전원 미확인

export const RATE_STANDARD = { h1: 160000, m40: 210000, h2: 260000 };
export const DEFAULT_RATIO = 60; // 지애님 배분 비율(%)
export const DEFAULT_HOME_FEE = 100000; // 홈페이지 운영 관리비
export const DEFAULT_MANAGE_UNIT = 10000; // 학생 1명당 관리비
export const DEFAULT_SESSION_GOAL = 4; // 횟수 차감(4회권) 기본 목표 회차
export const MAX_ENSEMBLE_COUNT = 8; // 한 달 인웅쌤 합주 참여 횟수 상한

// ── 회당 단가 기준 ──
// 월 레슨비를 그 달 수업 횟수로 나눈 값이 합주 1회 금액이 된다.
//   주 1회(월 4회) : 160,000 ÷ 4 = 40,000 / 150,000 ÷ 4 = 37,500
//   주 2회(월 8회) : 210,000 ÷ 8 = 26,250 / 260,000 ÷ 8 = 32,500
// 단가가 정해진 금액과 같으면 그 기준(÷4·÷8)을 먼저 쓰고, 그 밖의 금액은 수업 주기로 정한다.
const RATE_SESSION_DIVISOR = { 150000: 4, 160000: 4, 210000: 8, 260000: 8 };

// 2026년 11월 실제 인웅쌤 진행 합주·앙상블 참여 횟수
//   성인 앙상블 2회(11/14·11/21) : 김재용 · 박은정 · 최수연
//   학생 합주 11/21·11/28 출석 : 이안 · 김준오 · 박준희 · 최성현 · 박채린
//   학생 합주 11/21만 출석 : 정유나 · 한수연
// 새로 입력하지 않아도 11월은 실제 횟수로 계산되고, 화면에서 고치면 그 값이 저장된다.
const NOVEMBER_ENSEMBLE_COUNTS = {
  김재용: 2,
  박은정: 2,
  최수연: 2,
  이안: 2,
  김준오: 2,
  박준희: 2,
  최성현: 2,
  박채린: 2,
  정유나: 1,
  한수연: 1
};

function defaultEnsembleCount(ym, name) {
  return ym === '2026-11' ? (NOVEMBER_ENSEMBLE_COUNTS[name] ?? 0) : 0;
}

// 예전 저장 데이터의 이름 오타 보정 (김유나 → 정유나)
const LEGACY_NAME_FIX = { 김유나: '정유나' };

const T = {
  ens: '성인 앙상블',
  jam: '학생 합주'
};

const ROSTER = [
  { name: '김재용', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: `화 14:00 · 토 15:10 (${T.ens})`,
    memo: '교재4권(바람의 시, 시바의 여왕, 네버엔딩 스토리, 황혼) · 토 15:10 성인 앙상블 포함' },
  { name: '김준오', form: '40분', freq: '주 2회', rate: 210000, schedule: `목 16:30 · 토 13:00 (${T.jam})`,
    memo: '교재2권 스모크 온더 워터 · 토 13:00 학생 합주 포함' },
  { name: '박준희', form: '40분', freq: '주 2회', rate: 210000, schedule: `수 15:30 · 토 13:00 (${T.jam})`,
    memo: '교재2권 · 토 13:00 학생 합주 포함' },
  { name: '윤하준', form: '1시간', freq: '정규 주 2회', rate: 260000, schedule: '화 16:30 · 금 19:30',
    memo: '교회 반주곡 위주 · 유튜브 악보 병행' },
  { name: '황용하', form: '40분', freq: '주 2회', rate: 210000, schedule: '화 16:30 · 토 14:00',
    memo: '교재1권 찬송가 반주' },
  { name: '최수연', form: '1시간', freq: '예약제 · 비고정', rate: 160000, schedule: `수 16:00 (예약) · 토 15:10 (${T.ens})`,
    memo: '곽진언 「일종의 고백」 · 수업 기록 11/18(수) 16:00 1회 · 성인 앙상블 포함', trackSessions: true },
  { name: '최성현', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: `목 15:30 · 토 13:00 (${T.jam})`,
    memo: '링링 / 검정치마 · 솔로 공연 예정곡 · 학생 합주 포함' },
  { name: '박채린', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: `목 15:30 · 토 13:00 (${T.jam})`,
    memo: '합주곡 연습 위주 · 교재 병행 · 학생 합주 포함' },
  { name: '이안', form: '40분', freq: '주 2회', rate: 210000, schedule: `목 16:00 · 토 13:00 (${T.jam})`,
    memo: '개인 희망곡 · 토 13:00 학생 합주 포함' },
  { name: '박은정', form: '1시간', freq: '보강 · 성인 앙상블', rate: 160000, schedule: `목 18:30 (보강) · 토 15:10 (${T.ens})`,
    memo: '반주 「사랑밖에 난 몰라」 · 교재는 6월부터 휴지 중 · 성인 앙상블 포함' },
  { name: '신서정', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: '토 11:00',
    memo: '11월 둘째 주 결석 → 보강 잡기로 함' },
  { name: '박서현', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: '토 12:00',
    memo: '11/11 엄지손가락 부상으로 결석 연락' },
  { name: '정유나', form: '1시간', freq: '정규 주 1회', rate: 160000, schedule: `토 13:00 (${T.jam})`,
    memo: '학생 합주 포함 · 1시간 정규 160,000원' },
  { name: '한수연', form: '1시간', freq: '정규 주 1회', rate: 150000, schedule: `토 13:00 (${T.jam})`,
    memo: '1만 원 할인(1시간 정규 160,000원 기준) · 토 13:00 합주 멤버' }
];

// 12월은 일정만 12월 기준으로 바꾼 명단 (금액·인원 동일)
const DECEMBER_OVERRIDES = {
  김재용: '교재4권 · 12/12(토) 성인 앙상블 음악회 · 성인 앙상블 포함',
  김준오: '교재2권 · 토 13:00 학생 합주 포함',
  박준희: '교재2권 · 토 13:00 학생 합주 포함',
  최수연: '12월 수업일은 그때그때 예약 · 12/5·12/12 그룹 수업 · 성인 앙상블 포함',
  최성현: '링링 / 검정치마 · 솔로 공연 예정곡 · 학생 합주 포함',
  박채린: '합주곡 연습 위주 · 교재 병행 · 학생 합주 포함',
  이안: '개인 희망곡 · 토 13:00 학생 합주 포함',
  박은정: '12/12(토) 성인 앙상블 음악회 참여 · 성인 앙상블 포함',
  신서정: '11월 결석분 보강 여부 확인',
  박서현: '손가락 회복 후 복귀 예정'
};

const DECEMBER_TIMES = {
  김재용: `화 14:00 · 토 15:10 (${T.ens})`,
  최수연: `토 15:10 (${T.ens})`,
  정유나: `토 13:00 (${T.jam})`,
  한수연: `토 13:00 (${T.jam})`
};

function makeId(prefix, i) {
  return `${prefix}-${i + 1}`;
}

function defaultSessions(tracked) {
  return { enabled: !!tracked, done: 0, goal: DEFAULT_SESSION_GOAL };
}

function buildStudents(ym) {
  const isDecember = ym === '2026-12';
  return ROSTER.map((r, i) => ({
    id: makeId('stu', i),
    name: r.name,
    form: r.form,
    freq: r.freq,
    rate: r.rate,
    schedule: (isDecember && DECEMBER_TIMES[r.name]) || r.schedule,
    memo: isDecember ? (DECEMBER_OVERRIDES[r.name] ?? r.memo) : r.memo,
    sessions: defaultSessions(r.trackSessions),
    ensembleCount: defaultEnsembleCount(ym, r.name),
    ensembleDivisor: null,
    status: 'unpaid',
    paidDate: ''
  }));
}

// 다른 달(새 달)은 같은 명단·단가로 시작하되 메모/입금 상태는 비움
function buildFreshMonthStudents() {
  return ROSTER.map((r, i) => ({
    id: makeId('stu', i),
    name: r.name,
    form: r.form,
    freq: r.freq,
    rate: r.rate,
    schedule: r.schedule,
    memo: '',
    sessions: defaultSessions(r.trackSessions),
    ensembleCount: 0,
    ensembleDivisor: null,
    status: 'unpaid',
    paidDate: ''
  }));
}

// ── 합주 횟수 · 회당 단가 계산 ──
export function clampEnsembleCount(value) {
  const n = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(MAX_ENSEMBLE_COUNT, n));
}

export function sessionDivisorOf(student) {
  const override = Number(student?.ensembleDivisor);
  if (override === 4 || override === 8) return override;
  const rate = Number(student?.rate) || 0;
  if (RATE_SESSION_DIVISOR[rate]) return RATE_SESSION_DIVISOR[rate];
  return String(student?.freq || '').includes('주 2회') ? 8 : 4;
}

export function perSessionRateOf(student) {
  const rate = Number(student?.rate) || 0;
  return Math.round(rate / sessionDivisorOf(student));
}

export function ensembleCountOf(student) {
  return clampEnsembleCount(student?.ensembleCount);
}

export function ensembleAmountOf(student) {
  return perSessionRateOf(student) * ensembleCountOf(student);
}

// ── 합주에 아예 참여하지 않는 학생 (정산 탭에서 합주 칸만 숨김) ──
// 2026-12-27 지애 님 지시: 윤하준 · 황용하 · 전지원 · 신서정 · 박서현 · 박우석
// 이번 달 합주 횟수(ensembleCount)가 0이면 화면에서만 합주 칸을 감추고,
// 합주·정산 계산과 요약 수치는 그대로 둔다(0회라 금액 영향 없음).
// 나중에 합주에 참여하게 되면 student.hideEnsemble = false 로 두거나 이 목록에서 이름을 빼면 다시 보인다.
export const ENSEMBLE_EXEMPT_NAMES = new Set(['윤하준', '황용하', '전지원', '신서정', '박서현', '박우석']);

export function isEnsembleExempt(student) {
  return student?.hideEnsemble === true || ENSEMBLE_EXEMPT_NAMES.has(String(student?.name || '').trim());
}

// 예전에 「추가/차감 항목」으로 넣어 둔 합주 8:2 차액 줄 — 이제 학생별 횟수로 자동 계산되므로
// 알아보고 합산에서 빼 두어 두 번 빠지지 않게 한다.
export function isLegacyEnsembleItem(item) {
  const label = String(item?.label || '');
  if (item?.target !== 'inung') return false;
  return /합주|앙상블/.test(label) && /8\s*[:：]\s*2/.test(label);
}

export const MONTH_NOTES = {
  '2026-11': '11월 기준 명단입니다. 인웅쌤이 진행한 성인 앙상블과 학생 합주는 학생별 「인웅쌤 합주」 횟수로 넣으면 회당 단가(월 레슨비÷4·÷8)로 자동 계산되어 기본 레슨비에서 먼저 빠집니다.',
  '2026-12': '12월 예정 명단입니다. 12/5(토)·12/12(토) 성인 그룹 수업이 15:10~16:10으로 잡히고, 12/12(토) 성인 앙상블은 음악회로 진행됩니다.'
};

export function monthLabel(ym) {
  const [y, m] = String(ym).split('-');
  return `${y}년 ${Number(m)}월`;
}

export function defaultFeeData(ym) {
  const known = ym === '2026-11' || ym === '2026-12';
  const students = known ? buildStudents(ym) : buildFreshMonthStudents();
  return {
    version: 1,
    month: ym,
    ratio: DEFAULT_RATIO,
    homeFee: { amount: DEFAULT_HOME_FEE },
    manageFee: { mode: 'auto', unit: DEFAULT_MANAGE_UNIT, amount: students.length * DEFAULT_MANAGE_UNIT },
    items: [], // { id, label, target: 'jiae' | 'inung', amount: ± }
    // 인웅쌤이 진행한 합주·앙상블 금액 — 기본 레슨비(6:4)에서 먼저 떼어 2:8(지애 20 : 인웅쌤 80)로 나눈다.
    ensembleFee: 0,
    ensembleNote: '',
    students,
    note: MONTH_NOTES[ym] ?? '',
    updatedAt: 0
  };
}

// ── 새 달 정산: 직전 달 명단을 그대로 이어받기 ──
// 이름·수강료·수업형태·요일·메모·할인·횟수권 설정은 그대로 두고,
// 그 달에만 해당하는 실적값(입금 상태·합주 횟수·횟수 차감)만 0으로 되돌린다.
export function carryFeeDataFrom(prevRaw, ym) {
  const base = defaultFeeData(ym);
  if (!prevRaw || typeof prevRaw !== 'object') return base;

  const prev = normalizeFeeData(prevRaw, prevRaw.month || ym);
  if (!prev.students.length) return base;

  const students = prev.students.map((s, i) => ({
    ...s,
    id: s.id || makeId('stu', i),
    sessions: {
      enabled: !!s.sessions?.enabled,
      done: 0,
      goal: Math.max(1, Math.round(Number(s.sessions?.goal) || DEFAULT_SESSION_GOAL))
    },
    ensembleCount: 0,
    status: 'unpaid',
    paidDate: '',
    extraPayments: [] // 추가 입금은 그 달 정산 기간의 기록이라 새 달은 빈 목록에서 시작한다
  }));

  const unit = Number(prev.manageFee?.unit) || DEFAULT_MANAGE_UNIT;

  return {
    ...base,
    ratio: prev.ratio,
    homeFee: { amount: prev.homeFee.amount },
    manageFee: { mode: 'auto', unit, amount: students.length * unit },
    items: [], // 그 달 추가/차감 항목은 새로 시작
    ensembleFee: 0,
    ensembleNote: '',
    students,
    note: base.note,
    updatedAt: 0
  };
}

// 저장된 데이터 보정 (예전/부분 데이터도 안전하게 열리도록)
export function normalizeFeeData(raw, ym) {
  const base = defaultFeeData(ym);
  if (!raw || typeof raw !== 'object') return base;

  const students = Array.isArray(raw.students) && raw.students.length
    ? raw.students.map((s, i) => {
        const name = LEGACY_NAME_FIX[s.name] || s.name || '';
        const tracked = s.sessions?.enabled === true || (!s.sessions && ROSTER[i]?.trackSessions);
        const done = Math.max(0, Math.round(Number(s.sessions?.done) || 0));
        const goal = Math.max(1, Math.round(Number(s.sessions?.goal) || DEFAULT_SESSION_GOAL));
        const divisor = Number(s.ensembleDivisor);
        return {
          id: s.id || makeId('stu', i),
          name,
          form: s.form || '1시간',
          freq: s.freq || '정규 주 1회',
          rate: Number.isFinite(Number(s.rate)) ? Number(s.rate) : 0,
          schedule: s.schedule || '',
          memo: s.memo || '',
          sessions: { enabled: tracked, done, goal },
          // 저장된 값이 없으면 11월은 실제 참여 횟수, 다른 달은 0회에서 시작
          ensembleCount: s.ensembleCount == null ? defaultEnsembleCount(ym, name) : clampEnsembleCount(s.ensembleCount),
          ensembleDivisor: divisor === 4 || divisor === 8 ? divisor : null,
          status: s.status === 'paid' || s.status === 'exempt' ? s.status : 'unpaid',
          paidDate: s.paidDate || '',
          extraPayments: normalizeExtraPayments(s.extraPayments),
          // 합주 칸을 숨길 학생 표시 — 저장된 경우에만 그대로 유지한다
          ...(s.hideEnsemble === true ? { hideEnsemble: true } : {})
        };
      })
    : base.students;

  const ratioNum = Number(raw.ratio);
  return {
    version: 1,
    month: ym,
    ratio: Number.isFinite(ratioNum) ? Math.max(0, Math.min(100, ratioNum)) : DEFAULT_RATIO,
    homeFee: {
      amount: Number.isFinite(Number(raw.homeFee?.amount)) ? Number(raw.homeFee.amount) : DEFAULT_HOME_FEE
    },
    manageFee: {
      mode: raw.manageFee?.mode === 'manual' ? 'manual' : 'auto',
      unit: Number.isFinite(Number(raw.manageFee?.unit)) ? Number(raw.manageFee.unit) : DEFAULT_MANAGE_UNIT,
      amount: Number.isFinite(Number(raw.manageFee?.amount))
        ? Number(raw.manageFee.amount)
        : students.length * DEFAULT_MANAGE_UNIT
    },
    items: Array.isArray(raw.items)
      ? raw.items
          .filter((it) => it && it.label != null)
          .map((it, i) => ({
            id: it.id || `item-${i + 1}`,
            label: it.label,
            target: it.target === 'inung' ? 'inung' : 'jiae',
            amount: Number(it.amount) || 0
          }))
      : [],
    ensembleFee: Number.isFinite(Number(raw.ensembleFee)) && Number(raw.ensembleFee) > 0
      ? Number(raw.ensembleFee)
      : 0,
    ensembleNote: typeof raw.ensembleNote === 'string' ? raw.ensembleNote : '',
    students,
    note: typeof raw.note === 'string' ? raw.note : base.note,
    updatedAt: Number(raw.updatedAt) || 0
  };
}

export function feeStorageKey(ym) {
  return `fees_${ym}`;
}

// ── 마감된 달 잠금 ──
// 정산은 매달 25일 마감 · 26일 지급 기준이다. 마감된 지난 달(그리고 25일이 지난 이번 달)은
// 기본적으로 잠가 두어, 인웅쌤이 지난 달 입금완료를 잘못 눌러 그 달 정산이 바뀌는 일을 막는다.
export const SETTLEMENT_CUTOFF_DAY = 25;

// ── 한 학생이 한 정산 기간에 여러 번 입금한 경우 (이월분 + 당월분 등) ──
//   예: 11월분 160,000원을 11/27에, 12월분 260,000원을 12/20에 입금 → 둘 다 12월 정산 기간(11/26~12/25)에 들어온다.
//   학생 줄은 그대로 1명이고 기본 레슨비(rate)는 당월분만 두고, 따로 들어온 입금은
//   student.extraPayments = [{ id, amount, paidDate, memo }] 로 날짜·금액을 각각 남긴다.
//   → 학생 수(관리비 1명당 10,000원)는 늘지 않고, 실입금 합계·6:4 배분에는 그대로 더해진다.
//   extraPayments가 없는 예전 데이터는 빈 목록으로 읽혀 지금과 똑같이 동작한다.
export function extraPaymentsOf(student) {
  const list = student && Array.isArray(student.extraPayments) ? student.extraPayments : [];
  return list.filter((p) => p && typeof p === 'object');
}

export function extraAmountOf(student) {
  return extraPaymentsOf(student).reduce((a, p) => a + (Number(p.amount) || 0), 0);
}

// 추가 입금까지 더한, 한 학생의 이번 정산 기간 실입금
// (기본 레슨비 rate는 그대로 두므로 학생 수·관리비 계산에는 영향이 없다)
export function studentPaidTotalOf(student) {
  return (Number(student?.rate) || 0) + extraAmountOf(student);
}

export function normalizeExtraPayments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p) => p && typeof p === 'object')
    .map((p, i) => ({
      id: p.id || `pay-${i + 1}`,
      amount: Number.isFinite(Number(p.amount)) ? Math.max(0, Number(p.amount)) : 0,
      paidDate: typeof p.paidDate === 'string' ? p.paidDate : '',
      memo: typeof p.memo === 'string' ? p.memo : ''
    }));
}

// 새 추가 입금 한 건 — 날짜는 학생의 기본 입금일(없으면 오늘)로 채워 둔다
export function makeExtraPayment(patch = {}) {
  const uid = patch.id || `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: uid,
    amount: Math.max(0, Number(patch.amount) || 0),
    paidDate: typeof patch.paidDate === 'string' && patch.paidDate ? patch.paidDate : todayStamp(),
    memo: typeof patch.memo === 'string' ? patch.memo : ''
  };
}

export function settlementMonthOf(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// ym이 마감된 달인지
//   ① 지난 달(ym < 이번 달) → 마감
//   ② 이번 달이면서 오늘이 26일 이후 → 마감 (25일 마감 · 26일 지급)
//   ③ 이번 달 25일 이하 · 앞으로의 달 → 열림
// month < / > 비교는 'YYYY-MM' 문자열 그대로 비교해도 순서가 맞다.
export function isSettlementClosed(ym, date = new Date()) {
  const cur = settlementMonthOf(date);
  if (ym < cur) return true;
  if (ym > cur) return false;
  return date.getDate() > SETTLEMENT_CUTOFF_DAY;
}

export function isSpecialStudent(s) {
  return s.form === '예약제' || s.freq.includes('예약') || s.freq.includes('보강');
}

export function todayStamp() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-');
  if (!m || !d) return iso;
  return `${Number(m)}/${Number(d)}`;
}
