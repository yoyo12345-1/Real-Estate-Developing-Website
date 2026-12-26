import { useCallback, useEffect, useRef, useState } from 'react';

const PULL_DISTANCE = 68;
const MAX_PULL = 115;

export function LampIntro() {
  const [phase, setPhase] = useState<'dark' | 'opening' | 'done'>('dark');
  const [pullY, setPullY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'dark') return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  const openSite = useCallback(() => {
    setDragging(false);
    setPullY(0);
    setPhase('opening');
    window.setTimeout(() => setPhase('done'), 700);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dark') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startYRef.current = e.clientY;
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || startYRef.current === null || phase !== 'dark') return;
    const dy = e.clientY - startYRef.current;
    const clamped = Math.max(0, Math.min(MAX_PULL, dy));
    setPullY(clamped);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging || phase !== 'dark') return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    startYRef.current = null;

    if (pullY >= PULL_DISTANCE) {
      openSite();
    } else {
      setPullY(0);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (phase === 'dark' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openSite();
    }
  };

  if (phase === 'done') return null;

  const isOpening = phase === 'opening';
  const progress = Math.min(1, pullY / PULL_DISTANCE);
  const ready = progress >= 1;

  return (
    <div
      aria-hidden={isOpening}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center select-none bg-[#121e20] transition-opacity duration-700 ease-out ${
        isOpening ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Warm light fade from the bulb when pulling or opening */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out"
        style={{
          opacity: isOpening ? 1 : progress * 0.55,
          background:
            'radial-gradient(circle at 50% 42%, rgba(245,238,220,0.45) 0%, rgba(242,161,84,0.16) 28%, rgba(18,30,32,0) 65%)',
        }}
      />

      {/* Minimal lamp bulb and opening pull rope only */}
      <div
        className={`relative -mt-12 flex flex-col items-center transition-all duration-500 ease-out ${
          isOpening ? '-translate-y-8 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Simple minimalist lamp bulb */}
        <div
          className="h-14 w-14 rounded-full transition-all duration-300 ease-out"
          style={{
            backgroundColor: isOpening || ready ? '#FFF6DF' : '#F5EEDC',
            opacity: isOpening ? 1 : 0.25 + progress * 0.75,
            boxShadow:
              isOpening || progress > 0.1
                ? `0 0 ${24 + (isOpening ? 90 : progress * 55)}px rgba(242, 161, 84, ${
                    isOpening ? 0.9 : 0.25 + progress * 0.6
                  })`
                : 'none',
          }}
        />

        {/* Straight elastic pull string + round handle (GPU-composited) */}
        <div className="relative flex flex-col items-center">
          <div
            className="h-[96px] w-[1.5px] origin-top bg-[#F5EEDC]/55 will-change-transform"
            style={{
              transform: `scaleY(${(96 + pullY) / 96})`,
              transition: dragging ? 'none' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />

          <button
            type="button"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            aria-label="Drag the cord down to turn on the light"
            className={`group absolute top-[68px] flex h-14 w-14 items-center justify-center rounded-full touch-none will-change-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2A154] ${
              dragging ? 'cursor-grabbing' : 'cursor-pointer'
            }`}
            style={{
              transform: `translate3d(0, ${pullY}px, 0)`,
              transition: dragging ? 'none' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <span
              className={`block h-4 w-4 rounded-full transition-all duration-200 ${
                ready
                  ? 'scale-125 bg-[#FFF6DF]'
                  : 'bg-[#F2A154] group-hover:scale-110'
              }`}
            />
          </button>

          {/* Quiet single-word hint */}
          <span
            className="pointer-events-none mt-8 text-xs tracking-wide text-[#F5EEDC]/55 transition-opacity duration-200"
            style={{ opacity: isOpening || dragging ? 0 : 1 }}
          >
            Pull
          </span>
        </div>
      </div>
    </div>
  );
}
