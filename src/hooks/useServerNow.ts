import { useEffect, useRef, useState } from 'react';

/** The server's clock, ticking locally between room updates. */
export function useServerNow(serverNow: number, tickMs: number): number {
  const offsetRef = useRef(serverNow - Date.now());
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    offsetRef.current = serverNow - Date.now();
    setNow(serverNow);
  }, [serverNow]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now() + offsetRef.current), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);

  return now;
}

export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
