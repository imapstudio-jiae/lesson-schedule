// ────────────────────────────────────────────────────────────────
// 📬 홈페이지(imap.jistage.kr) 상담·예약 문의 읽기
// 홈페이지와 같은 Supabase 프로젝트의 `bookings` 테이블을 씁니다.
// 앱은 supabase-js 없이 REST 조회 + Realtime(WebSocket) 구독만 직접 붙입니다.
//
// bookings 실제 열(홈페이지 script.js 기준)
//   id            'RES-20261203-1234'
//   type          '레슨 상담 · 통기타 (어쿠스틱)'  (mainType · subType 묶은 표시용)
//   mainType      '레슨 상담'  | subType '통기타 (어쿠스틱)'
//   date 'YYYY-MM-DD' · time 'HH:MM'
//   name · phone · contactMethod('카카오톡' | '전화') · notes
//   createdAt(ISO) · status('pending' | 'confirmed' | 'completed' | 'declined')
// ────────────────────────────────────────────────────────────────

const SUPABASE_URL = 'https://kntrffydktjflvgttnlt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WBNiCS21h_NTVBLOnKNJiw_o0R8BPc3';

const BOOKINGS_REST = `${SUPABASE_URL}/rest/v1/bookings`;
const READ_HEADERS = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`
};

// 홈페이지 관리자 화면과 같은 이름·색을 쓴다
export const BOOKING_STATUS = {
  pending: { label: '신청 대기', tone: 'pending' },
  confirmed: { label: '예약 확정', tone: 'confirmed' },
  completed: { label: '상담 완료', tone: 'completed' },
  declined: { label: '예약 취소', tone: 'declined' }
};

export function statusMeta(status) {
  return BOOKING_STATUS[status] || { label: status || '상태 없음', tone: 'unknown' };
}

// 최신 접수 순으로 조회 (한 번에 200건까지 — 지난 문의는 홈페이지 관리자에서)
export async function fetchBookings({ signal } = {}) {
  const res = await fetch(
    `${BOOKINGS_REST}?select=*&order=createdAt.desc&limit=200`,
    { method: 'GET', headers: READ_HEADERS, signal }
  );

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`bookings ${res.status} ${body}`.trim());
  }

  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

// 상태만 바꾼다. (메모·일정 등 나머지 값은 홈페이지 데이터 그대로 둔다)
// 시간표·예약 슬롯 계산은 홈페이지가 status !== 'declined' 로 하므로,
// '예약 취소'로 바꾸면 그 시간대가 다시 열린다.
export async function updateBookingStatus(id, status) {
  if (!id) throw new Error('booking id 없음');

  const res = await fetch(`${BOOKINGS_REST}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      ...READ_HEADERS,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({ status })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`booking status ${res.status} ${body}`.trim());
  }

  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

// ── Supabase Realtime (postgres_changes) ──
// 새 문의가 들어오면 새로고침 없이 바로 반영하기 위한 구독.
// 홈페이지가 쓰는 것과 같은 공개 테이블이라 anon 키로 붙는다.
export function subscribeBookings({ onChange, onState } = {}) {
  const report = (state) => {
    if (onState) onState(state);
  };

  if (typeof window === 'undefined' || typeof window.WebSocket === 'undefined') {
    report('unsupported');
    return () => {};
  }

  const topic = 'realtime:public:bookings';
  const wsUrl =
    `wss://kntrffydktjflvgttnlt.supabase.co/realtime/v1/websocket` +
    `?apikey=${encodeURIComponent(SUPABASE_KEY)}&vsn=1.0.0`;

  let socket = null;
  let closed = false;
  let retryTimer = null;
  let heartbeat = null;
  let attempt = 0;
  let refSeq = 0;
  let subscribed = false;

  const clearHeartbeat = () => {
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
  };

  const send = (event, payload, targetTopic = topic) => {
    if (!socket || socket.readyState !== 1) return;
    refSeq += 1;
    try {
      socket.send(
        JSON.stringify({ topic: targetTopic, event, payload, ref: String(refSeq) })
      );
    } catch (err) {
      // 연결이 막 닫힌 경우 — onclose가 다시 붙인다
    }
  };

  const scheduleRetry = () => {
    if (closed) return;
    clearHeartbeat();
    subscribed = false;
    attempt += 1;
    report(attempt >= 2 ? 'offline' : 'reconnecting');
    const delay = Math.min(15000, 1000 * 2 ** Math.min(attempt - 1, 4));
    retryTimer = setTimeout(connect, delay);
  };

  function connect() {
    if (closed) return;
    report(subscribed ? 'reconnecting' : attempt === 0 ? 'connecting' : 'reconnecting');

    try {
      socket = new WebSocket(wsUrl);
    } catch (err) {
      scheduleRetry();
      return;
    }

    socket.onopen = () => {
      send('phx_join', {
        config: {
          postgres_changes: [{ event: '*', schema: 'public', table: 'bookings' }]
        }
      });
      clearHeartbeat();
      // 25초마다 heartbeat (서버가 30초 무응답이면 끊는다)
      heartbeat = setInterval(() => send('heartbeat', {}, 'phoenix'), 25000);
    };

    socket.onmessage = (event) => {
      let msg = null;
      try {
        msg = JSON.parse(event.data);
      } catch (err) {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      const payload = msg.payload || {};

      if (msg.event === 'phx_reply' && payload.status !== 'ok') {
        report('offline');
        return;
      }

      if (msg.event === 'system' && typeof payload.message === 'string') {
        if (payload.message.indexOf('Subscribed to PostgreSQL') === 0) {
          subscribed = true;
          attempt = 0;
          report('live');
        }
        return;
      }

      if (msg.event === 'postgres_changes') {
        if (onChange) onChange(payload);
        return;
      }

      if (msg.event === 'phx_error') {
        report('offline');
      }
    };

    socket.onerror = () => {
      // onclose 가 뒤따르므로 여기서는 상태만 알린다
      report('offline');
    };

    socket.onclose = () => {
      socket = null;
      scheduleRetry();
    };
  }

  connect();

  return () => {
    closed = true;
    clearTimeout(retryTimer);
    clearHeartbeat();
    if (socket) {
      try {
        if (socket.readyState === 1) {
          refSeq += 1;
          socket.send(
            JSON.stringify({ topic, event: 'phx_leave', payload: {}, ref: String(refSeq) })
          );
        }
        socket.close();
      } catch (err) {
        // noop
      }
      socket = null;
    }
  };
}
