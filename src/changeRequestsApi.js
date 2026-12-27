// ────────────────────────────────────────────────────────────────
// 📝 결석 · 수업 변경 접수 읽기 (수강생이 /change/ 페이지로 보낸 요청)
//
// 새 테이블 없이 studio_schedule 테이블의 key 앞자리(namespace)만 나눠 씁니다.
//   key  : lesson_change.v1.<timestamp>_<rand>   (1건 = 1행, 접수 페이지가 저장)
//   data : {
//            v: 1, form: 'lesson-change',
//            type: 'absence' | 'change' | 'same_day_cancel',
//            typeLabel: '결석 알림' | '수업 변경 요청' | '당일 취소',
//            name, origDate: 'YYYY-MM-DD', origTime: 'HH:mm',
//            newDate: 'YYYY-MM-DD' | '', newTime: 'HH:mm' | '',   // 수업 변경 요청일 때만
//            reason, memo, t: 'ISO 시각', src
//          }
//
// 확인 상태(대기 / 확인 완료)는 원본 lesson_change.v1.* 행을 덮어쓰지 않고
// 별도 키 하나에 모아 저장합니다.
//   key  : lesson_change_meta.v1
//   data : { v: 1, updatedAt: 'ISO', statuses: { '<원본 key>': { status: 'done', checkedAt: 'ISO' } } }
//   (맵에 없는 원본 key = 아직 '대기')
//
// 미리보기(localhost · 127.0.0.1)에서는 실제 Supabase에 쓰지 않습니다 — 화면의 로컬 state로만 동작.
// ────────────────────────────────────────────────────────────────

import { getSupabaseData, saveSupabaseData } from './supabase';

const SUPABASE_URL = 'https://kntrffydktjflvgttnlt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WBNiCS21h_NTVBLOnKNJiw_o0R8BPc3';

export const LESSON_CHANGE_PREFIX = 'lesson_change.v1.';
export const LESSON_CHANGE_META_KEY = 'lesson_change_meta.v1';

// 요청 종류 3가지 — 배지 이름과 색(tone)은 접수 페이지·앱에서 같은 말을 쓴다
export const CHANGE_TYPE_META = {
  absence: { label: '결석 알림', tone: 'absence' },
  change: { label: '수업 변경 요청', tone: 'change' },
  same_day_cancel: { label: '당일 취소', tone: 'cancel' }
};

export function changeTypeMeta(type, typeLabel) {
  if (CHANGE_TYPE_META[type]) return CHANGE_TYPE_META[type];
  return { label: typeLabel || '변경 요청', tone: 'other' };
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function timeMs(value) {
  const n = Date.parse(value);
  return Number.isFinite(n) ? n : 0;
}

export function normalizeLessonChange(row) {
  const data = row && row.data && typeof row.data === 'object' ? row.data : {};
  return {
    key: text(row && row.key),
    type: text(data.type),
    typeLabel: text(data.typeLabel),
    name: text(data.name),
    origDate: text(data.origDate),
    origTime: text(data.origTime),
    newDate: text(data.newDate),
    newTime: text(data.newTime),
    reason: text(data.reason),
    memo: text(data.memo),
    t: text(data.t) || text(row && row.updated_at),
    src: text(data.src)
  };
}

// 최신 접수 순(t 내림차순, 같으면 key 내림차순 — key 앞에 접수 시각이 들어 있습니다)
// 불러오지 못하면 null을 돌려주고, 화면에서 오류 안내를 보여 줍니다.
export async function listLessonChanges() {
  try {
    const url =
      `${SUPABASE_URL}/rest/v1/studio_schedule` +
      `?key=like.${LESSON_CHANGE_PREFIX}*&select=key,data,updated_at`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!res.ok) {
      console.warn('[LESSON CHANGE LIST Error]', res.status, await res.text());
      return null;
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) return [];

    return rows
      .map(normalizeLessonChange)
      .filter((row) => row.key)
      .sort((a, b) => timeMs(b.t) - timeMs(a.t) || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  } catch (err) {
    console.warn('[LESSON CHANGE LIST Network Error]', err);
    return null;
  }
}

export function normalizeLessonChangeMeta(raw) {
  const statuses = raw && raw.statuses && typeof raw.statuses === 'object' ? raw.statuses : {};
  const out = {};
  Object.keys(statuses).forEach((key) => {
    const value = statuses[key];
    const status = value && value === 'done' ? 'done' : value && value.status === 'done' ? 'done' : '';
    if (status === 'done') {
      out[key] = { status: 'done', checkedAt: (value && value.checkedAt) || '' };
    }
  });
  return out;
}

// 확인 상태 맵 불러오기 — 없거나 실패해도 화면은 그대로(모두 대기)로 쓸 수 있게 빈 맵
export async function loadLessonChangeMeta() {
  const raw = await getSupabaseData(LESSON_CHANGE_META_KEY);
  return normalizeLessonChangeMeta(raw);
}

// 미리보기(localhost·127.0.0.1)에서는 실제 Supabase에 쓰지 않는다
export function canSyncLessonChangeMeta() {
  try {
    const host = window.location.hostname;
    return Boolean(host) && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1';
  } catch (err) {
    return false;
  }
}

// 확인 상태 맵 저장 — 원본 lesson_change.v1.* 행은 건드리지 않고 lesson_change_meta.v1 한 줄만 갱신
export async function saveLessonChangeMeta(statuses) {
  if (!canSyncLessonChangeMeta()) return false;
  const clean = {};
  Object.keys(statuses || {}).forEach((key) => {
    const value = statuses[key];
    if (value && value.status === 'done') {
      clean[key] = { status: 'done', checkedAt: value.checkedAt || new Date().toISOString() };
    }
  });
  return saveSupabaseData(LESSON_CHANGE_META_KEY, {
    v: 1,
    updatedAt: new Date().toISOString(),
    statuses: clean
  });
}
