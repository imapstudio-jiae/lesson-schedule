import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Phone,
  Copy,
  Check,
  Pencil,
  Trash2,
  X,
  Users
} from 'lucide-react';
import { DAYS_OF_WEEK, LESSON_TYPES, TIME_SLOTS } from '../constants';
import {
  STUDENT_FILTERS,
  STUDENT_STATUSES,
  studentStatusMeta,
  formatWon,
  formatDateLabel,
  formatLessonTenure,
  TENURE_UPCOMING,
  formFromLessonType,
  todayStamp
} from '../studentDefaults';
import { useModalBack } from '../historyNav';
import '../student.css';

// 시간표 표(11:00~19:00)에 없는 늦은 시간도 카드에는 적을 수 있게 마지막 칸을 더 둔다
const TIME_OPTIONS = [...TIME_SLOTS, '19:30'];

const FREQ_OPTIONS = [
  '정규 주 1회',
  '주 2회',
  '정규 주 2회',
  '예약제 · 비고정',
  '보강 · 성인 앙상블',
  '일시 수업'
];

const SUBJECT_OPTIONS = [
  '클래식기타',
  '통기타',
  '일렉기타',
  '베이스기타',
  '드럼',
  '기타',
  '음악이론',
  '컴퓨터 음악'
];

function phoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

// ── 학생 추가 · 수정 창 ──
function StudentFormModal({ mode, initial, onClose, onSave, onDelete }) {
  const [form, setForm] = useState(() => ({
    name: initial?.name || '',
    status: initial?.status || 'active',
    subject: initial?.subject || '통기타',
    lessonType: initial?.lessonType || '1시간 정규 레슨',
    freq: initial?.freq || '정규 주 1회',
    day: initial?.day || '토',
    time: initial?.time || '13:00',
    schedule: initial?.schedule || '',
    fee: initial?.fee ?? 160000,
    phone: initial?.phone || '',
    parentPhone: initial?.parentPhone || '',
    parentLabel: initial?.parentLabel || '모',
    memo: initial?.memo || '',
    registeredAt: initial?.registeredAt || ''
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;

    const schedule = form.schedule.trim() || `${form.day} ${form.time}`;
    onSave({
      ...(initial?.id ? { id: initial.id } : {}),
      ...form,
      name,
      schedule,
      form: formFromLessonType(form.lessonType),
      fee: Number(String(form.fee).replace(/[^\d]/g, '')) || 0,
      phone: form.phone.trim(),
      parentPhone: form.parentPhone.trim(),
      memo: form.memo.trim(),
      registeredAt: form.registeredAt || initial?.registeredAt || todayStamp()
    });
  };

  return (
    <div className="stu-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="stu-modal" onSubmit={handleSubmit}>
        <div className="stu-modal-head">
          <h3>{mode === 'add' ? '새 학생 추가' : '학생 정보 수정'}</h3>
          <button type="button" className="stu-icon-btn" onClick={onClose} aria-label="닫기">
            <X size={17} />
          </button>
        </div>

        <div className="stu-form-grid">
          <label className="stu-field stu-field-wide">
            <span>학생 이름</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="예: 김하늘"
              autoFocus
              required
            />
          </label>

          <div className="stu-field stu-field-wide">
            <span>상태</span>
            <div className="stu-status-picker" role="group" aria-label="학생 상태">
              {STUDENT_STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`stu-status-option ${s.key}${form.status === s.key ? ' active' : ''}`}
                  onClick={() => set('status', s.key)}
                  aria-pressed={form.status === s.key}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="stu-field">
            <span>악기 · 과목</span>
            <select value={form.subject} onChange={(e) => set('subject', e.target.value)}>
              {SUBJECT_OPTIONS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>

          <label className="stu-field">
            <span>수업 형태</span>
            <select value={form.lessonType} onChange={(e) => set('lessonType', e.target.value)}>
              {LESSON_TYPES.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>

          <label className="stu-field">
            <span>수업 주기</span>
            <select value={form.freq} onChange={(e) => set('freq', e.target.value)}>
              {FREQ_OPTIONS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>

          <label className="stu-field">
            <span>월 수강료 (원)</span>
            <input
              type="text"
              inputMode="numeric"
              value={new Intl.NumberFormat('ko-KR').format(Number(form.fee) || 0)}
              onChange={(e) => set('fee', e.target.value.replace(/[^\d]/g, '').slice(0, 9))}
            />
          </label>

          <label className="stu-field">
            <span>정규 요일</span>
            <select value={form.day} onChange={(e) => set('day', e.target.value)}>
              {DAYS_OF_WEEK.map((d) => (
                <option key={d.key} value={d.short}>{d.short}요일</option>
              ))}
            </select>
          </label>

          <label className="stu-field">
            <span>정규 시간</span>
            <select value={form.time} onChange={(e) => set('time', e.target.value)}>
              {TIME_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>

          <label className="stu-field stu-field-wide">
            <span>첫 레슨 시작일</span>
            <div className="stu-date-row">
              <input
                type="date"
                value={form.registeredAt || ''}
                onChange={(e) => set('registeredAt', e.target.value)}
                aria-label="첫 레슨 시작일"
              />
              <em
                className={`stu-date-hint${form.registeredAt && formatLessonTenure(form.registeredAt) === TENURE_UPCOMING ? ' upcoming' : ''}`}
              >
                {form.registeredAt
                  ? formatLessonTenure(form.registeredAt) || '날짜를 확인해 주세요'
                  : '비워 두면 저장할 때 오늘 날짜로 기록해요'}
              </em>
            </div>
          </label>

          <label className="stu-field stu-field-wide">
            <span>정규 시간 메모 (비워 두면 요일·시간으로 채워요)</span>
            <input
              type="text"
              value={form.schedule}
              onChange={(e) => set('schedule', e.target.value)}
              placeholder="예: 화 14:00 · 토 15:10 (성인 앙상블)"
            />
          </label>

          <label className="stu-field stu-field-wide">
            <span>학생 연락처</span>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="010-0000-0000"
            />
          </label>

          <label className="stu-field">
            <span>보호자 관계</span>
            <select value={form.parentLabel} onChange={(e) => set('parentLabel', e.target.value)}>
              <option value="모">모</option>
              <option value="부">부</option>
              <option value="기타">기타</option>
            </select>
          </label>

          <label className="stu-field">
            <span>보호자 연락처</span>
            <input
              type="tel"
              value={form.parentPhone}
              onChange={(e) => set('parentPhone', e.target.value)}
              placeholder="010-0000-0000"
            />
          </label>

          <label className="stu-field stu-field-wide">
            <span>메모</span>
            <textarea
              rows={3}
              value={form.memo}
              onChange={(e) => set('memo', e.target.value)}
              placeholder="교재 · 곡 · 결석/보강 · 합주 포함 여부 등"
            />
          </label>
        </div>

        <div className="stu-modal-foot">
          {mode === 'edit' ? (
            <button
              type="button"
              className={`stu-btn danger${confirmDelete ? ' confirming' : ''}`}
              onClick={() => (confirmDelete ? onDelete(initial.id) : setConfirmDelete(true))}
              onBlur={() => setConfirmDelete(false)}
            >
              <Trash2 size={14} />
              {confirmDelete ? '정말 삭제할까요?' : '삭제'}
            </button>
          ) : (
            <span />
          )}
          <div className="stu-modal-actions">
            <button type="button" className="stu-btn ghost" onClick={onClose}>취소</button>
            <button type="submit" className="stu-btn primary">
              {mode === 'add' ? '추가하기' : '저장하기'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

// ── 연락처 한 줄 (tel: + 복사) ──
function ContactRow({ label, phone, copyKey, copiedKey, onCopy, mutedText = '번호 없음' }) {
  return (
    <div className="stu-contact">
      <span className="stu-contact-label">{label}</span>
      {phone ? (
        <>
          <a className="stu-phone" href={`tel:${phoneDigits(phone)}`}>
            <Phone size={13} aria-hidden="true" />
            {phone}
          </a>
          <button
            type="button"
            className="stu-copy"
            onClick={() => onCopy(phone, copyKey)}
            aria-label={`${label} 연락처 복사`}
          >
            {copiedKey === copyKey ? <Check size={12} /> : <Copy size={12} />}
            {copiedKey === copyKey ? '복사됨' : '복사'}
          </button>
        </>
      ) : (
        <span className="stu-muted">{mutedText}</span>
      )}
    </div>
  );
}

export default function StudentPage({
  students = [],
  focusStudentId = '',
  onSaveStudent,
  onDeleteStudent
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // { mode: 'add' | 'edit', student }
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const copyTimer = useRef(null);

  // 휴대폰 뒤로 가기: 열린 학생 창부터 닫히도록 히스토리에 연결
  const closeEditing = useModalBack(Boolean(editing), () => setEditing(null));

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // 문의에서 넘어온 학생은 화면 가운데로 데려온다
  useEffect(() => {
    if (!focusStudentId) return;
    const el = document.getElementById(`student-card-${focusStudentId}`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [focusStudentId]);

  const counts = useMemo(() => {
    const base = { all: students.length, active: 0, paused: 0, trial: 0 };
    students.forEach((s) => {
      if (base[s.status] !== undefined) base[s.status] += 1;
    });
    return base;
  }, [students]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = students.filter((s) => {
      if (filter !== 'all' && s.status !== filter) return false;
      if (!q) return true;
      const hay = [s.name, s.phone, s.parentPhone, s.memo, s.subject, s.schedule, s.freq, s.form]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    // 첫 레슨이 오래된 학생부터 — 미기록은 맨 뒤, 같은 날짜면 이름 가나다순
    return list.slice().sort((a, b) => {
      const da = String(a.registeredAt || '');
      const db = String(b.registeredAt || '');
      if (da !== db) {
        if (!da) return 1;
        if (!db) return -1;
        return da < db ? -1 : 1;
      }
      return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    });
  }, [students, filter, query]);

  const handleCopy = async (value, key) => {
    const text = String(value || '');
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const input = document.createElement('textarea');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedKey(key);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedKey(''), 1800);
    } catch (e) {
      setCopiedKey('');
    }
  };

  const handleSave = (student) => {
    onSaveStudent && onSaveStudent(student);
    closeEditing();
  };

  const handleDelete = (id) => {
    onDeleteStudent && onDeleteStudent(id);
    closeEditing();
  };

  return (
    <section className="stu-page">
      <div className="stu-head">
        <div className="stu-head-text">
          <h2 className="stu-title">👤 학생 카드</h2>
          <p className="stu-sub">
            연락처·수업 정보·정규 시간을 한 장에 모았어요. 카드에서 바로 전화·문자 번호를 복사할 수 있어요.
          </p>
        </div>
        <button type="button" className="stu-btn primary" onClick={() => setEditing({ mode: 'add', student: null })}>
          <Plus size={15} />
          새 학생 추가
        </button>
      </div>

      <div className="stu-toolbar">
        <div className="stu-filters" role="group" aria-label="상태별 보기">
          {STUDENT_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`stu-chip${filter === item.key ? ' active' : ''}`}
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
            >
              {item.label}
              <b>{counts[item.key] ?? 0}</b>
            </button>
          ))}
        </div>
        <label className="stu-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름 · 연락처 · 메모 · 과목으로 찾기"
            aria-label="학생 검색"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="stu-empty">
          <span className="stu-empty-icon" aria-hidden="true">
            <Users size={26} />
          </span>
          <h3>{students.length === 0 ? '아직 등록된 학생이 없어요' : '조건에 맞는 학생이 없어요'}</h3>
          <p>
            {students.length === 0
              ? '「새 학생 추가」로 첫 학생을 등록하거나, 홈페이지 문의에서 「학생 카드로 등록」을 눌러 주세요.'
              : '다른 상태를 골라 보거나 검색어를 지워 보세요.'}
          </p>
        </div>
      ) : (
        <ul className="stu-grid">
          {visible.map((s) => {
            const meta = studentStatusMeta(s.status);
            const focused = focusStudentId && focusStudentId === s.id;
            return (
              <li key={s.id}>
                <article
                  id={`student-card-${s.id}`}
                  className={`stu-card stu-status-${s.status}${focused ? ' is-focused' : ''}`}
                >
                  <div className="stu-card-head">
                    <span className="stu-avatar" aria-hidden="true">{s.name.slice(0, 1)}</span>
                    <div className="stu-head-text">
                      <h3 className="stu-name">{s.name}</h3>
                      <div className="stu-tags">
                        <span className={`stu-badge ${s.status}`}>{meta.label}</span>
                        {s.subject ? <span className="stu-subject">{s.subject}</span> : null}
                      </div>
                    </div>
                  </div>

                  <dl className="stu-facts">
                    <div className="stu-fact">
                      <dt>수업</dt>
                      <dd>{s.form}{s.freq ? ` · ${s.freq}` : ''}</dd>
                    </div>
                    <div className="stu-fact">
                      <dt>정규 시간</dt>
                      <dd className="stu-time">{s.schedule || [s.day, s.time].filter(Boolean).join(' ') || '미정'}</dd>
                    </div>
                    <div className="stu-fact">
                      <dt>월 수강료</dt>
                      <dd className="stu-fee">{formatWon(s.fee)}</dd>
                    </div>
                    <div className="stu-fact">
                      <dt>첫 레슨</dt>
                      <dd className="stu-since">
                        {s.registeredAt ? (
                          <>
                            <span className="stu-since-date">{formatDateLabel(s.registeredAt)}</span>
                            {formatLessonTenure(s.registeredAt) ? (
                              <span
                                className={`stu-tenure${formatLessonTenure(s.registeredAt) === TENURE_UPCOMING ? ' upcoming' : ''}`}
                              >
                                {formatLessonTenure(s.registeredAt)}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="stu-muted">미기록</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="stu-contacts">
                    <ContactRow
                      label="학생"
                      phone={s.phone}
                      copyKey={`${s.id}-phone`}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                      mutedText="학생 번호 없음"
                    />
                    <ContactRow
                      label={`보호자 ${s.parentLabel || '모'}`}
                      phone={s.parentPhone}
                      copyKey={`${s.id}-parent`}
                      copiedKey={copiedKey}
                      onCopy={handleCopy}
                      mutedText="보호자 번호 없음"
                    />
                  </div>

                  {s.memo ? <p className="stu-memo">{s.memo}</p> : null}

                  <div className="stu-card-foot">
                    <button
                      type="button"
                      className="stu-btn small"
                      onClick={() => setEditing({ mode: 'edit', student: s })}
                    >
                      <Pencil size={13} />
                      수정
                    </button>
                    <button
                      type="button"
                      className={`stu-btn small ghost-danger${deleteConfirmId === s.id ? ' confirming' : ''}`}
                      onClick={() => {
                        if (deleteConfirmId === s.id) {
                          handleDelete(s.id);
                          setDeleteConfirmId('');
                        } else {
                          setDeleteConfirmId(s.id);
                        }
                      }}
                      onBlur={() => setDeleteConfirmId('')}
                    >
                      <Trash2 size={13} />
                      {deleteConfirmId === s.id ? '정말 삭제할까요?' : '삭제'}
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <StudentFormModal
          mode={editing.mode}
          initial={editing.student}
          onClose={closeEditing}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      ) : null}
    </section>
  );
}
