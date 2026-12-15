import React, { useMemo, useState } from 'react';
import { X, CalendarPlus, Wallet, CheckCircle2 } from 'lucide-react';
import { DAYS_OF_WEEK, LESSON_TYPES, TIME_SLOTS } from '../constants';
import {
  STUDENT_STATUSES,
  inquiryHopeText,
  studentDraftFromInquiry
} from '../studentDefaults';
import '../student.css';

const TIME_OPTIONS = [...TIME_SLOTS, '19:30'];

const FREQ_OPTIONS = [
  '정규 주 1회',
  '주 2회',
  '정규 주 2회',
  '예약제 · 비고정',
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

const DAY_KEY_BY_SHORT = DAYS_OF_WEEK.reduce((acc, d) => {
  acc[d.short] = d.key;
  return acc;
}, {});

function dayShortOf(key) {
  const found = DAYS_OF_WEEK.find((d) => d.key === key);
  return found ? found.short : '토';
}

function won(n) {
  return `${new Intl.NumberFormat('ko-KR').format(Math.round(Number(n) || 0))}원`;
}

// ── 홈페이지 문의 → 학생 카드 등록 창 ──
export default function StudentRegisterModal({
  inquiry,
  yearMonthLabel,
  saving = false,
  onClose,
  onSubmit
}) {
  const draft = useMemo(() => studentDraftFromInquiry(inquiry || {}), [inquiry]);

  const [form, setForm] = useState(() => ({
    name: draft.name,
    phone: draft.phone,
    parentPhone: '',
    parentLabel: '모',
    status: 'trial',
    subject: draft.subject || '통기타',
    lessonType: '1시간 정규 레슨',
    freq: '정규 주 1회',
    day: dayShortOf(draft.day),
    time: draft.time || '15:00',
    fee: 160000,
    memo: draft.memo
  }));
  const [addToSchedule, setAddToSchedule] = useState(true);
  const [addToFees, setAddToFees] = useState(true);
  const [completeInquiry, setCompleteInquiry] = useState(true);

  const status = inquiry?.status || 'pending';
  const canComplete = status === 'pending' || status === 'confirmed';

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name || saving) return;

    onSubmit && onSubmit({
      student: {
        name,
        status: form.status,
        subject: form.subject,
        lessonType: form.lessonType,
        freq: form.freq,
        day: form.day,
        time: form.time,
        schedule: `${form.day} ${form.time}`,
        fee: Number(String(form.fee).replace(/[^\d]/g, '')) || 0,
        phone: form.phone.trim(),
        parentPhone: form.parentPhone.trim(),
        parentLabel: form.parentLabel,
        memo: form.memo.trim(),
        registeredAt: ''
      },
      day: form.day,
      dayKey: DAY_KEY_BY_SHORT[form.day] || 'sat',
      time: form.time,
      addToSchedule,
      addToFees,
      completeInquiry: canComplete && completeInquiry
    });
  };

  return (
    <div className="stu-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="stu-modal stu-reg-modal" onSubmit={handleSubmit}>
        <div className="stu-modal-head">
          <h3>👤 학생 카드로 등록</h3>
          <button type="button" className="stu-icon-btn" onClick={onClose} aria-label="닫기">
            <X size={17} />
          </button>
        </div>

        <div className="stu-reg-summary">
          <div className="stu-reg-summary-head">
            <b>{inquiry?.name || '이름 없음'}{inquiry?.name ? '님' : ''}</b>
            <span className="stu-reg-code">#{inquiry?.id || '문의'}</span>
          </div>
          <p>
            {inquiryHopeText(inquiry)} {inquiry?.time || ''} 희망 · {inquiry?.type || inquiry?.mainType || '상담 신청'}
          </p>
          {inquiry?.notes ? <p className="stu-reg-notes">“{inquiry.notes}”</p> : null}
        </div>

        <div className="stu-form-grid">
          <label className="stu-field">
            <span>학생 이름</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              required
              autoFocus
            />
          </label>

          <label className="stu-field">
            <span>상태</span>
            <select value={form.status} onChange={(e) => set('status', e.target.value)}>
              {STUDENT_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </label>

          <label className="stu-field">
            <span>학생 연락처</span>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="010-0000-0000"
            />
          </label>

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
            <span>보호자 관계</span>
            <select value={form.parentLabel} onChange={(e) => set('parentLabel', e.target.value)}>
              <option value="모">모</option>
              <option value="부">부</option>
              <option value="기타">기타</option>
            </select>
          </label>

          <label className="stu-field stu-field-wide">
            <span>보호자 연락처 (선택)</span>
            <input
              type="tel"
              value={form.parentPhone}
              onChange={(e) => set('parentPhone', e.target.value)}
              placeholder="010-0000-0000"
            />
          </label>

          <label className="stu-field stu-field-wide">
            <span>첫 메모 (희망 일시·상담 내용이 채워져 있어요)</span>
            <textarea
              rows={3}
              value={form.memo}
              onChange={(e) => set('memo', e.target.value)}
            />
          </label>
        </div>

        <div className="stu-reg-checks">
          <label className={`stu-check${addToSchedule ? ' on' : ''}`}>
            <input
              type="checkbox"
              checked={addToSchedule}
              onChange={(e) => setAddToSchedule(e.target.checked)}
            />
            <span className="stu-check-body">
              <b><CalendarPlus size={14} aria-hidden="true" /> {yearMonthLabel} 시간표에도 바로 추가</b>
              <em>
                {form.day}요일 {form.time} 칸에 수업 카드가 생겨요
                {form.time === '19:30' ? ' · 표는 19:00까지라 19:30 카드는 표에 보이지 않아요' : ''}
              </em>
            </span>
          </label>

          <label className={`stu-check${addToFees ? ' on' : ''}`}>
            <input
              type="checkbox"
              checked={addToFees}
              onChange={(e) => setAddToFees(e.target.checked)}
            />
            <span className="stu-check-body">
              <b><Wallet size={14} aria-hidden="true" /> {yearMonthLabel} 레슨비 정산 명단에도 추가</b>
              <em>{won(form.fee)} 한 줄로 정산 명단에 들어가요 (이미 있으면 넣지 않아요)</em>
            </span>
          </label>

          {canComplete ? (
            <label className={`stu-check${completeInquiry ? ' on' : ''}`}>
              <input
                type="checkbox"
                checked={completeInquiry}
                onChange={(e) => setCompleteInquiry(e.target.checked)}
              />
              <span className="stu-check-body">
                <b><CheckCircle2 size={14} aria-hidden="true" /> 문의 상태를 ‘상담 완료’로 바꾸기</b>
                <em>문의 목록에서 상담 완료로 옮겨져요</em>
              </span>
            </label>
          ) : null}
        </div>

        <div className="stu-modal-foot">
          <span />
          <div className="stu-modal-actions">
            <button type="button" className="stu-btn ghost" onClick={onClose}>취소</button>
            <button type="submit" className="stu-btn primary" disabled={saving}>
              {saving ? '저장 중…' : '학생 카드로 등록'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
