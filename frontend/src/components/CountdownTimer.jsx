import { useState, useEffect } from 'react';

function formatRemaining(ms) {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function CountdownTimer({ unlockAt, onUnlock }) {
  const [remaining, setRemaining] = useState(() => unlockAt - Date.now());

  useEffect(() => {
    const tick = () => {
      const left = unlockAt - Date.now();
      setRemaining(left);
      if (left <= 0 && onUnlock) onUnlock();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [unlockAt, onUnlock]);

  const unlocked = remaining <= 0;

  return (
    <div className="text-center">
      <p className="text-sm text-gray-400 mb-2">
        {unlocked ? 'Payload is now available' : 'Unlocks in'}
      </p>
      <div
        className={`font-mono text-4xl font-bold tracking-wider ${
          unlocked ? 'text-success' : 'text-accent'
        }`}
      >
        {formatRemaining(remaining)}
      </div>
    </div>
  );
}
