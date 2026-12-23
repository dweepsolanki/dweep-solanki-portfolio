'use client';

import { useEffect, useState } from 'react';

const IST = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "HH:MM" in India Standard Time, whatever the visitor's own time zone. */
function formatIst(date: Date): string {
  return IST.format(date);
}

/**
 * Current IST time, updated on each minute boundary. Returns null until
 * mounted so the server HTML and the first client render match; the caller
 * reserves the width so nothing moves when the time appears. A tab that was
 * in the background resyncs as soon as it is visible again.
 */
export function useIstTime(): string | null {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = new Date();
      setTime(formatIst(now));
      timer = setTimeout(tick, 60_000 - (now.getTime() % 60_000) + 50);
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return time;
}
