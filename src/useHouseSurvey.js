import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listHouseSurvey } from './supabase';

// 📋 12월 하우스 콘서트 설문(만족도·의견) 응답을 한 곳에서 불러온다.
// 상단 헤더의 「📋 설문 결과 (n)」 뱃지와 펼친 창(SurveyResultsCard)이 같은 응답을
// 함께 쓰도록 App 에서 한 번만 불러오고, 30초마다 조용히 새로 받아 온다.
// (설문 기간이 끝나면 Header 버튼·SurveyResultsModal 과 이 파일만 빼면 된다)

const POLL_MS = 30000;

export default function useHouseSurvey() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const mountedRef = useRef(true);

  const reload = useCallback(async (showSpin) => {
    if (showSpin) setLoading(true);
    const list = await listHouseSurvey();
    if (!mountedRef.current) return;
    if (list === null) {
      setError('설문 응답을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.');
    } else {
      setError('');
      // 최근에 들어온 응답이 맨 위로 오게 한다
      const sorted = [...list].sort((a, b) => {
        const ta = new Date(a.t || a.updatedAt || 0).getTime() || 0;
        const tb = new Date(b.t || b.updatedAt || 0).getTime() || 0;
        return tb - ta;
      });
      setRows(sorted);
      setUpdatedAt(new Date().toISOString());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    reload(true);

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload(false);
    }, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') reload(false);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      mountedRef.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload]);

  const counts = useMemo(() => {
    const base = { all: rows.length, student: 0, guest: 0 };
    rows.forEach((row) => {
      if (base[row.track] !== undefined) base[row.track] += 1;
    });
    return base;
  }, [rows]);

  return { rows, loading, error, updatedAt, counts, reload };
}
