import React, { useEffect, useRef, useState } from 'react';
import { OPENING_LINES } from '../config/gardenConfig';

interface OpeningSequenceProps {
  onComplete: () => void;
}

const INTRO_MOTES = [
  { left: '16%', top: '24%', char: '*', delay: '0s', dur: '3.6s' },
  { left: '82%', top: '20%', char: '+', delay: '0.6s', dur: '4.1s' },
  { left: '24%', top: '76%', char: '·', delay: '1.1s', dur: '3.4s' },
  { left: '76%', top: '72%', char: '*', delay: '0.3s', dur: '3.9s' },
  { left: '50%', top: '16%', char: '.', delay: '0.9s', dur: '3.2s' },
  { left: '12%', top: '52%', char: '~', delay: '1.4s', dur: '4.3s' },
  { left: '88%', top: '48%', char: '+', delay: '0.5s', dur: '3.8s' },
];

export const OpeningSequence: React.FC<OpeningSequenceProps> = ({ onComplete }) => {
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  const [currentLineIdx, setCurrentLineIdx] = useState(0);
  const [currentCharIdx, setCurrentCharIdx] = useState(0);
  const [exiting, setExiting] = useState(false);
  const exitingRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);

  const finish = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    completeTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, 520);
  };

  useEffect(() => {
    return () => {
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const t = window.setTimeout(finish, 260);
      return () => window.clearTimeout(t);
    }

    if (currentLineIdx >= OPENING_LINES.length) {
      const doneTimer = window.setTimeout(finish, 760);
      return () => window.clearTimeout(doneTimer);
    }

    const line = OPENING_LINES[currentLineIdx];
    if (currentCharIdx < line.length) {
      const delay = 20 + Math.random() * 18;
      const t = window.setTimeout(() => {
        setCurrentCharIdx((c) => c + 1);
      }, delay);
      return () => window.clearTimeout(t);
    }

    const pauseTimer = window.setTimeout(() => {
      setCompletedLines((prev) => [...prev, line]);
      setCurrentLineIdx((i) => i + 1);
      setCurrentCharIdx(0);
    }, currentLineIdx === OPENING_LINES.length - 1 ? 420 : 280);

    return () => window.clearTimeout(pauseTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLineIdx, currentCharIdx]);

  const activeText =
    currentLineIdx < OPENING_LINES.length
      ? OPENING_LINES[currentLineIdx].slice(0, currentCharIdx)
      : '';

  const totalChars = OPENING_LINES.reduce((acc, l) => acc + l.length, 0);
  const doneChars =
    completedLines.reduce((acc, l) => acc + l.length, 0) +
    (currentLineIdx < OPENING_LINES.length ? currentCharIdx : 0);
  const progress = Math.min(1, totalChars > 0 ? doneChars / totalChars : 1);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060812] px-6 transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-label="Opening sequence"
    >
      {/* Subtle nocturnal center radial sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(162, 121, 236, 0.1) 0%, rgba(246, 201, 110, 0.04) 36%, rgba(6, 8, 18, 0) 70%)',
        }}
      />

      {/* Ambient drifting code-star motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {INTRO_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="absolute font-mono text-xs text-[#d6c8ff]"
            style={{
              left: m.left,
              top: m.top,
              animation: `starDrift ${m.dur} ease-in-out ${m.delay} infinite`,
            }}
          >
            {m.char}
          </span>
        ))}
      </div>

      <div className="relative z-10 w-full max-w-md font-mono text-[13px] sm:text-sm leading-relaxed tracking-wide text-[#dcd6ec]">
        <div className="space-y-2.5 min-h-[195px]">
          {completedLines.map((line, i) => {
            const isFinal = i === OPENING_LINES.length - 1;
            return (
              <p
                key={line}
                className={
                  isFinal
                    ? 'text-[#f6c96e] transition-opacity duration-500'
                    : 'text-[#b7b1ce]'
                }
              >
                <span className="mr-2.5 text-[#8d7fc2] select-none">&gt;</span>
                {line}
              </p>
            );
          })}

          {currentLineIdx < OPENING_LINES.length && (
            <p
              className={
                currentLineIdx === OPENING_LINES.length - 1
                  ? 'text-[#f6c96e]'
                  : 'text-[#f4effa]'
              }
            >
              <span className="mr-2.5 text-[#f6c96e] select-none">&gt;</span>
              {activeText}
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[1.05em] w-[7px] translate-y-[2px] bg-[#f6c96e] animate-caret"
              />
            </p>
          )}
        </div>

        {/* Hairline loading progress bar (GPU scaleX only) */}
        <div className="mt-6 h-[1px] w-full bg-white/10 overflow-hidden">
          <div
            className="h-full w-full origin-left bg-gradient-to-r from-[#a279ec] via-[#f28fb0] to-[#f6c96e] transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={finish}
        className="relative z-10 mt-9 px-5 py-2.5 font-mono text-xs tracking-wider text-[#b7b1ce] hover:text-[#f6c96e] transition-colors border-b border-white/15 hover:border-[#f6c96e]/60 cursor-pointer whitespace-nowrap min-h-[44px] active:scale-[0.98]"
      >
        Skip animation
      </button>
    </div>
  );
};
