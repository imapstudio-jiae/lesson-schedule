import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Inbox, RefreshCw, Copy, Check, Phone, Search } from 'lucide-react';
import { statusMeta } from '../bookingsApi';
import { findStudentForInquiry, studentStatusMeta } from '../studentDefaults';
import '../booking.css';

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

// 상태를 바꿀 때 보여 줄 다음 단계 (홈페이지 관리자와 같은 값만 쓴다)
const NEXT_STEPS = {
  pending: ['confirmed', 'completed', 'declined'],
  confirmed: ['completed', 'declined', 'pending'],
  completed: ['pending', 'declined'],
  declined: ['pending']
};

const ACTION_LABEL = {
  pending: '대기로',
  confirmed: '예약 확정',
  completed: '상담 완료',
  declined: '예약 취소'
};

const FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'pending', label: '신청 대기' },
  { key: 'confirmed', label: '예약 확정' },
  { key: 'completed', label: '상담 완료' },
  { key: 'declined', label: '예약 취소' }
];

function two(n) {
  return String(n).padStart(2, '0');
}

// 한국 시간 기준 연·월·일·시·분으로 나눈다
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

function todayKey() {
  const p = kstParts(new Date());
  return p ? `${p.year}-${two(p.month)}-${two(p.day)}` : '';
}

function parseDateKey(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function formatHope(value) {
  const d = parseDateKey(value);
  if (!d) return value || '희망 일시 미정';
  const weekday = DAY_NAMES[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()];
  return `${d.month}월 ${d.day}일 (${weekday})`;
}

function dayGap(value) {
  const d = parseDateKey(value);
  if (!d) return null;
  const today = parseDateKey(todayKey());
  if (!today) return null;
  const a = Date.UTC(today.year, today.month - 1, today.day);
  const b = Date.UTC(d.year, d.month - 1, d.day);
  return Math.round((b - a) / 86400000);
}

function formatCreated(value) {
  const p = kstParts(value);
  if (!p) return '접수 시각 없음';
  return `${two(p.month)}.${two(p.day)} ${two(p.hour)}:${two(p.minute)}`;
}

function formatClock(value) {
  const p = kstParts(value);
  return p ? `${two(p.hour)}:${two(p.minute)}` : '';
}

function inquiryType(row) {
  if (row.type) return row.type;
  if (row.mainType && row.subType) return `${row.mainType} · ${row.subType}`;
  return row.mainType || '상담 신청';
}

// '카카오톡' → '카카오톡으로', '전화' → '전화로' (받침에 따라 로/으로)
function josaRo(word) {
  if (!word) return '';
  const last = word.charCodeAt(word.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return word + ((last - 0xac00) % 28 === 0 ? '로' : '으로');
  }
  return word + '로';
}

function contactMethodText(row) {
  return row.contactMethod ? `${josaRo(row.contactMethod)} 연락` : '연락 방법 미정';
}

export default function BookingInquiriesPage({
  inquiries,
  students = [],
  onOpenStudent,
  onRegisterStudent
}) {
  const {
    bookings = [],
    loading,
    error,
    liveState,
    syncedAt,
    newIds = [],
    pendingCount = 0,
    refresh,
    changeStatus
  } = inquiries || {};

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState('');
  const [savingId, setSavingId] = useState('');
  const [savedId, setSavedId] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const savedTimer = useRef(null);
  const copiedTimer = useRef(null);

  useEffect(() => () => {
    clearTimeout(savedTimer.current);
    clearTimeout(copiedTimer.current);
  }, []);

  const counts = useMemo(() => {
    const base = { all: bookings.length, pending: 0, confirmed: 0, completed: 0, declined: 0 };
    bookings.forEach((row) => {
      if (base[row.status] !== undefined) base[row.status] += 1;
    });
    return base;
  }, [bookings]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((row) => {
      if (filter !== 'all' && row.status !== filter) return false;
      if (!q) return true;
      const hay = [row.name, row.phone, row.type, row.mainType, row.subType, row.notes, row.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [bookings, filter, query]);

  const liveInfo = (() => {
    if (liveState === 'live') return { tone: 'live', text: '실시간 연결됨' };
    if (liveState === 'connecting') return { tone: 'wait', text: '실시간 연결 중' };
    if (liveState === 'reconnecting') return { tone: 'wait', text: '다시 연결 중' };
    if (liveState === 'unsupported') return { tone: 'off', text: '실시간 미지원' };
    return { tone: 'off', text: '실시간 끊김 · 30초마다 확인' };
  })();

  const handleAction = async (row, nextStatus) => {
    if (nextStatus === 'declined') {
      setConfirmCancelId(row.id);
      return;
    }
    setSavingId(row.id);
    const ok = await changeStatus(row.id, nextStatus);
    setSavingId('');
    if (ok) {
      setSavedId(row.id);
      clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSavedId(''), 2200);
    }
  };

  const handleCancelConfirm = async (row) => {
    setConfirmCancelId('');
    setSavingId(row.id);
    const ok = await changeStatus(row.id, 'declined');
    setSavingId('');
    if (ok) {
      setSavedId(row.id);
      clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSavedId(''), 2200);
    }
  };

  const handleCopy = async (row) => {
    const phone = row.phone || '';
    if (!phone) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(phone);
      } else {
        const input = document.createElement('textarea');
        input.value = phone;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedId(row.id);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopiedId(''), 1800);
    } catch (err) {
      setCopiedId('');
    }
  };

  return (
    <section className="bq-page">
      <div className="bq-head">
        <div className="bq-head-text">
          <h2 className="bq-title">📬 홈페이지 문의</h2>
          <p className="bq-sub">
            imap.jistage.kr 상담·예약 신청이 여기로 바로 들어와요.
          </p>
        </div>
        <div className="bq-head-side">
          <span className={`bq-live ${liveInfo.tone}`}>
            <span className="bq-live-dot" aria-hidden="true" />
            {liveInfo.text}
            {syncedAt ? <em>{formatClock(syncedAt)} 기준</em> : null}
          </span>
          <button
            type="button"
            className="bq-refresh"
            onClick={() => refresh && refresh()}
            aria-label="문의 새로고침"
          >
            <RefreshCw size={14} />
            새로고침
          </button>
        </div>
      </div>

      {error && (
        <div className="bq-alert" role="alert">
          {error}
        </div>
      )}

      <div className="bq-stats" role="group" aria-label="문의 상태별 건수">
        <button
          type="button"
          className={`bq-stat pending${filter === 'pending' ? ' active' : ''}`}
          onClick={() => setFilter(filter === 'pending' ? 'all' : 'pending')}
        >
          <span className="bq-stat-label">신청 대기</span>
          <span className="bq-stat-value">{counts.pending}</span>
          <span className="bq-stat-foot">아직 확인 전</span>
        </button>
        <button
          type="button"
          className={`bq-stat confirmed${filter === 'confirmed' ? ' active' : ''}`}
          onClick={() => setFilter(filter === 'confirmed' ? 'all' : 'confirmed')}
        >
          <span className="bq-stat-label">예약 확정</span>
          <span className="bq-stat-value">{counts.confirmed}</span>
          <span className="bq-stat-foot">상담 약속됨</span>
        </button>
        <button
          type="button"
          className={`bq-stat completed${filter === 'completed' ? ' active' : ''}`}
          onClick={() => setFilter(filter === 'completed' ? 'all' : 'completed')}
        >
          <span className="bq-stat-label">상담 완료</span>
          <span className="bq-stat-value">{counts.completed}</span>
          <span className="bq-stat-foot">상담까지 마침</span>
        </button>
        <button
          type="button"
          className={`bq-stat all${filter === 'all' ? ' active' : ''}`}
          onClick={() => setFilter('all')}
        >
          <span className="bq-stat-label">전체 문의</span>
          <span className="bq-stat-value">{counts.all}</span>
          <span className="bq-stat-foot">취소 {counts.declined}건 포함</span>
        </button>
      </div>

      <div className="bq-toolbar">
        <div className="bq-filters" role="group" aria-label="상태별 보기">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`bq-chip${filter === item.key ? ' active' : ''}`}
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
            >
              {item.label}
              <b>{counts[item.key]}</b>
            </button>
          ))}
        </div>
        <label className="bq-search">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름·연락처·내용으로 찾기"
            aria-label="문의 검색"
          />
        </label>
      </div>

      {loading ? (
        <div className="bq-loading">문의 내역을 불러오는 중이에요…</div>
      ) : visible.length === 0 ? (
        <div className="bq-empty">
          <span className="bq-empty-icon" aria-hidden="true">
            <Inbox size={26} />
          </span>
          <h3>
            {bookings.length === 0
              ? '아직 홈페이지에서 들어온 문의가 없어요'
              : '조건에 맞는 문의가 없어요'}
          </h3>
          <p>
            {bookings.length === 0
              ? '홈페이지에서 상담·예약을 신청하면 새로고침 없이 이 화면에 바로 나타나요.'
              : '다른 상태를 골라 보거나 검색어를 지워 보세요.'}
          </p>
          {bookings.length === 0 && (
            <a
              className="bq-empty-link"
              href="https://imap.jistage.kr/"
              target="_blank"
              rel="noreferrer"
            >
              홈페이지 문의 화면 열어 보기 →
            </a>
          )}
        </div>
      ) : (
        <ul className="bq-list">
          {visible.map((row) => {
            const meta = statusMeta(row.status);
            const isNew = newIds.includes(row.id);
            const gap = dayGap(row.date);
            const gapText = gap === 0 ? '오늘' : gap === 1 ? '내일' : gap === 2 ? '모레' : '';
            const steps = NEXT_STEPS[row.status] || ['pending', 'completed', 'declined'];
            const isSaving = savingId === row.id;
            // 학생 카드(students_v1)와 전화번호·이름으로 이어 준다
            const matchedStudent = findStudentForInquiry(students, row);

            return (
              <li
                key={row.id}
                className={`bq-card ${isNew ? 'is-new' : ''} bq-tone-${meta.tone}`}
              >
                <div className="bq-card-head">
                  <div className="bq-who">
                    <span className={`bq-status ${meta.tone}`}>{meta.label}</span>
                    <h3 className="bq-name">
                      {row.name || '이름 없음'}
                      {row.name ? <span>님</span> : null}
                    </h3>
                    {isNew && <span className="bq-new">새 문의</span>}
                  </div>
                  <div className="bq-when">
                    <b>{formatCreated(row.createdAt)}</b>
                    <span>접수</span>
                  </div>
                </div>

                <div className="bq-contact">
                  <a className="bq-phone" href={row.phone ? `tel:${row.phone}` : undefined}>
                    <Phone size={14} aria-hidden="true" />
                    {row.phone || '연락처 없음'}
                  </a>
                  <span className="bq-contact-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="bq-contact-method">{contactMethodText(row)}</span>
                  {row.phone && (
                    <button
                      type="button"
                      className="bq-copy"
                      onClick={() => handleCopy(row)}
                      aria-label={`${row.name || '신청자'} 연락처 복사`}
                    >
                      {copiedId === row.id ? <Check size={13} /> : <Copy size={13} />}
                      <span className="bq-copy-text">
                        {copiedId === row.id ? '복사됨' : '번호 복사'}
                      </span>
                    </button>
                  )}
                </div>

                <dl className="bq-facts">
                  <div className="bq-fact">
                    <dt>희망 일시</dt>
                    <dd>
                      <b className="bq-hope">
                        {formatHope(row.date)} {row.time || ''}
                      </b>
                      {gapText && <em className={`bq-gap${gap === 0 ? ' today' : ''}`}>{gapText}</em>}
                    </dd>
                  </div>
                  <div className="bq-fact">
                    <dt>상담 유형</dt>
                    <dd>{inquiryType(row)}</dd>
                  </div>
                  <div className="bq-fact bq-fact-notes">
                    <dt>남긴 내용</dt>
                    <dd className={row.notes ? '' : 'is-empty'}>
                      {row.notes || '남긴 내용 없음'}
                    </dd>
                  </div>
                </dl>

                <div className="bq-student">
                  {matchedStudent ? (
                    <>
                      <span className="bq-student-state">
                        👤 학생 카드에 있어요
                        {matchedStudent.status !== 'active' ? (
                          <em className={`bq-student-tag ${matchedStudent.status}`}>
                            {studentStatusMeta(matchedStudent.status).label}
                          </em>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        className="bq-btn student"
                        onClick={() => onOpenStudent && onOpenStudent(matchedStudent.id)}
                      >
                        👤 학생 카드 보기
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="bq-student-state muted">아직 학생 카드에 없어요</span>
                      <button
                        type="button"
                        className="bq-btn student register"
                        onClick={() => onRegisterStudent && onRegisterStudent(row)}
                      >
                        👤 학생 카드로 등록
                      </button>
                    </>
                  )}
                </div>

                <div className="bq-card-foot">
                  <span className="bq-code">#{row.id}</span>
                  {confirmCancelId === row.id ? (
                    <div className="bq-confirm">
                      <p>예약을 취소로 바꿀까요? 홈페이지에서 그 시간이 다시 열려요.</p>
                      <div className="bq-confirm-btns">
                        <button
                          type="button"
                          className="bq-btn ghost"
                          onClick={() => setConfirmCancelId('')}
                        >
                          그냥 두기
                        </button>
                        <button
                          type="button"
                          className="bq-btn danger"
                          onClick={() => handleCancelConfirm(row)}
                          disabled={isSaving}
                        >
                          {isSaving ? '바꾸는 중…' : '예약 취소로'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bq-actions">
                      {savedId === row.id && (
                        <span className="bq-saved">
                          <Check size={13} /> 저장됨
                        </span>
                      )}
                      {isSaving && <span className="bq-saving">저장 중…</span>}
                      {steps.map((next) => (
                        <button
                          key={next}
                          type="button"
                          className={`bq-btn ${next}`}
                          onClick={() => handleAction(row, next)}
                          disabled={isSaving}
                        >
                          {ACTION_LABEL[next]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pendingCount > 0 && filter !== 'pending' && (
        <p className="bq-foot-note">
          신청 대기 {pendingCount}건 — 확인한 문의는 「예약 확정」이나 「상담 완료」로 바꿔 두면 돼요.
        </p>
      )}
    </section>
  );
}
