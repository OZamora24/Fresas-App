// Real Lovely Fresitas cup, animated in 3D (Artlist / Kling). Plays as a
// silent loop; shows the still poster when the device asks for reduced motion.
import { useEffect, useRef } from 'react';

export default function CupVideo({ className = 'cupart cupvid' }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (rm && rm.matches) return;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }, []);
  return (
    <div className={className} aria-hidden="true">
      <video ref={ref} src="/cup-3d.mp4" poster="/cup-3d.jpg" muted loop playsInline preload="auto" />
    </div>
  );
}
