// Supabase 영구 클라우드 스토리지 서비스
// 복잡한 SDK 없이 가볍고 안전한 REST API로 완벽 연동합니다.

const SUPABASE_URL = 'https://kntrffydktjflvgttnlt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WBNiCS21h_NTVBLOnKNJiw_o0R8BPc3';

const HEADERS = {
  'apikey': SUPABASE_KEY,
  'Authorization': `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
  'Prefer': 'resolution=merge-duplicates'
};

// 특정 키의 데이터 조회 (GET)
export async function getSupabaseData(key) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/studio_schedule?key=eq.${encodeURIComponent(key)}&select=*`, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!res.ok) {
      console.warn(`[Supabase GET Error] ${res.status}:`, await res.text());
      return null;
    }

    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      return rows[0].data;
    }
    return null;
  } catch (err) {
    console.warn('[Supabase GET Network Error]:', err);
    return null;
  }
}

// 저장된 키 목록 조회 — 새 달로 넘어갈 때 「가장 최근에 저장된 달」을 찾는 데 쓴다
// (studio_schedule 한 테이블에 월별 키 · 정산 키 · 공연 키가 함께 들어 있다)
export async function listKeys() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/studio_schedule?select=key&order=key.desc`, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!res.ok) {
      console.warn(`[Supabase LIST Error] ${res.status}:`, await res.text());
      return [];
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map((r) => r.key).filter((k) => typeof k === 'string' && k.length > 0);
  } catch (err) {
    console.warn('[Supabase LIST Network Error]:', err);
    return [];
  }
}

// 특정 키의 데이터 저장 (UPSERT)
export async function saveSupabaseData(key, data) {
  try {
    const payload = {
      key,
      data,
      updated_at: new Date().toISOString()
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/studio_schedule`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      console.warn(`[Supabase SAVE Error] ${res.status}:`, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[Supabase SAVE Network Error]:', err);
    return false;
  }
}


// ────────────────────────────────────────────────────────────────
// 🎄 크리스마스 파티 참석 여부(RSVP) 응답
// studio_schedule 한 테이블을 이름 공간(key 앞자리)으로 나눠 함께 씁니다.
//   key  : rsvp.christmas2026.v1.<이름>
//   data : { name, attending, t, src }
// 응답은 공지 페이지(imap-res/notice-rsvp.js)가 같은 규칙으로 저장합니다.
// ────────────────────────────────────────────────────────────────
export const CHRISTMAS_RSVP_PREFIX = 'rsvp.christmas2026.v1.';

// ────────────────────────────────────────────────────────────────
// 🎄 응답 한 줄에 실제로 몇 명이 오는지 세기
//   "윤솔ㆍ윤율", "박시연과 박시연엄마", "김철수 외 2명" 처럼 한 줄에 여러 명을
//   적은 응답을 인원수로 풀어 준다. 화면에서 -/+ 로 고친 값(data.headcount)이
//   있으면 그것을 먼저 쓴다.
// ────────────────────────────────────────────────────────────────
export const RSVP_HEADCOUNT_MIN = 1;
export const RSVP_HEADCOUNT_MAX = 20;

// 이름 사이를 가르는 문자 — 가운뎃점류·쉼표·슬래시·+·&·줄바꿈
export const RSVP_NAME_SEPARATORS = /[\u318D\u119E\u00B7\u2027\u2219\uFF65,\uFF0C\u3001;\uFF1B\n\r\/\uFF0F+\uFF0B&\uFF26|]/;

function clampHeadcount(value) {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return RSVP_HEADCOUNT_MIN;
  return Math.min(RSVP_HEADCOUNT_MAX, Math.max(RSVP_HEADCOUNT_MIN, n));
}

// 저장된 data.headcount 가 쓸 만한 정수(1 이상)인지 확인 — 아니면 null
function storedHeadcount(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= RSVP_HEADCOUNT_MIN ? clampHeadcount(value) : null;
  }
  if (typeof value === 'string' && /^\s*\d+\s*$/.test(value)) {
    return clampHeadcount(Number(value.trim()));
  }
  return null;
}

// 이름 문자열을 사람 단위로 쪼갠다 (조사 과/와/랑 + 및/and 도 구분자)
function splitNameParts(text) {
  return text
    .replace(/\s*(?:과|와|랑)\s+/g, '|')
    .replace(/\s*(?:및|and)\s*/g, '|')
    .split(RSVP_NAME_SEPARATORS)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * 응답 이름만 보고 인원수를 추정한다.
 *   "김철수 외 2명" → 3, "김철수 2명" / "박영희(3명)" → 2 / 3,
 *   "윤솔ㆍ윤율" → 2, "박시연과 박시연엄마" → 2, "김하나, 이둘, 박셋" → 3, 그 외 1
 * 저장된 headcount 우선 적용은 listChristmasRsvp 가 한다.
 */
export function estimateRsvpHeadcount(name) {
  const text = typeof name === 'string' ? name.trim() : '';
  if (!text) return RSVP_HEADCOUNT_MIN;

  // 1) "외 N명" / "외 N인" → 본인 1명 + N명
  const extra = text.match(/외\s*(\d+)\s*(?:명|인|분)/);
  if (extra) return clampHeadcount(1 + Number(extra[1]));

  // 2) 이름 옆에 붙은 "N명" / "N인" → 그 숫자가 인원수
  const crowded = text.match(/(\d+)\s*(?:명|인)/);
  if (crowded) return clampHeadcount(Number(crowded[1]));

  // 3) 구분자로 여러 이름이 이어진 경우 → 이름 개수
  const parts = splitNameParts(text);
  return clampHeadcount(parts.length > 1 ? parts.length : 1);
}

export async function listChristmasRsvp() {
  try {
    const url = `${SUPABASE_URL}/rest/v1/studio_schedule?key=like.${CHRISTMAS_RSVP_PREFIX}*&select=key,data,updated_at&order=updated_at.asc`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!res.ok) {
      console.warn(`[RSVP LIST Error] ${res.status}:`, await res.text());
      return null;
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) return [];

    return rows
      .map((row) => {
        const data = row.data || {};
        const name = typeof data.name === 'string' ? data.name : '';
        return {
          key: row.key,
          name,
          attending: data.attending === true,
          // 저장된 headcount 우선, 없으면 이름에서 추정
          headcount: storedHeadcount(data.headcount) ?? estimateRsvpHeadcount(name),
          rawData: data,
          t: data.t || row.updated_at,
          updatedAt: row.updated_at
        };
      })
      .filter((row) => row.name);
  } catch (err) {
    console.warn('[RSVP LIST Network Error]:', err);
    return null;
  }
}

// 한 줄의 인원수만 바꿔 저장한다 — 나머지 data(name·attending·t·src…)는 그대로 둔다
// (saveSupabaseData 는 merge-duplicates 로 통째로 덮어쓰므로 기존 값을 합쳐 보낸다)
export async function updateChristmasRsvpHeadcount(row, nextCount) {
  const count = clampHeadcount(nextCount);
  const base = row && typeof row.rawData === 'object' && row.rawData ? row.rawData : {};
  const data = { ...base, name: base.name || (row && row.name) || '', headcount: count };
  return saveSupabaseData(row.key, data);
}

// ────────────────────────────────────────────────────────────────
// 📋 12월 하우스 콘서트 설문(만족도·의견) 응답
// imap.jistage.kr/survey/ 가 같은 studio_schedule 테이블에 아래 모양으로 쌓습니다.
//   key  : survey.house2026-12.v1.<시각36진수><난수>
//   data : { v, form, track, role, rating, q3, q4, q5, q6, name, t, src }
//   track: 'student'(수강생·연주 참여자) | 'guest'(초대 손님·관객)
// ────────────────────────────────────────────────────────────────
export const HOUSE_SURVEY_PREFIX = 'survey.house2026-12.v1.';

export async function listHouseSurvey() {
  try {
    const url = `${SUPABASE_URL}/rest/v1/studio_schedule?key=like.${HOUSE_SURVEY_PREFIX}*&select=key,data,updated_at&order=updated_at.asc`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!res.ok) {
      console.warn(`[SURVEY LIST Error] ${res.status}:`, await res.text());
      return null;
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) return [];

    return rows
      .map((row) => {
        const data = row.data || {};
        const track = data.track === 'student' || data.role === 'student'
          ? 'student'
          : data.track === 'guest' || data.role === 'guest'
            ? 'guest'
            : '';
        const ratingNum = Number(data.rating);
        const text = (value) => (typeof value === 'string' ? value.trim() : '');
        return {
          key: row.key,
          track,
          rating: Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5
            ? Math.round(ratingNum)
            : null,
          q3: text(data.q3),
          q4: text(data.q4),
          q5: text(data.q5),
          q6: text(data.q6),
          name: text(data.name),
          src: text(data.src),
          t: data.t || row.updated_at,
          updatedAt: row.updated_at
        };
      })
      // 두 설문(수강생·손님) 중 어느 쪽인지 알 수 없는 줄은 화면에서 뺀다
      .filter((row) => row.track);
  } catch (err) {
    console.warn('[SURVEY LIST Network Error]:', err);
    return null;
  }
}

export async function deleteChristmasRsvp(key) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/studio_schedule?key=eq.${encodeURIComponent(key)}`, {
      method: 'DELETE',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });
    if (!res.ok) {
      console.warn(`[RSVP DELETE Error] ${res.status}:`, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[RSVP DELETE Network Error]:', err);
    return false;
  }
}
