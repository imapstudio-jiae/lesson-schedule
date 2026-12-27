import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header, { SHOW_CONCERT_TAB } from './components/Header';
import NoticeBanner from './components/NoticeBanner';
import TimetableGrid from './components/TimetableGrid';
import LessonModal from './components/LessonModal';
import MemoCardsSection from './components/MemoCardsSection';
import MemoDetailModal from './components/MemoDetailModal';
import FeePage from './components/FeePage';
import ConcertPage from './components/ConcertPage';
import BookingInquiriesPage from './components/BookingInquiriesPage';
import ChangeRequestsPage from './components/ChangeRequestsPage';
import StudentPage from './components/StudentPage';
import StudentRegisterModal from './components/StudentRegisterModal';
import SurveyResultsModal from './components/SurveyResultsModal';

import { 
  getStoredStudioId, 
  subscribeToMonthData, 
  saveMonthDataToFirestore 
} from './firebase';

import { 
  getDefaultMemoCards, 
  getDefaultNotice, 
  getDefaultLessons 
} from './constants';

import { realtimeSync } from './realtimeSync';
import { getSupabaseData, saveSupabaseData, listKeys } from './supabase';
import { normalizeFeeData, feeStorageKey, DEFAULT_SESSION_GOAL } from './feeDefaults';
import {
  STUDENTS_KEY,
  defaultStudents,
  normalizeStudentsData,
  studentsPayload,
  loadLocalStudents,
  saveLocalStudents,
  todayStamp,
  formFromLessonType
} from './studentDefaults';
import useBookingInquiries from './useBookingInquiries';
import useHouseSurvey from './useHouseSurvey';
import ToastNotification from './components/ToastNotification';
import {
  initHistoryNav,
  pushTabState,
  closeAllModals,
  useModalBack
} from './historyNav';

// ── 새 달 자동 승계 도우미 ──
// 앱에 들어 있는 기본 예시 카드(템플릿)인지 판별한다. 예시 그대로인 달은
// 「아직 그 달에 맞게 손대지 않은 달」로 보고 직전 달 실제 카드를 이어받는다.
// (Supabase jsonb는 키 순서를 바꿔 저장하므로 키 순서를 무시하고 비교한다)
function normalizeForCompare(value) {
  if (Array.isArray(value)) return value.map(normalizeForCompare);
  if (value && typeof value === 'object') {
    return Object.keys(value).sort().reduce((acc, key) => {
      acc[key] = normalizeForCompare(value[key]);
      return acc;
    }, {});
  }
  return value;
}

function isUntouchedMemoCards(cards) {
  if (!Array.isArray(cards)) return true; // 카드 값 자체가 없음 → 새 달로 본다
  if (cards.length === 0) return false; // 사용자가 카드를 모두 지운 상태는 그대로 존중
  try {
    return JSON.stringify(normalizeForCompare(cards)) === JSON.stringify(normalizeForCompare(getDefaultMemoCards()));
  } catch (e) {
    return false;
  }
}

function cloneCards(cards) {
  try {
    return JSON.parse(JSON.stringify(cards));
  } catch (e) {
    return cards;
  }
}

export default function App({ onLock }) {
  // 현재 날짜 기준
  const initialDate = new Date();
  const [currentYear, setCurrentYear] = useState(initialDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initialDate.getMonth() + 1);

  // 상단 페이지 탭: 'schedule' (📅 시간표) | 'students' (👤 학생) | 'concert' (🎤 공연 기획) | 'inquiries' (📬 홈페이지 문의) | 'changes' (📝 변경 접수) | 'fees' (💰 레슨비 정산)
  const [activeTab, setActiveTab] = useState('schedule');
  // '공연' 탭 숨김 상태(SHOW_CONCERT_TAB = false)에서는 'concert' 로 들어와도(뒤로 가기·옛 히스토리) 시간표로 되돌린다.
  const normalizeTab = (tab) => (tab === 'concert' && !SHOW_CONCERT_TAB ? 'schedule' : tab);

  // 스튜디오 기본 정보
  const [studioId, setStudioId] = useState(getStoredStudioId());
  const [studioTitle, setStudioTitle] = useState(() => {
    const saved = localStorage.getItem('music_studio_title');
    if (!saved || saved.includes('스튜디오') || saved.includes('시간표') || saved === '라르고 음악 스튜디오' || saved === 'IMAP 음악 스튜디오') {
      try {
        localStorage.setItem('music_studio_title', 'IMAP Studio');
      } catch (e) {
        console.warn('LocalStorage access error:', e);
      }
      return 'IMAP Studio';
    }
    return saved;
  });

  // 현재 월 포맷 (YYYY-MM)
  const yearMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
  const yearMonthLabel = `${currentYear}년 ${currentMonth}월`;

  // 월별 스케줄 데이터 상태
  const [notice, setNotice] = useState('');
  const [lessons, setLessons] = useState({});
  const [memoCards, setMemoCards] = useState([]);

  // 학생별 지난 수업 메모/진도 이력(History) 상태
  const [studentHistories, setStudentHistories] = useState(() => {
    try {
      const saved = localStorage.getItem('music_studio_student_histories');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse student histories:', e);
    }
    return {
      '최수연': [
        { id: 'h-1', date: '2026.10.12 14:00', lessonType: '40분 정규 레슨', memo: '쇼팽 녹턴 9-2 도입부 루바토 및 페달링 점검', day: 'mon', time: '13:00' },
        { id: 'h-2', date: '2026.10.05 13:00', lessonType: '40분 정규 레슨', memo: '하농 38번 아르페지오 템포 112 완성, 악보 리딩 지도', day: 'mon', time: '13:00' }
      ],
      '박준혁': [
        { id: 'h-3', date: '2026.10.07 15:00', lessonType: '성인 그룹 레슨', memo: '재즈 기본 2-5-1 보이싱 텐션 코드 복습', day: 'mon', time: '14:30' }
      ],
      '윤채원': [
        { id: 'h-4', date: '2026.10.10 13:30', lessonType: '1시간 정규 레슨', memo: '발트슈타인 1악장 발전부 왼손 트릴 테크닉 릴리즈 훈련', day: 'fri', time: '13:00' }
      ]
    };
  });
  
  // 모달 상태 (레슨 등록/수정 모달 및 메모 세부 모달)
  const [lessonModalCell, setLessonModalCell] = useState(null);
  const [selectedMemoDetail, setSelectedMemoDetail] = useState(null); // { card, item }

  // 휴대폰 뒤로 가기: 열린 모달 → 이전 탭 순서로 되돌아가고, 앱은 바로 꺼지지 않는다.
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    initHistoryNav(activeTabRef.current);

    const handlePopState = (event) => {
      const state = event.state && typeof event.state === 'object' ? event.state : {};
      if (state.nav === 'tab') {
        closeAllModals();
        const tab = normalizeTab(state.tab || 'schedule');
        activeTabRef.current = tab;
        setActiveTab(tab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleChangeTab = useCallback((tab) => {
    if (!tab || tab === activeTabRef.current) return;
    if (tab === 'concert' && !SHOW_CONCERT_TAB) return;
    closeAllModals();
    pushTabState(tab);
    activeTabRef.current = tab;
    setActiveTab(tab);
  }, []);

  // 모달을 닫는 모든 경로(닫기·저장·취소·배경 터치)에서 히스토리 칸까지 함께 정리
  const closeLessonModal = useModalBack(Boolean(lessonModalCell), () => setLessonModalCell(null));
  const closeMemoDetailModal = useModalBack(Boolean(selectedMemoDetail), () => setSelectedMemoDetail(null));

  // 실시간 알림 팝업 및 변경 셀 반짝임(하이라이트) 상태
  const [toasts, setToasts] = useState([]);
  const [highlightedSlotKeys, setHighlightedSlotKeys] = useState([]);
  const lessonsRef = useRef(lessons);
  useEffect(() => {
    lessonsRef.current = lessons;
  }, [lessons]);

  // 알림 토스트 추가
  const addToast = useCallback((toast) => {
    const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newToast = { id, timeStr, ...toast };

    setToasts((prev) => [newToast, ...prev].slice(0, 5));

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 홈페이지(imap.jistage.kr) 상담·예약 문의 — 새 문의가 들어오면 어느 탭에 있든 알림
  const handleNewInquiry = useCallback((row) => {
    const who = (row && row.name) || '신청자';
    const what = (row && (row.type || row.mainType)) || '상담 신청';
    addToast({
      title: '새 홈페이지 문의',
      message: `${who}님 · ${what}`,
      type: 'lesson'
    });
  }, [addToast]);

  const inquiries = useBookingInquiries(handleNewInquiry);

  // 📋 12월 하우스 콘서트 설문 결과 — 헤더 뱃지와 펼친 창이 같은 응답을 함께 쓴다
  const houseSurvey = useHouseSurvey();
  const [surveyOpen, setSurveyOpen] = useState(false);
  const closeSurveyModal = useModalBack(surveyOpen, () => setSurveyOpen(false));

  // ── 👤 학생 카드 (studio_schedule 의 students_v1 · 이 기기에는 보조 백업만) ──
  const [students, setStudents] = useState(() => loadLocalStudents() || defaultStudents());
  const [focusStudentId, setFocusStudentId] = useState('');
  const [registerInquiry, setRegisterInquiry] = useState(null); // 홈페이지 문의 → 학생 카드 등록 창
  const [registerSaving, setRegisterSaving] = useState(false);
  const focusTimerRef = useRef(null);

  // 등록 창도 휴대폰 뒤로 가기로 닫히게 (히스토리 칸 정리 포함)
  const closeRegisterModal = useModalBack(Boolean(registerInquiry), () => setRegisterInquiry(null));

  // 학생 명단 저장: 화면 + 이 기기 + 클라우드(students_v1) + 다른 기기 실시간
  const persistStudents = useCallback((list) => {
    setStudents(list);
    saveLocalStudents(list);
    const payload = studentsPayload(list);
    realtimeSync.broadcastUpdate(STUDENTS_KEY, payload);
    saveSupabaseData(STUDENTS_KEY, payload).catch(() => {});
  }, []);

  // 학생 명단 첫 불러오기 — 클라우드에 저장된 명단이 있으면 그것으로 맞춘다
  useEffect(() => {
    let cancelled = false;

    getSupabaseData(STUDENTS_KEY).then((cloud) => {
      if (cancelled) return;
      const list = normalizeStudentsData(cloud);
      if (list && list.length) {
        setStudents(list);
        saveLocalStudents(list);
      }
    });

    const unsubscribe = realtimeSync.subscribe(({ payloadKey, data }) => {
      if (payloadKey !== STUDENTS_KEY || !data) return;
      const list = normalizeStudentsData(data);
      if (list) {
        setStudents(list);
        saveLocalStudents(list);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      clearTimeout(focusTimerRef.current);
    };
  }, []);

  // 무한 업데이트 루프 방지용 플래그
  const isRemoteUpdating = useRef(false);

  // 로컬 스토리지 키 생성
  const getStorageKey = useCallback((ym) => {
    return `studio_${studioId}_month_${ym}`;
  }, [studioId]);

  // 이전 달의 YYYY-MM 키 계산 유틸
  const getPrevYearMonthKey = useCallback((ym) => {
    const [y, m] = ym.split('-').map(Number);
    const prevMonth = m === 1 ? 12 : m - 1;
    const prevYear = m === 1 ? y - 1 : y;
    return `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
  }, []);

  // 이전 달 레슨 데이터를 복사 (메모는 비우고 스케줄 구조만 가져오기)
  const copyLessonsFromPrevMonth = useCallback((ym) => {
    const prevYm = getPrevYearMonthKey(ym);
    const prevRaw = localStorage.getItem(getStorageKey(prevYm));
    if (!prevRaw) return {};

    try {
      const prevData = JSON.parse(prevRaw);
      const prevLessons = prevData.lessons;
      if (!prevLessons || typeof prevLessons !== 'object') return {};

      // 레슨 구조만 복사하고 memo(수업 진도 메모)는 초기화
      const copiedLessons = {};
      Object.entries(prevLessons).forEach(([slotKey, lesson]) => {
        copiedLessons[slotKey] = {
          ...lesson,
          id: `l-copy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          memo: ''  // 메모는 새 달에서 새로 작성
        };
      });
      return copiedLessons;
    } catch (e) {
      console.warn('이전 달 레슨 복사 실패:', e);
      return {};
    }
  }, [getStorageKey, getPrevYearMonthKey]);

  // 저장된 레슨 데이터를 새 달 보드로 복사 (수업 진도 메모만 비우고 학생·시간·형태는 그대로)
  const copyLessonsFromData = useCallback((sourceLessons) => {
    if (!sourceLessons || typeof sourceLessons !== 'object') return {};
    const copiedLessons = {};
    Object.entries(sourceLessons).forEach(([slotKey, lesson]) => {
      if (!lesson || typeof lesson !== 'object') return;
      copiedLessons[slotKey] = {
        ...lesson,
        id: `l-copy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        memo: ''  // 메모는 새 달에서 새로 작성
      };
    });
    return copiedLessons;
  }, []);

  // 이 기기(로컬 캐시)에서 ym보다 앞선 달 중, 가장 최근에 저장된 달 데이터를 찾는다
  const findLatestLocalMonthData = useCallback((ym) => {
    const prefix = `studio_${studioId}_month_`;
    const monthKeys = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i) || '';
        if (!key.startsWith(prefix)) continue;
        const mk = key.slice(prefix.length);
        if (!/^\d{4}-\d{2}$/.test(mk) || mk >= ym) continue;
        monthKeys.push(mk);
      }
    } catch (e) {
      return null;
    }
    monthKeys.sort().reverse();

    for (const mk of monthKeys) {
      try {
        const parsed = JSON.parse(localStorage.getItem(`${prefix}${mk}`) || 'null');
        if (!parsed) continue;
        const hasLessons = parsed.lessons && Object.keys(parsed.lessons).length > 0;
        const hasCards = !isUntouchedMemoCards(parsed.memoCards);
        if (hasLessons || hasCards) return { ...parsed, monthKey: mk };
      } catch (e) {
        // 저장된 한 달이 깨졌으면 그 앞 달로 넘어간다
      }
    }
    return null;
  }, [studioId]);

  // 월별 초기 데이터 불러오기 (로컬 캐시)
  const loadLocalMonthData = useCallback((ym, ymLabel) => {
    const raw = localStorage.getItem(getStorageKey(ym));
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        let currentNotice = parsed.notice ?? getDefaultNotice(ymLabel);
        if (typeof currentNotice === 'string' && currentNotice.includes('•')) {
          currentNotice = getDefaultNotice(ymLabel);
        }

        let loadedCards = parsed.memoCards ?? getDefaultMemoCards();
        // 첫 번째 카드가 '특수 일정'인 경우 '스튜디오 운영 To-Do'로 자동 마이그레이션
        if (Array.isArray(loadedCards) && loadedCards.length > 0) {
          if (loadedCards[0].title.includes('특수 일정')) {
            loadedCards[0] = { ...loadedCards[0], title: '스튜디오 운영 To-Do' };
          }
        }

        // 예시 템플릿 카드만 들어 있는 달이면, 직전에 저장된 달의 실제 카드를 이어받는다
        let carriedMemoCards = false;
        let carriedFrom = null;
        if (isUntouchedMemoCards(parsed.memoCards)) {
          const source = findLatestLocalMonthData(ym);
          if (source && !isUntouchedMemoCards(source.memoCards)) {
            loadedCards = cloneCards(source.memoCards);
            carriedMemoCards = true;
            carriedFrom = source.monthKey;
          }
        }

        return {
          notice: currentNotice,
          lessons: parsed.lessons ?? {},
          memoCards: loadedCards,
          carriedMemoCards,
          carriedLessons: false,
          carriedFrom
        };
      } catch (e) {
        console.error(e);
      }
    }

    // 해당 월에 저장된 데이터가 없는 경우:
    // → 가장 최근에 저장된 달(없으면 직전 달)의 레슨·메모 카드를 그대로 이어받는다
    const source = findLatestLocalMonthData(ym);
    const carriedLessons = source
      ? copyLessonsFromData(source.lessons)
      : copyLessonsFromPrevMonth(ym);
    const hasCarriedLessons = Object.keys(carriedLessons).length > 0;
    const hasCarriedCards = Boolean(source && !isUntouchedMemoCards(source.memoCards));

    return {
      notice: getDefaultNotice(ymLabel),
      lessons: hasCarriedLessons ? carriedLessons : {},
      memoCards: hasCarriedCards ? cloneCards(source.memoCards) : getDefaultMemoCards(),
      carriedMemoCards: hasCarriedCards,
      carriedLessons: hasCarriedLessons,
      carriedFrom: source?.monthKey ?? null
    };
  }, [getStorageKey, copyLessonsFromData, copyLessonsFromPrevMonth, findLatestLocalMonthData]);

  // 데이터 변경 시 로컬 저장 + 실시간 클라우드 브로드캐스트 + Supabase/Firestore 클라우드 자동 저장
  const persistMonthData = useCallback(async (newNotice, newLessons, newCards) => {
    const dataToSave = {
      notice: newNotice,
      lessons: newLessons,
      memoCards: newCards,
      updatedAt: Date.now()
    };

    // 1. 로컬스토리지 즉시 영구 저장
    localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(dataToSave));

    // 2. 다른 사용자 및 탭으로 실시간 클라우드 자동 전파 (별도 설정 전혀 불필요)
    realtimeSync.broadcastUpdate(yearMonthKey, dataToSave);

    // 3. Supabase 클라우드 데이터베이스 영구 저장 (모든 기기 실시간 공유)
    saveSupabaseData(yearMonthKey, dataToSave).catch(() => {});

    // 4. Firestore 백엔드 백그라운드 자동 저장 시도
    saveMonthDataToFirestore(studioId, yearMonthKey, dataToSave).catch(() => {});
  }, [yearMonthKey, studioId, getStorageKey]);

  // 학생별 지난 수업 이력 영구 저장 및 실시간 전파
  const persistStudentHistories = useCallback((newHistories) => {
    localStorage.setItem('music_studio_student_histories', JSON.stringify(newHistories));
    realtimeSync.broadcastUpdate('student_histories', newHistories);
    saveSupabaseData('student_histories', newHistories).catch(() => {});
    saveMonthDataToFirestore(studioId, 'student_histories', newHistories).catch(() => {});
  }, [studioId]);

  // 월 변경 및 실시간 동기화 엔진 리스너 등록
  useEffect(() => {
    // 1. 로컬 캐시 즉시 렌더링
    const initial = loadLocalMonthData(yearMonthKey, yearMonthLabel);
    setNotice(initial.notice);
    setLessons(initial.lessons);
    setMemoCards(initial.memoCards);

    // 이전 달에서 복사되어 온 경우(= 현재 월에 저장된 데이터가 없었던 경우)
    // 이 기기에는 바로 저장해 두고, 클라우드 저장은 「이 달 데이터가 없다」를 확인한 뒤에 한다
    // (클라우드에 이미 있는 달을 이월본으로 덮어쓰지 않도록)
    const existingRaw = localStorage.getItem(getStorageKey(yearMonthKey));
    const seededData = (!existingRaw && (Object.keys(initial.lessons).length > 0 || initial.carriedMemoCards))
      ? {
          notice: initial.notice,
          lessons: initial.lessons,
          memoCards: initial.memoCards,
          updatedAt: Date.now()
        }
      : null;
    if (seededData) {
      localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(seededData));
    }

    // 2. Supabase 클라우드 실시간 데이터 확인 및 양방향 동기화
    let isCancelled = false;

    // 이 기기에 저장된 게 없을 때, Supabase에서 가장 최근에 저장된 앞 달을 찾아온다
    const resolveCarrySourceFromCloud = async () => {
      try {
        const keys = await listKeys();
        const candidates = keys
          .filter((k) => /^\d{4}-\d{2}$/.test(k) && k < yearMonthKey)
          .sort()
          .reverse()
          .slice(0, 6);
        for (const k of candidates) {
          const data = await getSupabaseData(k);
          if (!data) continue;
          const hasLessons = data.lessons && Object.keys(data.lessons).length > 0;
          const hasCards = !isUntouchedMemoCards(data.memoCards);
          if (hasLessons || hasCards) return { ...data, monthKey: k };
        }
      } catch (e) {
        console.warn('[승계] 클라우드 이전 달 조회 실패:', e);
      }
      return null;
    };

    (async () => {
      const cloudData = await getSupabaseData(yearMonthKey);
      if (isCancelled) return;

      if (cloudData && typeof cloudData === 'object' && Object.keys(cloudData).length > 0) {
        // 클라우드에 최신 데이터가 존재하면 즉시 화면 및 로컬스토리지에 반영 (다른 기기 동기화)
        const nextNotice = cloudData.notice ?? '';
        let nextLessons = cloudData.lessons ?? {};
        let nextCards = cloudData.memoCards;
        let patched = null; // 이월 보정을 되돌려 저장해야 하는 경우

        // 그 달에 아직 예시 카드(±카드 없음)만 들어 있으면 직전 달 실제 카드를 이어받는다
        if (isUntouchedMemoCards(cloudData.memoCards)) {
          let sourceCards = initial.carriedMemoCards ? initial.memoCards : null;
          if (!sourceCards) {
            const source = findLatestLocalMonthData(yearMonthKey) || (await resolveCarrySourceFromCloud());
            if (isCancelled) return;
            if (source && !isUntouchedMemoCards(source.memoCards)) sourceCards = source.memoCards;
          }
          if (Array.isArray(sourceCards) && sourceCards.length > 0) {
            nextCards = cloneCards(sourceCards);
            patched = { notice: nextNotice, lessons: nextLessons, memoCards: nextCards, updatedAt: Date.now() };
          }
        }

        // 새 달 레슨이 비어 있으면 직전 달 명단·시간표도 함께 이어받는다
        if (Object.keys(nextLessons).length === 0) {
          const source = findLatestLocalMonthData(yearMonthKey) || (await resolveCarrySourceFromCloud());
          if (isCancelled) return;
          const carriedLessons = source ? copyLessonsFromData(source.lessons) : {};
          if (Object.keys(carriedLessons).length > 0) {
            nextLessons = carriedLessons;
            patched = {
              notice: nextNotice,
              lessons: nextLessons,
              memoCards: nextCards ?? getDefaultMemoCards(),
              updatedAt: Date.now()
            };
          }
        }

        isRemoteUpdating.current = true;
        setNotice(nextNotice);
        setLessons(nextLessons);
        setMemoCards(nextCards ?? getDefaultMemoCards());
        localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(patched || cloudData));
        if (patched) {
          // 보정한 내용을 이 달의 데이터로 확정 (다른 기기·탭에도 전파)
          saveSupabaseData(yearMonthKey, patched).catch(() => {});
          realtimeSync.broadcastUpdate(yearMonthKey, patched);
          saveMonthDataToFirestore(studioId, yearMonthKey, patched).catch(() => {});
        }
        setTimeout(() => { isRemoteUpdating.current = false; }, 100);
      } else {
        // 클라우드에 아직 이 달 데이터가 없을 때
        const localRaw = localStorage.getItem(getStorageKey(yearMonthKey));
        if (localRaw) {
          // 현재 기기에 기존 입력 데이터(이월해 온 데이터 포함)가 있다면, 최초 1회 클라우드로 자동 백업 업로드!
          try {
            const localData = JSON.parse(localRaw);
            saveSupabaseData(yearMonthKey, localData).catch(() => {});
            realtimeSync.broadcastUpdate(yearMonthKey, localData);
            saveMonthDataToFirestore(studioId, yearMonthKey, localData).catch(() => {});
          } catch (e) {}
        } else {
          // 기기에도 저장된 게 없는 새 달 — 클라우드의 가장 최근 달에서 이어받아 만든다
          const source = await resolveCarrySourceFromCloud();
          if (isCancelled) return;
          if (source) {
            const carriedLessons = copyLessonsFromData(source.lessons);
            const carriedData = {
              notice: initial.notice,
              lessons: carriedLessons,
              memoCards: !isUntouchedMemoCards(source.memoCards)
                ? cloneCards(source.memoCards)
                : getDefaultMemoCards(),
              updatedAt: Date.now()
            };
            isRemoteUpdating.current = true;
            setNotice(carriedData.notice);
            setLessons(carriedData.lessons);
            setMemoCards(carriedData.memoCards);
            localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(carriedData));
            saveSupabaseData(yearMonthKey, carriedData).catch(() => {});
            realtimeSync.broadcastUpdate(yearMonthKey, carriedData);
            saveMonthDataToFirestore(studioId, yearMonthKey, carriedData).catch(() => {});
            setTimeout(() => { isRemoteUpdating.current = false; }, 100);
          }
        }
      }
    })();

    // 학생별 진도 이력도 클라우드와 양방향 동기화
    getSupabaseData('student_histories').then((cloudHistories) => {
      if (isCancelled) return;
      if (cloudHistories && typeof cloudHistories === 'object') {
        setStudentHistories(cloudHistories);
        localStorage.setItem('music_studio_student_histories', JSON.stringify(cloudHistories));
      } else {
        const localHist = localStorage.getItem('music_studio_student_histories');
        if (localHist) {
          try {
            saveSupabaseData('student_histories', JSON.parse(localHist)).catch(() => {});
          } catch (e) {}
        }
      }
    });

    // 3. 실시간 클라우드 & 로컬 동기화 수신 구독 (웹소켓 알림 수신 시 즉시 재조회 및 반영)
    const unsubscribeSync = realtimeSync.subscribe(({ payloadKey, data, source }) => {
      if (payloadKey === yearMonthKey && data) {
        isRemoteUpdating.current = true;

        // 다른 기기나 탭에서 변경된 경우 알림 및 반짝임 효과 적용
        const prevLessons = lessonsRef.current || {};
        const newLessons = data.lessons || {};
        const changedSlots = [];
        let changeDesc = '';

        // 새로 추가되거나 내용이 변경된 레슨 감지
        Object.keys(newLessons).forEach((slot) => {
          const prevL = prevLessons[slot];
          const newL = newLessons[slot];
          if (!prevL) {
            changedSlots.push(slot);
            if (!changeDesc) {
              changeDesc = `'${newL.studentName}' (${newL.lessonType || '레슨'}) 일정이 새로 등록되었습니다.`;
            }
          } else if (JSON.stringify(prevL) !== JSON.stringify(newL)) {
            changedSlots.push(slot);
            if (!changeDesc) {
              changeDesc = `'${newL.studentName}' 레슨 일정이 변경되었습니다.`;
            }
          }
        });

        // 삭제된 레슨 감지
        if (changedSlots.length === 0) {
          Object.keys(prevLessons).forEach((slot) => {
            if (!newLessons[slot]) {
              const removedL = prevLessons[slot];
              if (!changeDesc) {
                changeDesc = `'${removedL?.studentName || '레슨'}' 일정이 삭제되었습니다.`;
              }
            }
          });
        }

        // 공지나 메모 변경 감지
        if (!changeDesc && data.notice && data.notice !== notice) {
          changeDesc = '스튜디오 공지사항이 변경되었습니다.';
        }

        // 1) 반짝임(하이라이트) 효과 적용: 변경된 슬롯 카드를 4.5초간 빛나게 함
        if (changedSlots.length > 0) {
          setHighlightedSlotKeys(changedSlots);
          setTimeout(() => {
            setHighlightedSlotKeys([]);
          }, 4500);
        }

        // 2) 화면 토스트 팝업 알림 띄우기
        if (changeDesc) {
          addToast({
            title: '실시간 일정 업데이트',
            message: changeDesc,
            type: 'lesson'
          });
        }

        setNotice(data.notice ?? '');
        setLessons(newLessons);
        setMemoCards(data.memoCards ?? []);
        localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(data));
        setTimeout(() => { isRemoteUpdating.current = false; }, 100);
      } else if (payloadKey === 'student_histories' && data) {
        setStudentHistories(data);
        localStorage.setItem('music_studio_student_histories', JSON.stringify(data));
      }
    });

    // 3. Firestore 실시간 리스너 자동 연결
    let unsubscribeFirestore = null;
    let unsubscribeHistoriesFirestore = null;
    try {
      unsubscribeFirestore = subscribeToMonthData(
        studioId,
        yearMonthKey,
        (remoteData) => {
          if (remoteData) {
            isRemoteUpdating.current = true;
            setNotice(remoteData.notice ?? '');
            setLessons(remoteData.lessons ?? {});
            setMemoCards(remoteData.memoCards ?? []);
            localStorage.setItem(getStorageKey(yearMonthKey), JSON.stringify(remoteData));
            setTimeout(() => { isRemoteUpdating.current = false; }, 100);
          }
        },
        () => {}
      );

      unsubscribeHistoriesFirestore = subscribeToMonthData(
        studioId,
        'student_histories',
        (remoteHistories) => {
          if (remoteHistories && typeof remoteHistories === 'object') {
            setStudentHistories(remoteHistories);
            localStorage.setItem('music_studio_student_histories', JSON.stringify(remoteHistories));
          }
        },
        () => {}
      );
    } catch (e) {}

    return () => {
      isCancelled = true;
      if (unsubscribeSync) unsubscribeSync();
      if (unsubscribeFirestore) unsubscribeFirestore();
      if (unsubscribeHistoriesFirestore) unsubscribeHistoriesFirestore();
    };
  }, [yearMonthKey, studioId, loadLocalMonthData, yearMonthLabel, getStorageKey, findLatestLocalMonthData, copyLessonsFromData]);

  // 월 이동 핸들러
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear(prev => prev - 1);
      setCurrentMonth(12);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear(prev => prev + 1);
      setCurrentMonth(1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const handleSelectYearMonth = (year, month) => {
    setCurrentYear(year);
    setCurrentMonth(month);
  };

  const handleResetToCurrentMonth = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth() + 1);
  };

  // 스튜디오 이름 변경
  const handleUpdateStudioTitle = (title) => {
    setStudioTitle(title);
    localStorage.setItem('music_studio_title', title);
  };

  // 공지사항 변경
  const handleSaveNotice = (text) => {
    setNotice(text);
    persistMonthData(text, lessons, memoCards);
  };

  // 레슨 추가/수정 (메모 작성 시 학생별 지난 수업 이력도 함께 누적 저장)
  const handleSaveLesson = (cellKey, lessonData) => {
    setLessons((prevLessons) => {
      const updated = {
        ...prevLessons,
        [cellKey]: lessonData
      };
      persistMonthData(notice, updated, memoCards);
      return updated;
    });

    // 학생 이름과 메모가 있는 경우, 해당 학생의 진도 이력에 누적 기록
    if (lessonData.studentName && lessonData.memo && lessonData.memo.trim()) {
      const studentName = lessonData.studentName.trim();
      const now = new Date();
      const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      setStudentHistories((prev) => {
        const list = prev[studentName] || [];
        // 직전 최신 항목과 메모 내용이 동일하다면 중복 추가 방지
        if (list.length > 0 && list[0].memo === lessonData.memo.trim()) {
          return prev;
        }

        const newHistory = {
          id: `hist-${Date.now()}`,
          date: dateStr,
          lessonType: lessonData.lessonType,
          memo: lessonData.memo.trim(),
          day: lessonData.day,
          time: lessonData.time
        };

        const updatedHistories = {
          ...prev,
          [studentName]: [newHistory, ...list]
        };

        persistStudentHistories(updatedHistories);
        return updatedHistories;
      });
    }
  };

  // 학생별 특정 수업 이력 삭제
  const handleDeleteStudentHistory = (studentName, historyId) => {
    setStudentHistories((prev) => {
      const list = prev[studentName] || [];
      const updatedList = list.filter((h) => h.id !== historyId);
      const updatedHistories = {
        ...prev,
        [studentName]: updatedList
      };
      persistStudentHistories(updatedHistories);
      return updatedHistories;
    });
  };

  // 레슨 삭제 (슬롯 키 및 레슨 ID 양방향 검사로 완벽 삭제)
  const handleDeleteLesson = (cellKey, lessonId) => {
    setLessons((prevLessons) => {
      const updated = { ...prevLessons };
      if (cellKey && updated[cellKey]) {
        delete updated[cellKey];
      }
      if (lessonId) {
        Object.keys(updated).forEach((key) => {
          if (updated[key]?.id === lessonId) {
            delete updated[key];
          }
        });
      }
      // 최신 상태를 로컬스토리지, 실시간 채널, Firestore에 즉시 영구 저장
      persistMonthData(notice, updated, memoCards);
      return updated;
    });
  };

  // 레슨 드래그 앤 드롭 이동 핸들러 (빈 슬롯 이동 및 다른 레슨과의 맞교환 지원)
  const handleMoveLesson = (sourceSlotKey, targetSlotKey, targetDayKey, targetTime) => {
    if (!sourceSlotKey || !targetSlotKey || sourceSlotKey === targetSlotKey) return;

    setLessons((prevLessons) => {
      const sourceLesson = prevLessons[sourceSlotKey];
      if (!sourceLesson) return prevLessons;

      const updated = { ...prevLessons };
      const targetExistingLesson = updated[targetSlotKey];

      // 타겟 슬롯에 소스 레슨의 요일/시간을 갱신하여 배치
      updated[targetSlotKey] = {
        ...sourceLesson,
        day: targetDayKey,
        time: targetTime
      };

      // 타겟 슬롯에 이미 레슨이 있던 경우: 두 레슨의 위치를 맞교환(Swap)
      if (targetExistingLesson) {
        const [sourceDayKey, sourceTime] = sourceSlotKey.split('-');
        updated[sourceSlotKey] = {
          ...targetExistingLesson,
          day: sourceDayKey,
          time: sourceTime
        };
      } else {
        // 빈 슬롯으로 이동한 경우: 기존 슬롯 데이터 제거
        delete updated[sourceSlotKey];
      }

      // 로컬스토리지, 실시간 채널, Firestore에 최신 상태 즉각 영구 저장
      persistMonthData(notice, updated, memoCards);
      return updated;
    });
  };

  // 메모 카드 추가
  const handleAddMemoCard = () => {
    const newCard = {
      id: `card-${Date.now()}`,
      title: '새 메모 카드',
      color: 'amber',
      items: [
        { id: `item-${Date.now()}`, text: '새로운 메모 또는 체크 항목을 입력하세요.', checked: false }
      ]
    };
    const updated = [...memoCards, newCard];
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 삭제
  const handleDeleteMemoCard = (cardId) => {
    const updated = memoCards.filter(c => c.id !== cardId);
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 제목 수정
  const handleUpdateCardTitle = (cardId, newTitle) => {
    const updated = memoCards.map(c => c.id === cardId ? { ...c, title: newTitle } : c);
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 색상 변경
  const handleUpdateCardColor = (cardId, newColor) => {
    const updated = memoCards.map(c => c.id === cardId ? { ...c, color: newColor } : c);
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 항목 추가
  const handleAddItemToCard = (cardId, text) => {
    const targetCard = memoCards.find(c => c.id === cardId);
    // 비어 있던 카드에 첫 항목이 생기면, 화면에서 보던 자리(채워진 카드들 맨 뒤)에
    // 그대로 머무르게 한다 — 입력 중에 카드가 화면 맨 위로 튀어 오르지 않도록.
    const wasEmpty = !targetCard || !(targetCard.items || []).length;

    const withItem = memoCards.map(c => {
      if (c.id === cardId) {
        return {
          ...c,
          items: [...(c.items || []), { id: `item-${Date.now()}`, text, checked: false }]
        };
      }
      return c;
    });

    let updated = withItem;
    if (wasEmpty) {
      const added = withItem.find(c => c.id === cardId);
      const others = withItem.filter(c => c.id !== cardId);
      const filled = others.filter(c => (c.items || []).length > 0);
      const empty = others.filter(c => !(c.items || []).length);
      updated = [...filled, added, ...empty];
    }

    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 항목 체크박스 토글
  const handleToggleItemCheck = (cardId, itemId) => {
    const updated = memoCards.map(c => {
      if (c.id === cardId) {
        return {
          ...c,
          items: (c.items || []).map(item => item.id === itemId ? { ...item, checked: !item.checked } : item)
        };
      }
      return c;
    });
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 항목 삭제
  const handleDeleteItemFromCard = (cardId, itemId) => {
    const updated = memoCards.map(c => {
      if (c.id === cardId) {
        return {
          ...c,
          items: (c.items || []).filter(item => item.id !== itemId)
        };
      }
      return c;
    });
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 또는 특정 항목의 세부 내용 저장 및 날짜별 이력 누적
  const handleSaveCardDetail = (cardId, itemId, detailNote, newHistoryItem) => {
    setMemoCards((prevCards) => {
      const updated = prevCards.map((c) => {
        if (c.id === cardId) {
          if (itemId) {
            // 특정 항목(item)에 세부 메모 및 이력 누적 저장
            const updatedItems = (c.items || []).map((it) => {
              if (it.id === itemId) {
                const prevHist = it.history || [];
                return {
                  ...it,
                  detailNote,
                  history: [newHistoryItem, ...prevHist]
                };
              }
              return it;
            });
            return {
              ...c,
              items: updatedItems
            };
          } else {
            // 카드 전체 레벨 세부 메모 및 이력 누적 저장
            const prevHistory = c.history || [];
            return {
              ...c,
              detailNote,
              history: [newHistoryItem, ...prevHistory]
            };
          }
        }
        return c;
      });
      persistMonthData(notice, lessons, updated);
      return updated;
    });
  };

  // 메모 카드 또는 특정 항목의 이력 항목 삭제
  const handleDeleteCardHistory = (cardId, itemId, historyId) => {
    setMemoCards((prevCards) => {
      const updated = prevCards.map((c) => {
        if (c.id === cardId) {
          if (itemId) {
            const updatedItems = (c.items || []).map((it) => {
              if (it.id === itemId) {
                return {
                  ...it,
                  history: (it.history || []).filter((h) => h.id !== historyId)
                };
              }
              return it;
            });
            return { ...c, items: updatedItems };
          } else {
            return {
              ...c,
              history: (c.history || []).filter((h) => h.id !== historyId)
            };
          }
        }
        return c;
      });
      persistMonthData(notice, lessons, updated);
      return updated;
    });
  };

  // 메모 카드 이력 항목 내용 수정
  const handleEditCardHistory = (cardId, itemId, historyId, newNote) => {
    setMemoCards((prevCards) => {
      const updated = prevCards.map((c) => {
        if (c.id === cardId) {
          if (itemId) {
            const updatedItems = (c.items || []).map((it) => {
              if (it.id === itemId) {
                return {
                  ...it,
                  history: (it.history || []).map((h) =>
                    h.id === historyId ? { ...h, note: newNote } : h
                  )
                };
              }
              return it;
            });
            return { ...c, items: updatedItems };
          } else {
            return {
              ...c,
              history: (c.history || []).map((h) =>
                h.id === historyId ? { ...h, note: newNote } : h
              )
            };
          }
        }
        return c;
      });
      persistMonthData(notice, lessons, updated);
      return updated;
    });
  };

  // 메모 카드 항목 제목(text) 수정
  const handleUpdateItemTitle = (cardId, itemId, newText) => {
    const updated = memoCards.map(c => {
      if (c.id === cardId) {
        return {
          ...c,
          items: (c.items || []).map(it =>
            it.id === itemId ? { ...it, text: newText } : it
          )
        };
      }
      return c;
    });
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 메모 카드 순서 재배열
  const handleReorderCards = (reorderedCards) => {
    setMemoCards(reorderedCards);
    persistMonthData(notice, lessons, reorderedCards);
  };

  // 메모 카드 내부 항목 순서 재배열
  const handleReorderItems = (cardId, reorderedItems) => {
    const updated = memoCards.map(c =>
      c.id === cardId ? { ...c, items: reorderedItems } : c
    );
    setMemoCards(updated);
    persistMonthData(notice, lessons, updated);
  };

  // 샘플 데이터 복원
  const handleLoadSampleData = () => {
    if (confirm('현재 월에 예시 레슨 일정과 4개 기본 메모 카드를 불러오시겠습니까?')) {
      const sampleLessons = getDefaultLessons();
      const sampleCards = getDefaultMemoCards();
      const sampleNotice = getDefaultNotice(yearMonthLabel);
      setNotice(sampleNotice);
      setLessons(sampleLessons);
      setMemoCards(sampleCards);
      persistMonthData(sampleNotice, sampleLessons, sampleCards);
    }
  };

  // ── 👤 학생 카드 추가 · 수정 · 삭제 ──
  const handleSaveStudent = useCallback((student) => {
    const exists = student.id && students.some((s) => s.id === student.id);
    const next = exists
      ? students.map((s) => (s.id === student.id ? { ...s, ...student } : s))
      : [
          ...students,
          {
            ...student,
            id: student.id || `student-${Date.now()}`,
            form: student.form || formFromLessonType(student.lessonType),
            registeredAt: student.registeredAt || todayStamp(),
            createdAt: Date.now()
          }
        ];
    persistStudents(next);
  }, [students, persistStudents]);

  const handleDeleteStudent = useCallback((id) => {
    persistStudents(students.filter((s) => s.id !== id));
    if (focusStudentId === id) setFocusStudentId('');
  }, [students, persistStudents, focusStudentId]);

  // 홈페이지 문의 카드의 「👤 학생 카드 보기」 — 학생 탭으로 가서 그 카드를 비춰 준다
  const handleOpenStudent = useCallback((id) => {
    if (!id) return;
    setFocusStudentId(id);
    handleChangeTab('students');
    clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => setFocusStudentId(''), 6000);
  }, [handleChangeTab]);

  // ── 홈페이지 문의 → 학생 카드 등록 (+ 이번 달 시간표 · 정산 명단 · 문의 상태) ──
  const handleRegisterStudentFromInquiry = useCallback(async (payload) => {
    if (!registerInquiry || !payload || !payload.student) return;
    const row = registerInquiry;
    setRegisterSaving(true);

    const newStudent = {
      ...payload.student,
      id: `student-${Date.now()}`,
      form: formFromLessonType(payload.student.lessonType),
      registeredAt: payload.student.registeredAt || todayStamp(),
      createdAt: Date.now()
    };

    persistStudents([...students, newStudent]);
    const notes = ['학생 카드에 추가'];

    // 1) 이번 달 시간표에도 추가 — 이미 카드가 있는 칸은 건드리지 않는다
    if (payload.addToSchedule && payload.dayKey && payload.time) {
      const slotKey = `${payload.dayKey}-${payload.time}`;
      if (lessons[slotKey]) {
        notes.push(`${payload.day} ${payload.time} 칸에 이미 카드가 있어 시간표에는 넣지 않았어요`);
      } else {
        const newLesson = {
          id: `l-${Date.now()}`,
          studentName: newStudent.name,
          lessonType: newStudent.lessonType,
          color: 'lavender',
          memo: '',
          day: payload.dayKey,
          time: payload.time
        };
        const nextLessons = { ...lessons, [slotKey]: newLesson };
        setLessons(nextLessons);
        persistMonthData(notice, nextLessons, memoCards);
        notes.push(`${yearMonthLabel} 시간표 ${payload.day} ${payload.time}에 추가`);
      }
    }

    // 2) 이번 달 레슨비 정산 명단에도 추가 — 같은 이름이 있으면 넣지 않는다
    if (payload.addToFees) {
      try {
        const feeKey = feeStorageKey(yearMonthKey);
        let feeRaw = null;
        try {
          feeRaw = JSON.parse(localStorage.getItem(feeKey) || 'null');
        } catch (e) {
          feeRaw = null;
        }
        if (!feeRaw || !Array.isArray(feeRaw.students) || feeRaw.students.length === 0) {
          feeRaw = await getSupabaseData(feeKey);
        }

        const feeData = normalizeFeeData(feeRaw, yearMonthKey);
        if (feeData.students.some((s) => s.name === newStudent.name)) {
          notes.push('정산 명단에 이미 있음');
        } else {
          const feeStudent = {
            id: `stu-${Date.now()}`,
            name: newStudent.name,
            form: newStudent.form,
            freq: newStudent.freq,
            rate: newStudent.fee,
            schedule: newStudent.schedule,
            memo: newStudent.memo,
            sessions: { enabled: false, done: 0, goal: DEFAULT_SESSION_GOAL },
            ensembleCount: 0,
            ensembleDivisor: null,
            status: 'unpaid',
            paidDate: ''
          };
          const feeStudents = [...feeData.students, feeStudent];
          const unit = Number(feeData.manageFee?.unit) || 10000;
          const nextFee = {
            ...feeData,
            students: feeStudents,
            manageFee: {
              ...feeData.manageFee,
              amount: feeData.manageFee?.mode === 'manual'
                ? feeData.manageFee.amount
                : feeStudents.length * unit
            },
            updatedAt: Date.now()
          };
          localStorage.setItem(feeKey, JSON.stringify(nextFee));
          saveSupabaseData(feeKey, nextFee).catch(() => {});
          realtimeSync.broadcastUpdate(feeKey, nextFee);
          notes.push(`${yearMonthLabel} 정산 명단에 추가`);
        }
      } catch (e) {
        notes.push('정산 명단에는 넣지 못했어요');
      }
    }

    // 3) 문의 상태를 상담 완료로
    if (payload.completeInquiry) {
      const ok = await inquiries.changeStatus(row.id, 'completed');
      if (ok) notes.push('문의는 상담 완료로 변경');
    }

    closeRegisterModal();
    setRegisterSaving(false);
    setFocusStudentId(newStudent.id);
    addToast({
      title: '학생 카드 등록 완료',
      message: `${newStudent.name}님 · ${notes.join(' · ')}`,
      type: 'lesson'
    });
  }, [
    registerInquiry,
    students,
    persistStudents,
    lessons,
    notice,
    memoCards,
    persistMonthData,
    yearMonthLabel,
    yearMonthKey,
    inquiries,
    addToast,
    closeRegisterModal
  ]);

  return (
    <div className="app-container">
      {/* 1. 상단 헤더 & 연월 네비게이터 (설정 모달 없이 자동 실시간 동기화 상태 표시) */}
      <Header
        year={currentYear}
        month={currentMonth}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onSelectYearMonth={handleSelectYearMonth}
        onResetToCurrentMonth={handleResetToCurrentMonth}
        studioTitle={studioTitle}
        onUpdateStudioTitle={handleUpdateStudioTitle}
        onLoadSampleData={handleLoadSampleData}
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        onLock={onLock}
        pendingBookingCount={inquiries.pendingCount}
        onOpenSurvey={() => setSurveyOpen(true)}
        surveyCount={houseSurvey.counts.all}
      />

      {activeTab === 'inquiries' ? (
        <BookingInquiriesPage
          inquiries={inquiries}
          students={students}
          onOpenStudent={handleOpenStudent}
          onRegisterStudent={(row) => setRegisterInquiry(row)}
        />
      ) : activeTab === 'students' ? (
        <StudentPage
          students={students}
          focusStudentId={focusStudentId}
          onSaveStudent={handleSaveStudent}
          onDeleteStudent={handleDeleteStudent}
        />
      ) : activeTab === 'changes' ? (
        <ChangeRequestsPage />
      ) : activeTab === 'fees' ? (
        <FeePage
          year={currentYear}
          month={currentMonth}
          onGoToMonth={handleSelectYearMonth}
        />
      ) : activeTab === 'concert' && SHOW_CONCERT_TAB ? (
        <ConcertPage />
      ) : (
        <>
          {/* 2. 상단 운영 안내문 (수정 가능, 실시간 자동 공유) */}
          <NoticeBanner
            year={currentYear}
            month={currentMonth}
            noticeText={notice}
            onSaveNotice={handleSaveNotice}
          />

          {/* 3. 메인 시간표 Grid (시간 + 월~토 7열, 10:30~19:00 30분 슬롯 및 드래그앤드롭 이동) */}
          <TimetableGrid
            lessons={lessons}
            onSelectCell={(cellInfo) => setLessonModalCell(cellInfo)}
            onMoveLesson={handleMoveLesson}
            year={currentYear}
            month={currentMonth}
            highlightedSlotKeys={highlightedSlotKeys}
          />

          {/* 4. 하단 동적 메모 카드 영역 (완전 편집 가능, 실시간 자동 공유) */}
          <MemoCardsSection
            memoCards={memoCards}
            onAddCard={handleAddMemoCard}
            onDeleteCard={handleDeleteMemoCard}
            onUpdateCardTitle={handleUpdateCardTitle}
            onUpdateCardColor={handleUpdateCardColor}
            onAddItemToCard={handleAddItemToCard}
            onToggleItemCheck={handleToggleItemCheck}
            onDeleteItemFromCard={handleDeleteItemFromCard}
            onOpenDetailModal={(card, item = null) => setSelectedMemoDetail({ card, item })}
            onReorderCards={handleReorderCards}
            onReorderItems={handleReorderItems}
          />
        </>
      )}

      {/* 레슨 등록 및 수정 모달 (사용자가 일정 클릭 시에만 표시) */}
      <LessonModal
        isOpen={Boolean(lessonModalCell)}
        onClose={closeLessonModal}
        cellInfo={lessonModalCell}
        onSaveLesson={handleSaveLesson}
        onDeleteLesson={handleDeleteLesson}
        studentHistories={studentHistories}
        onDeleteStudentHistory={handleDeleteStudentHistory}
      />

      {/* 📋 설문 결과 창 (상단 헤더 「설문 결과」 버튼으로 연다) */}
      {surveyOpen ? (
        <SurveyResultsModal survey={houseSurvey} onClose={closeSurveyModal} />
      ) : null}

      {/* 홈페이지 문의 → 학생 카드 등록 창 */}
      {registerInquiry ? (
        <StudentRegisterModal
          inquiry={registerInquiry}
          yearMonthLabel={yearMonthLabel}
          saving={registerSaving}
          onClose={closeRegisterModal}
          onSubmit={handleRegisterStudentFromInquiry}
        />
      ) : null}

      {/* 메모 카드 / 항목 세부 내용 & 날짜별 이력 관리 모달 */}
      {(() => {
        if (!selectedMemoDetail) return null;
        const currentCard = memoCards.find(c => c.id === selectedMemoDetail.card?.id) || selectedMemoDetail.card;
        const currentItem = selectedMemoDetail.item 
          ? (currentCard?.items || []).find(it => it.id === selectedMemoDetail.item.id) || selectedMemoDetail.item
          : null;

        return (
          <MemoDetailModal
            isOpen={Boolean(selectedMemoDetail)}
            onClose={closeMemoDetailModal}
            card={currentCard}
            activeItem={currentItem}
            onSaveCardDetail={handleSaveCardDetail}
            onDeleteCardHistory={handleDeleteCardHistory}
            onEditCardHistory={handleEditCardHistory}
            onUpdateItemTitle={handleUpdateItemTitle}
            onUpdateCardTitle={handleUpdateCardTitle}
          />
        );
      })()}

      {/* 5. 실시간 업데이트 토스트 알림 (다른 기기에서 일정 등록/수정 시 우측 상단 팝업) */}
      <ToastNotification toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
