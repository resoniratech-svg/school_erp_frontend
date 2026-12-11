import { useEffect, useState } from 'react';

/**
 * Returns the current local Date and refreshes it on the specified interval
 * so time-sensitive status badges update automatically without manual reload.
 */
export function useLiveClock(intervalMs = 15000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
