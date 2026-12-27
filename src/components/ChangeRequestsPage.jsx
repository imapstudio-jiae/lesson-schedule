import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Copy, Check, Inbox } from 'lucide-react';
import {
  listLessonChanges,
  loadLessonChangeMeta,
  saveLessonChangeMeta,
  canSyncLessonChangeMeta,
  changeTypeMeta
} from '../changeRequestsApi';
import '../change.css';

// 수강생이 결석·수업 변경을 접수하는 페이지 (카톡으로 보낸 링크)
export const CHANGE_PAGE_URL = 'https://imap.jistage.kr/change/';

const FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'pending', label: '대기' },
  { key: 'done', label: '확인 완료' }
];

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function two(n) {
  return String(n).padStart(2, '0');
}

// 한국 시간(Asia/Seoul) 기준으로 연·월·일·시·분을 나눈다
function kstParts(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
    const map = {};
    parts.forEach((part) => {
      map[part.type] = part.value;
    });
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
      hour: Number(map.hour),
      minute: Number(map.minute)
    };
  } catch (err) {
    return null;
  }
}

// 접수 시각 — KST YYYY-MM-DD HH:mm
function formatKst(value) {
  const p = kstParts(value);
  if (!p) return '시각 없음';
  return `${p.year}-${two(p.month)}-${two(p.day)} ${two(p.hour)}:${two(p.minute)}`;
}

function formatClock(value) {
  const p = kstParts(value);
  return p ? `${two(p.hour)}:${two(p.minute)}` : '';
}

// 수업 날짜 — 2027-01-05 (화)
function formatLessonDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
  if (!m) return value ? String(value) : '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const weekday = DAY_NAMES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${year}-${m[2]}-${m[3]} (${weekday})`;
}

function formatLessonWhen(dateValue, timeValue) {
  const dateText = formatLessonDate(dateValue);
  const timeText = typeof timeValue === 'string' ? timeValue.trim() : '';
  return [dateText, timeText].filter(Boolean).join(' ') || '날짜·시간 없음';
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('clipboard unavailable');
  } catch (err) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (e) {
      return false;
    }
  }
}

export default function ChangeRequestsPage() {
  const [rows, setRows] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncedAt, setSyncedAt] = useState(null);
  const [filter, setFilter] = useState('all');
  const [savingKey, setSavingKey] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const mountedRef = useRef(true);
  const loadedRef = useRef(false);
  const savedTimerRef = useRef(null);
  const copiedTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(savedTimerRef.current);
      clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const [list, meta] = await Promise.all([listLessonChanges(), loadLessonChangeMeta()]);
    if (!mountedRef.current) return;
    if (list === null) {
      setError('접수 내역을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.');
    } else {
      setRows(list);
      if (canSyncLessonChangeMeta()) {
        setStatuses(meta);
      } else {
        // 미리보기(localhost)는 서버에 저장하지 않으므로, 자동 새로고침이 화면에서 바꾼 상태를 덮지 않게 이어 둔다
        setStatuses((prev) => ({ ...meta, ...prev }));
      }
      setError('');
      setSyncedAt(Date.now());
      loadedRef.current = true;
    }
    setLoading(false);
  }, []);

  // 첫 조회 + 화면을 보고 있는 동안 30초마다 조용히 새 접수 확인
  useEffect(() => {
    load({ silent: false });

    const poll = setInterval(() => {
      if (document.visibilityState === 'visible' && loadedRef.current) {
        load({ silent: true });
      }
    }, 30000);

    const onVisible = () => {
      if (document.visibilityState === 'visible' && loadedRef.current) {
        load({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const statusOf = useCallback(
    (row) => (row && statuses[row.key] && statuses[row.key].status === 'done' ? 'done' : 'pending'),
    [statuses]
  );

  const counts = useMemo(() => {
    const base = { all: 0, pending: 0, done: 0 };
    (rows || []).forEach((row) => {
      base.all += 1;
      if (statusOf(row) === 'done') base.done += 1;
      else base.pending += 1;
    });
    return base;
  }, [rows, statusOf]);

  const visible = useMemo(() => {
    if (filter === 'all') return rows || [];
    return (rows || []).filter((row) => statusOf(row) === filter);
  }, [rows, filter, statusOf]);

  // 상태 바꾸기 — 원본 접수 행은 그대로 두고 확인 상태 맵만 바꾼다.
  // 미리보기(localhost)에서는 Supabase에 쓰지 않고 이 화면의 state로만 동작한다.
  const setRowStatus = async (row, next) => {
    if (!row || !row.key) return;
    const current = statusOf(row);
    if (current === next) return;

    const previous = statuses;
    const nextStatuses = { ...previous };
    if (next === 'done') {
      nextStatuses[row.key] = { status: 'done', checkedAt: new Date().toISOString() };
    } else {
      delete nextStatuses[row.key];
    }

    setStatuses(nextStatuses);
    setError('');
    setSavedKey(row.key);
    clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setSavedKey('');
    }, 2200);

    if (!canSyncLessonChangeMeta()) return;

    setSavingKey(row.key);
    const ok = await saveLessonChangeMeta(nextStatuses);
    if (!mountedRef.current) return;
    setSavingKey('');
    if (!ok) {
      setStatuses(previous);
      setSavedKey('');
      setError('확인 상태를 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(CHANGE_PAGE_URL);
    if (!ok || !mountedRef.current) return;
    setCopiedLink(true);
    clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setCopiedLink(false);
    }, 2000);
  };

  return (
    <section className="cr-page">
      <div className="cr-head">
        <div className="cr-head-text">
          <h2 className="cr-title">📝 변경 접수</h2>
          <p className="cr-sub">수강생이 접수 페이지(/change/)로 보낸 결석·수업 변경 요청이에요.</p>
        </div>
        <div className="cr-head-side">
          {syncedAt ? <span className="cr-synced">{formatClock(syncedAt)} 기준</span> : null}
          <button
            type="button"
            className="cr-refresh"
            onClick={() => load({ silent: false })}
            aria-label="변경 접수 새로고침"
          >
            <RefreshCw size={15} className={loading ? 'cr-spin' : ''} aria-hidden="true" />
            새로고침
          </button>
        </div>
      </div>

      {error ? (
        <div className="cr-alert" role="alert">
          {error}
        </div>
      ) : null}

      <div className="cr-toolbar">
        <div className="cr-filters" role="group" aria-label="확인 상태별 보기">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`cr-chip${filter === item.key ? ' active' : ''}`}
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
            >
              {item.label}
              <b>{counts[item.key]}</b>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="cr-loading">접수 내역을 불러오는 중이에요…</div>
      ) : rows.length === 0 ? (
        <div className="cr-empty">
          <span className="cr-empty-icon" aria-hidden="true">
            <Inbox size={28} />
          </span>
          <h3>아직 접수된 결석·변경 요청이 없어요.</h3>
          <p>수강생이 접수 페이지로 보내면 여기에 차례로 모여요.</p>
          <div className="cr-linkbox">
            <span className="cr-linkurl">{CHANGE_PAGE_URL}</span>
            <button
              type="button"
              className="cr-copybtn"
              onClick={handleCopyLink}
              aria-label="접수 페이지 링크 복사"
            >
              {copiedLink ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              <span>{copiedLink ? '복사됨' : '링크 복사'}</span>
            </button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="cr-empty">
          <span className="cr-empty-icon" aria-hidden="true">
            <Inbox size={28} />
          </span>
          <h3>조건에 맞는 접수 건이 없어요.</h3>
          <p>다른 상태를 골라 보세요.</p>
        </div>
      ) : (
        <ul className="cr-list">
          {visible.map((row) => {
            const type = changeTypeMeta(row.type, row.typeLabel);
            const status = statusOf(row);
            const isSaving = savingKey === row.key;
            return (
              <li
                key={row.key}
                className={`cr-card cr-tone-${type.tone}${status === 'done' ? ' is-done' : ''}`}
              >
                <div className="cr-card-head">
                  <span className={`cr-type ${type.tone}`}>{type.label}</span>
                  <span className="cr-when">
                    <span className="cr-when-label">접수</span>
                    <b>{formatKst(row.t)}</b>
                  </span>
                </div>

                <h3 className="cr-name">
                  {row.name || '이름 없음'}
                  {row.name ? <span>님</span> : null}
                </h3>

                <dl className="cr-facts">
                  <div className="cr-fact">
                    <dt>원래 수업</dt>
                    <dd>
                      <b>{formatLessonWhen(row.origDate, row.origTime)}</b>
                    </dd>
                  </div>
                  {row.type === 'change' ? (
                    <div className="cr-fact cr-fact-change">
                      <dt>희망 변경</dt>
                      <dd>
                        <b>{formatLessonWhen(row.newDate, row.newTime)}</b>
                      </dd>
                    </div>
                  ) : null}
                  <div className="cr-fact">
                    <dt>사유</dt>
                    <dd className={row.reason ? '' : 'is-empty'}>{row.reason || '사유 없음'}</dd>
                  </div>
                  <div className="cr-fact cr-fact-memo">
                    <dt>한 줄 메모</dt>
                    <dd className={row.memo ? 'cr-memo' : 'cr-memo is-empty'}>
                      {row.memo || '남긴 메모 없음'}
                    </dd>
                  </div>
                </dl>

                <div className="cr-card-foot">
                  {savedKey === row.key ? (
                    <span className="cr-saved">
                      <Check size={14} aria-hidden="true" /> 저장됨
                    </span>
                  ) : null}
                  <div className="cr-toggle" role="group" aria-label={`${row.name || '수강생'} 요청 확인 상태`}>
                    <button
                      type="button"
                      className={`cr-toggle-btn${status === 'pending' ? ' active' : ''}`}
                      aria-pressed={status === 'pending'}
                      disabled={isSaving}
                      onClick={() => setRowStatus(row, 'pending')}
                    >
                      대기
                    </button>
                    <button
                      type="button"
                      className={`cr-toggle-btn done${status === 'done' ? ' active' : ''}`}
                      aria-pressed={status === 'done'}
                      disabled={isSaving}
                      onClick={() => setRowStatus(row, 'done')}
                    >
                      {isSaving ? '저장 중…' : '확인 완료'}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {counts.pending > 0 && filter !== 'pending' ? (
        <p className="cr-foot-note">
          대기 {counts.pending}건 — 확인한 요청은 「확인 완료」로 바꿔 두면 대기 목록에서 빠져요.
        </p>
      ) : null}
    </section>
  );
}
