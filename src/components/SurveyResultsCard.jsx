import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Copy, ChevronDown, ChevronUp, Star, Link2, Inbox } from 'lucide-react';
import '../survey.css';

// imap.jistage.kr/survey/ 로 받은 「12월 하우스 콘서트 설문」 응답을 모아 보는 카드
// (상단 헤더 「📋 설문 결과」 버튼을 누르면 SurveyResultsModal 안에서 펼쳐 보인다 —
//  설문 기간이 끝나면 이 파일·Modal·useHouseSurvey 만 빼면 된다)
const SURVEY_URL = 'https://imap.jistage.kr/survey/';
const OPEN_KEY = 'imap.houseSurvey.open';

export const SURVEY_TRACK_META = {
  student: { label: '수강생', sub: '연주 참여자' },
  guest: { label: '초대 손님', sub: '관객' }
};

const RATING_LABEL = {
  1: '아쉬워요',
  2: '조금 아쉬워요',
  3: '보통이에요',
  4: '좋았어요',
  5: '아주 좋았어요'
};

// 설문 화면(3~6번)에 적힌 질문 그대로 — 수강생·초대 손님 갈래가 서로 다르다
// 카드에서는 주관식 문항을 차례로 1번부터 매겨 보여 준다 (응답 데이터 키는 q3~q6 그대로)
// 수강생 갈래의 「옆 홀 소리(음향)와 자리 배치」 문항(q4)은 카드에서 빼기로 해서
// 수강생은 세 문항(1·2·3), 초대 손님은 네 문항(1·2·3·4)으로 보인다
const QUESTIONS = {
  student: [
    {
      key: 'q3',
      num: '1',
      label: '무대 준비(연습·리허설·진행 안내)에서 좋았던 점·아쉬웠던 점'
    },
    {
      key: 'q5',
      num: '2',
      label: '무대에 서며 가장 기억에 남은 순간·새로 느낀 점'
    },
    {
      key: 'q6',
      num: '3',
      label: '다음 음악회에서 해 보고 싶은 곡·바라는 점'
    }
  ],
  guest: [
    {
      key: 'q3',
      num: '1',
      label: '가장 인상 깊었던 무대'
    },
    {
      key: 'q4',
      num: '2',
      label: '자리·소리(음향)·관람에 불편한 점은 없었나요?'
    },
    {
      key: 'q5',
      num: '3',
      label: '진행 시간(1시간 반)·순서지는 적당했나요?'
    },
    {
      key: 'q6',
      num: '4',
      label: '다시 오고 싶은 마음·스튜디오에 전하고 싶은 말'
    }
  ]
};

const FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'student', label: '수강생' },
  { key: 'guest', label: '초대 손님' }
];

// 한 번에 펼쳐 보이는 응답 수 — 응답이 많아도 창이 너무 길어지지 않게
const PAGE_SIZE = 5;

function two(n) {
  return String(n).padStart(2, '0');
}

// 한국 시간 기준 '12.14 21:18'
function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(d);
    const map = {};
    parts.forEach((part) => {
      map[part.type] = part.value;
    });
    return `${map.month}.${map.day} ${map.hour}:${map.minute}`;
  } catch (err) {
    return `${two(d.getMonth() + 1)}.${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
}

function readOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function Stars({ value, size = 16 }) {
  const filled = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span className="svr-stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          strokeWidth={2.2}
          className={i <= filled ? 'is-on' : 'is-off'}
          fill={i <= filled ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}

/**
 * 설문 결과 카드
 * survey : useHouseSurvey() 가 돌려주는 { rows, loading, error, updatedAt, counts, reload }
 * expandable : true 면 「결과 보기 / 접기」 토글을 단다 (창 안에서는 늘 펼친 채로 보여 준다)
 */
export default function SurveyResultsCard({ survey, expandable = false, titleId = 'houseSurveyTitle' }) {
  const {
    rows = [],
    loading = false,
    error = '',
    updatedAt = null,
    counts = { all: 0, student: 0, guest: 0 },
    reload
  } = survey || {};

  const [filter, setFilter] = useState('all');
  const [listCount, setListCount] = useState(PAGE_SIZE);
  const [open, setOpen] = useState(expandable ? readOpen : true);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (!expandable) return;
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0');
    } catch (e) {}
  }, [open, expandable]);

  const rated = rows.filter((row) => row.rating);
  const average = rated.length
    ? rated.reduce((sum, row) => sum + row.rating, 0) / rated.length
    : 0;

  const visible = useMemo(
    () => (filter === 'all' ? rows : rows.filter((row) => row.track === filter)),
    [rows, filter]
  );

  // 구분을 바꾸면 목록을 처음 다섯 건부터 다시 보여 준다
  useEffect(() => {
    setListCount(PAGE_SIZE);
  }, [filter]);

  const shown = visible.slice(0, listCount);

  const copyText = async (text, message) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(message);
        return;
      }
      throw new Error('clipboard unavailable');
    } catch (err) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(message);
      } catch (e) {
        showToast('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요.');
      }
    }
  };

  const copyLink = () => copyText(SURVEY_URL, '설문 링크를 복사했어요 ✓');

  const copyAll = () => {
    const lines = visible.map((row) => {
      const meta = SURVEY_TRACK_META[row.track];
      const head = [
        `${meta ? meta.label : '설문'} · ${row.name || '익명'}`,
        row.rating ? `만족도 ${row.rating}점 (${RATING_LABEL[row.rating]})` : '만족도 미응답',
        fmtTime(row.t)
      ].join(' · ');
      const answers = (QUESTIONS[row.track] || []).map((q) =>
        row[q.key] ? `${q.num}. ${row[q.key]}` : null
      );
      return [head, ...answers.filter(Boolean)].join('\n');
    });
    copyText(
      [`📋 12월 하우스 콘서트 설문 결과 (${visible.length}건)`, ...lines].join('\n\n'),
      `설문 응답 ${visible.length}건을 복사했어요 ✓`
    );
  };

  return (
    <section className={`svr-panel${expandable ? '' : ' is-flat'}`} aria-labelledby={titleId}>
      <div className="svr-panel-head">
        <div className="svr-title-wrap">
          <p className="svr-eyebrow">📋 12월 하우스 콘서트</p>
          <h3 className="svr-title" id={titleId}>
            설문 결과
            <span className="svr-source">설문 사이트로 받은 응답</span>
          </h3>
          <p className="svr-summary">
            {rows.length === 0 ? (
              loading ? (
                <span className="svr-summary-quiet">설문 응답을 불러오는 중이에요…</span>
              ) : (
                <span className="svr-summary-quiet">
                  아직 응답이 없어요 · 링크를 보내면 여기에 바로 모여요
                </span>
              )
            ) : (
              <>
                <span className="svr-sum-item">
                  응답 <b>{counts.all}건</b>
                </span>
                <span className="svr-sum-item">
                  평균 <b>{average.toFixed(1)}점</b>
                  {rated.length ? <Stars value={average} size={15} /> : null}
                </span>
                <span className="svr-sum-item">
                  수강생 {counts.student} · 손님 {counts.guest}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="svr-panel-actions">
          <button type="button" className="svr-btn outline" onClick={copyLink}>
            <Link2 size={15} />
            설문 링크
          </button>
          <button
            type="button"
            className="svr-btn outline"
            onClick={() => reload && reload(true)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'svr-spin' : ''} />
            새로고침
          </button>
          {expandable ? (
            <button
              type="button"
              className="svr-btn primary"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="houseSurveyBody"
            >
              {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              {open ? '접기' : '결과 보기'}
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="svr-error" role="alert">{error}</p> : null}

      {open ? (
        <div className="svr-body" id="houseSurveyBody">
          {rows.length > 0 ? (
            <div className="svr-toolbar">
              <div className="svr-filters" role="group" aria-label="응답 구분으로 보기">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`svr-chip${filter === item.key ? ' active' : ''}`}
                    onClick={() => setFilter(item.key)}
                    aria-pressed={filter === item.key}
                  >
                    {item.label}
                    <b>{counts[item.key]}</b>
                  </button>
                ))}
              </div>
              <div className="svr-tool-side">
                <span className="svr-updated">마지막 확인 {fmtTime(updatedAt)}</span>
                <button
                  type="button"
                  className="svr-btn copy"
                  onClick={copyAll}
                  disabled={!visible.length}
                >
                  <Copy size={15} />
                  답변 복사
                </button>
              </div>
            </div>
          ) : null}

          {loading && !rows.length ? (
            <p className="svr-loading">설문 응답을 불러오는 중이에요…</p>
          ) : rows.length === 0 ? (
            <div className="svr-empty">
              <span className="svr-empty-icon" aria-hidden="true">
                <Inbox size={28} />
              </span>
              <h4>아직 들어온 설문 응답이 없어요.</h4>
              <p>링크를 통해 응답이 들어오면 여기에 바로 모여요.</p>
              <button type="button" className="svr-btn primary" onClick={copyLink}>
                <Link2 size={16} />
                설문 링크 복사하기
              </button>
              <span className="svr-empty-url">{SURVEY_URL}</span>
            </div>
          ) : visible.length === 0 ? (
            <div className="svr-empty">
              <h4>이 구분으로는 아직 응답이 없어요.</h4>
              <p>「전체」를 눌러 다른 응답을 보거나, 링크를 다시 보내 보세요.</p>
            </div>
          ) : (
            <ul className="svr-list">
              {shown.map((row) => {
                const meta = SURVEY_TRACK_META[row.track];
                const questions = QUESTIONS[row.track] || [];
                return (
                  <li key={row.key} className={`svr-card svr-tone-${row.track}`}>
                    <div className="svr-card-head">
                      <div className="svr-who">
                        <span className={`svr-badge ${row.track}`}>
                          {meta.label}
                          <em>{meta.sub}</em>
                        </span>
                        <b className={`svr-name${row.name ? '' : ' anonymous'}`}>
                          {row.name || '익명'}
                          {row.name ? <span> 님</span> : null}
                        </b>
                      </div>
                      <span className="svr-card-time">{fmtTime(row.t)} 응답</span>
                    </div>

                    <div className="svr-score">
                      {row.rating ? (
                        <>
                          <Stars value={row.rating} />
                          <b>{row.rating}점</b>
                          <span>{RATING_LABEL[row.rating]}</span>
                        </>
                      ) : (
                        <span className="svr-score-none">별점은 남기지 않으셨어요</span>
                      )}
                    </div>

                    <dl className="svr-answers">
                      {questions.map((q) => (
                        <div key={q.key} className="svr-answer-row">
                          <dt>
                            <span className="svr-q-num" aria-hidden="true">{q.num}</span>
                            {q.label}
                          </dt>
                          <dd className={row[q.key] ? '' : 'is-empty'}>
                            {row[q.key] || '적지 않으셨어요'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}

          {rows.length > 0 && visible.length > shown.length ? (
            <button
              type="button"
              className="svr-btn more"
              onClick={() => setListCount((n) => n + PAGE_SIZE)}
            >
              응답 {visible.length - shown.length}건 더 보기
            </button>
          ) : null}
        </div>
      ) : null}

      {toast ? <div className="svr-toast">{toast}</div> : null}
    </section>
  );
}
