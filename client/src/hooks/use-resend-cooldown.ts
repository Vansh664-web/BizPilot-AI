import { useCallback, useEffect, useState } from 'react';

/**
 * Client-side resend cooldown. Prevents double-clicks and repeated
 * confirmation emails from inflating bounces/complaints.
 */
export function useResendCooldown(seconds = 60) {
  const [until, setUntil] = useState(0);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!until) {
      setRemaining(0);
      return;
    }
    const tick = () => setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [until]);

  const start = useCallback(() => {
    setUntil(Date.now() + seconds * 1000);
  }, [seconds]);

  return { remaining, active: remaining > 0, start };
}
