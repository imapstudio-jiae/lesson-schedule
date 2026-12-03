import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchBookings,
  subscribeBookings,
  updateBookingStatus
} from './bookingsApi';

// 홈페이지 문의(bookings) 목록 + 실시간 구독을 한 곳에서 관리한다.
// App 이 항상 이 훅을 들고 있어서, 다른 탭을 보고 있어도
// 새 문의가 들어오면 배지 숫자와 알림이 바로 바뀐다.
export default function useBookingInquiries(onNewInquiry) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [liveState, setLiveState] = useState('connecting');
  const [syncedAt, setSyncedAt] = useState(null);
  const [newIds, setNewIds] = useState([]);

  const mountedRef = useRef(true);
  const knownIdsRef = useRef(new Set());
  const loadedRef = useRef(false);
  const newTimerRef = useRef(null);
  const debounceRef = useRef(null);
  const onNewRef = useRef(onNewInquiry);
  const liveStateRef = useRef('connecting');

  useEffect(() => {
    onNewRef.current = onNewInquiry;
  }, [onNewInquiry]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const rows = await fetchBookings();
      if (!mountedRef.current) return;

      const fresh = loadedRef.current
        ? rows.filter((row) => row && row.id && !knownIdsRef.current.has(row.id))
        : [];

      setBookings(rows);
      setError('');
      setSyncedAt(Date.now());

      knownIdsRef.current = new Set(rows.map((row) => row && row.id).filter(Boolean));
      loadedRef.current = true;

      if (fresh.length > 0) {
        setNewIds(fresh.map((row) => row.id));
        clearTimeout(newTimerRef.current);
        newTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setNewIds([]);
        }, 15000);

        fresh.forEach((row) => {
          if (onNewRef.current) onNewRef.current(row);
        });
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        '문의 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.'
      );
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  // 목록 첫 조회 + 실시간 구독
  useEffect(() => {
    mountedRef.current = true;
    load({ silent: false });

    const refreshSoon = () => {
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => load({ silent: true }), 250);
    };

    const unsubscribe = subscribeBookings({
      onChange: refreshSoon,
      onState: (state) => {
        if (!mountedRef.current) return;
        liveStateRef.current = state;
        setLiveState(state);
        // 실시간이 다시 붙으면 끊긴 사이 들어온 문의를 채운다
        if (state === 'live' && loadedRef.current) refreshSoon();
      }
    });

    // 실시간이 붙지 못한 환경(사내망·브라우저 차단 등)에서는 30초마다 조용히 확인
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible' && liveStateRef.current !== 'live') {
        load({ silent: true });
      }
    }, 30000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') load({ silent: true });
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      mountedRef.current = false;
      clearTimeout(debounceRef.current);
      clearTimeout(newTimerRef.current);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 상태 바꾸기 — 서버가 돌려준 값으로 화면을 맞춘다
  const changeStatus = useCallback(async (id, nextStatus) => {
    const before = bookings.find((row) => row.id === id);
    if (!before || before.status === nextStatus) return true;

    setBookings((prev) =>
      prev.map((row) => (row.id === id ? { ...row, status: nextStatus } : row))
    );

    try {
      const updated = await updateBookingStatus(id, nextStatus);
      if (!mountedRef.current) return true;
      if (updated) {
        setBookings((prev) =>
          prev.map((row) => (row.id === id ? { ...row, ...updated } : row))
        );
      }
      setError('');
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setBookings((prev) =>
          prev.map((row) => (row.id === id ? { ...row, status: before.status } : row))
        );
        setError('상태를 바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      }
      return false;
    }
  }, [bookings]);

  const pendingCount = bookings.filter((row) => row.status === 'pending').length;

  return {
    bookings,
    loading,
    error,
    liveState,
    syncedAt,
    newIds,
    pendingCount,
    refresh: () => load({ silent: false }),
    changeStatus
  };
}
