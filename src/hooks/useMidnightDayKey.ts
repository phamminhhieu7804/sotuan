import { useEffect, useRef, useState } from 'react';
import { getLocalDateKey } from '../utils/savedDateFilter';

/**
 * Tracks the local `YYYY-MM-DD` date key and invokes `onDayChange` when midnight passes.
 */
export function useMidnightDayKey(onDayChange: (prevDay: string, nextDay: string) => void) {
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const todayKeyRef = useRef(todayKey);
  const callbackRef = useRef(onDayChange);

  useEffect(() => {
    todayKeyRef.current = todayKey;
  }, [todayKey]);

  useEffect(() => {
    callbackRef.current = onDayChange;
  }, [onDayChange]);

  useEffect(() => {
    const syncDay = () => {
      const nextToday = getLocalDateKey();
      const prevToday = todayKeyRef.current;
      if (nextToday === prevToday) return;
      todayKeyRef.current = nextToday;
      setTodayKey(nextToday);
      callbackRef.current(prevToday, nextToday);
    };

    const intervalId = window.setInterval(syncDay, 60_000);
    window.addEventListener('focus', syncDay);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDay);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  return { todayKey, setTodayKey };
}
