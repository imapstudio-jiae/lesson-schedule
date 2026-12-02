import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Trash2, Copy, ChevronDown, ChevronUp } from 'lucide-react';
import { listChristmasRsvp, deleteChristmasRsvp } from '../supabase';

// 공지 페이지(/notice/2026-12-christmas-party/)에서 받은 참석 여부를 모아 보는 박스
const OPEN_KEY = 'imap.christmasRsvp.open';
const POLL_MS = 30000;

function two(n) {
  return String(n).padStart(2, '0');
}

function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${two(d.getMonth() + 1)}.${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch (e) {
    return false;
  }
}

export default function ChristmasRsvpCard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [open, setOpen] = useState(readOpen);
  const [confirmKey, setConfirmKey] = useState('');
  const [toast, setToast] = useState('');

  const toastTimer = useRef(null);
  const confirmTimer = useRef(null);
  const mountedRef = useRef(true);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  const load = useCallback(async (showSpin) => {
    if (showSpin) setLoading(true);
    const list = await listChristmasRsvp();
    if (!mountedRef.current) return;
    if (list === null) {
      setError('응답을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.');
    } else {
      setError('');
      setRows(list);
      setUpdatedAt(new Date().toISOString());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load(true);

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load(false);
    }, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') load(false);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      mountedRef.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(toastTimer.current);
      clearTimeout(confirmTimer.current);
    };
  }, [load]);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0');
    } catch (e) {}
  }, [open]);

  const attendingRows = rows.filter((r) => r.attending);
  const absentRows = rows.filter((r) => !r.attending);
  const ordered = [...attendingRows, ...absentRows];

  const copyList = async () => {
    const names = (list) => list.map((r) => r.name).join(', ');
    const text = [
      '🎄 12/25 크리스마스 파티 참석 현황',
      `참석 ${attendingRows.length}명${attendingRows.length ? `: ${names(attendingRows)}` : ''}`,
      `불참 ${absentRows.length}명${absentRows.length ? `: ${names(absentRows)}` : ''}`
    ].join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('참석 명단을 복사했어요 ✓');
        return;
      }
      throw new Error('clipboard unavailable');
    } catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('참석 명단을 복사했어요 ✓');
      } catch (err) {
        showToast('복사하지 못했어요. 명단을 길게 눌러 복사해 주세요.');
      }
    }
  };

  const askDelete = (row) => {
    if (confirmKey !== row.key) {
      setConfirmKey(row.key);
      clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirmKey(''), 3500);
      return;
    }

    clearTimeout(confirmTimer.current);
    setConfirmKey('');
    setRows((prev) => prev.filter((r) => r.key !== row.key)); // 화면에서 먼저 지우고
    deleteChristmasRsvp(row.key).then((ok) => {
      if (ok) {
        showToast(`"${row.name}" 응답을 지웠어요`);
      } else {
        showToast('지우지 못했어요. 잠시 뒤 다시 해 주세요.');
        load(false); // 실패하면 서버 상태로 되돌림
      }
    });
  };

  return (
    <section className="rsvp-panel" aria-label="크리스마스 파티 참석 현황">
      <div className="rsvp-panel-head">
        <div className="rsvp-panel-title-wrap">
          <p className="rsvp-panel-eyebrow">🎄 12/25 크리스마스 파티</p>
          <h3 className="rsvp-panel-title">
            참석 현황
            <span className="rsvp-panel-source">공지 페이지에서 받은 응답</span>
          </h3>
        </div>
        <div className="rsvp-panel-actions">
          <button type="button" className="concert-btn ghost" onClick={copyList} disabled={!rows.length}>
            <Copy size={14} /> 명단 복사
          </button>
          <button type="button" className="concert-btn outline" onClick={() => load(true)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'rsvp-spin' : ''} /> 새로고침
          </button>
          <button
            type="button"
            className="concert-btn primary"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="christmasRsvpList"
          >
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            명단 {open ? '접기' : '보기'}
          </button>
        </div>
      </div>

      <div className="rsvp-panel-stats">
        <div className="rsvp-stat yes">
          <span className="rsvp-stat-label">참석</span>
          <b className="rsvp-stat-value">
            {attendingRows.length}
            <i>명</i>
          </b>
        </div>
        <div className="rsvp-stat no">
          <span className="rsvp-stat-label">불참</span>
          <b className="rsvp-stat-value">
            {absentRows.length}
            <i>명</i>
          </b>
        </div>
        <div className="rsvp-stat all">
          <span className="rsvp-stat-label">전체 응답</span>
          <b className="rsvp-stat-value">
            {rows.length}
            <i>명</i>
          </b>
        </div>
        <div className="rsvp-stat time">
          <span className="rsvp-stat-label">마지막 확인</span>
          <b className="rsvp-stat-time">{fmtTime(updatedAt)}</b>
          <span className="rsvp-stat-sub">30초마다 새로 불러와요</span>
        </div>
      </div>

      {error ? <p className="rsvp-panel-error">{error}</p> : null}

      {open ? (
        <div className="rsvp-panel-body" id="christmasRsvpList">
          {loading && !rows.length ? (
            <p className="rsvp-empty">불러오는 중…</p>
          ) : ordered.length === 0 ? (
            <p className="rsvp-empty">
              아직 응답이 없어요. 카톡으로 보낸 공지 페이지에서 참석 여부를 보내면 이곳에 차례로 모입니다.
            </p>
          ) : (
            <ul className="rsvp-list">
              {ordered.map((row) => (
                <li key={row.key} className={`rsvp-list-row ${row.attending ? 'is-yes' : 'is-no'}`}>
                  <span className={`rsvp-pill ${row.attending ? 'yes' : 'no'}`}>
                    {row.attending ? '참석' : '불참'}
                  </span>
                  <b className="rsvp-list-name">{row.name}</b>
                  <span className="rsvp-list-time">{fmtTime(row.t)}</span>
                  <button
                    type="button"
                    className={`concert-icon-btn danger${confirmKey === row.key ? ' confirming' : ''}`}
                    onClick={() => askDelete(row)}
                    aria-label={`${row.name} 응답 삭제`}
                    title={confirmKey === row.key ? '한 번 더 누르면 지워집니다' : '삭제'}
                  >
                    {confirmKey === row.key ? <span className="rsvp-del-confirm">지울까요?</span> : <Trash2 size={14} />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {toast ? <div className="rsvp-panel-toast">{toast}</div> : null}
    </section>
  );
}
