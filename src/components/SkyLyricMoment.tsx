import React, { useEffect, useRef, useState } from 'react';
import { gardenAudio } from '../engine/audioEngine';

interface SkyLyricMomentProps {
  lyric: string;
  subline: string;
  onFeelMoment: () => void;
}

const RISING_STARS = [
  { left: '8%', delay: '0s', dur: '5.6s', char: '*', size: 'text-sm', color: 'text-[#ffe6a3]' },
  { left: '19%', delay: '1.1s', dur: '6.4s', char: '·', size: 'text-base', color: 'text-[#d8d0ff]' },
  { left: '31%', delay: '0.4s', dur: '5.2s', char: '+', size: 'text-xs', color: 'text-[#ffd0e4]' },
  { left: '44%', delay: '1.8s', dur: '6.8s', char: '*', size: 'text-xs', color: 'text-[#fff3c9]' },
  { left: '57%', delay: '0.7s', dur: '5.5s', char: '·', size: 'text-lg', color: 'text-[#c2b0f6]' },
  { left: '69%', delay: '2.1s', dur: '6.1s', char: '+', size: 'text-sm', color: 'text-[#ffe29b]' },
  { left: '81%', delay: '0.9s', dur: '5.8s', char: '*', size: 'text-xs', color: 'text-[#e5dcff]' },
  { left: '92%', delay: '1.5s', dur: '6.6s', char: 'o', size: 'text-[11px]', color: 'text-[#ffd6e8]' },
];

const BURST_GLYPHS = [
  { left: '18%', dx: '-24px', dy: '-120px', delay: '0s', char: '*' },
  { left: '30%', dx: '-10px', dy: '-148px', delay: '0.08s', char: '+' },
  { left: '42%', dx: '8px', dy: '-162px', delay: '0.14s', char: '·' },
  { left: '52%', dx: '-6px', dy: '-172px', delay: '0.18s', char: '*' },
  { left: '64%', dx: '14px', dy: '-154px', delay: '0.12s', char: '+' },
  { left: '76%', dx: '26px', dy: '-132px', delay: '0.06s', char: 'o' },
  { left: '25%', dx: '-18px', dy: '-96px', delay: '0.24s', char: '^' },
  { left: '58%', dx: '18px', dy: '-110px', delay: '0.28s', char: '*' },
  { left: '82%', dx: '10px', dy: '-104px', delay: '0.22s', char: '·' },
];

export const SkyLyricMoment: React.FC<SkyLyricMomentProps> = ({
  lyric,
  subline,
  onFeelMoment,
}) => {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [entered, setEntered] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [isGlowing, setIsGlowing] = useState(false);
  const glowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setEntered(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (glowTimerRef.current !== null) {
        window.clearTimeout(glowTimerRef.current);
      }
    };
  }, []);

  const triggerMoment = () => {
    setEntered(true);
    setPlayCount((c) => c + 1);
    setBurstKey((k) => k + 1);
    setIsGlowing(true);
    onFeelMoment();
    // Gentle rising harmonic notes
    gardenAudio.playBloomChime(0.85);
    window.setTimeout(() => gardenAudio.playBloomChime(1.06), 190);
    window.setTimeout(() => gardenAudio.playBloomChime(1.26), 390);
    if (glowTimerRef.current !== null) window.clearTimeout(glowTimerRef.current);
    glowTimerRef.current = window.setTimeout(() => setIsGlowing(false), 2600);
  };

  // Split lyric into gentle individual words so each drifts up like stardust
  const words = lyric.trim().split(/\s+/).filter(Boolean);

  return (
    <div
      ref={sectionRef}
      className="relative mx-auto w-full max-w-3xl px-6 py-16 sm:py-20 text-center"
    >
      {/* Feather-edged dark twilight halo behind text so words shine cleanly over the wildflowers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -inset-y-10 sm:-inset-x-14 sm:-inset-y-14 rounded-full transition-opacity duration-1000"
        style={{
          background: isGlowing
            ? 'radial-gradient(ellipse at center, rgba(16, 18, 46, 0.86) 0%, rgba(18, 16, 48, 0.62) 48%, rgba(6, 8, 18, 0) 76%)'
            : 'radial-gradient(ellipse at center, rgba(8, 11, 28, 0.82) 0%, rgba(8, 11, 28, 0.52) 50%, rgba(6, 8, 18, 0) 76%)',
        }}
      />

      {/* Soft rising aurora ribbons (pure GPU opacity & scaleY — butter smooth on iOS) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 -top-24 bottom-0 overflow-hidden transition-opacity duration-1000 ${
          isGlowing ? 'opacity-90' : 'opacity-45'
        }`}
      >
        <div
          className="absolute left-[18%] bottom-0 h-[120%] w-[26%] rounded-full"
          style={{
            background:
              'linear-gradient(to top, rgba(194,176,246,0) 0%, rgba(194,176,246,0.18) 52%, rgba(246,201,110,0) 100%)',
            animation: 'skyRayRise 7.5s ease-in-out infinite',
          }}
        />
        <div
          className="absolute left-[46%] bottom-0 h-[135%] w-[22%] rounded-full"
          style={{
            background:
              'linear-gradient(to top, rgba(246,201,110,0) 0%, rgba(246,201,110,0.2) 48%, rgba(242,143,176,0) 100%)',
            animation: 'skyRayRise 6.2s ease-in-out 1.4s infinite',
          }}
        />
        <div
          className="absolute right-[14%] bottom-0 h-[115%] w-[24%] rounded-full"
          style={{
            background:
              'linear-gradient(to top, rgba(242,143,176,0) 0%, rgba(242,143,176,0.16) 50%, rgba(194,176,246,0) 100%)',
            animation: 'skyRayRise 8.1s ease-in-out 0.6s infinite',
          }}
        />
      </div>

      {/* Continuous gentle upward rising star-code motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {RISING_STARS.map((st, idx) => (
          <span
            key={idx}
            className={`absolute bottom-2 font-mono ${st.size} ${st.color}`}
            style={{
              left: st.left,
              animation: `skyFloatUp ${st.dur} linear ${st.delay} infinite`,
            }}
          >
            {st.char}
          </span>
        ))}
      </div>

      {/* Interactive burst glyphs when she taps to feel the lyric */}
      {burstKey > 0 && (
        <div
          key={burstKey}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {BURST_GLYPHS.map((g, idx) => (
            <span
              key={idx}
              className="absolute bottom-14 font-mono text-sm text-[#ffe39c]"
              style={
                {
                  left: g.left,
                  '--dx': g.dx,
                  '--dy': g.dy,
                  animation: `particleDrift 2.2s ease-out ${g.delay} forwards`,
                } as React.CSSProperties
              }
            >
              {g.char}
            </span>
          ))}
        </div>
      )}

      {/* Foreground poetic content */}
      <div className="relative z-10 space-y-8">
        <p className="font-mono text-xs tracking-wide text-[#d4c4ff]">
          Her favorite line · Look upward
        </p>

        {/* Word-by-word rising favorite lyric stage */}
        <button
          type="button"
          onClick={triggerMoment}
          aria-label="Replay the sky lyric animation"
          className="group block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c96e] rounded-lg px-2 py-2"
        >
          <blockquote
            key={`${playCount}-${lyric}`}
            className="font-display text-[clamp(2.15rem,5.2vw,3.9rem)] font-normal leading-[1.22] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {words.map((word, idx) => {
              const delayMs = idx * 140;
              return (
                <span
                  key={`${idx}-${word}`}
                  className="inline-block mr-[0.24em] last:mr-0"
                  style={{
                    opacity: entered ? undefined : 0,
                    animation: entered
                      ? `skyWordRise 980ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms both`
                      : 'none',
                  }}
                >
                  <span className="sky-lyric-word">{word}</span>
                </span>
              );
            })}
          </blockquote>
        </button>

        {/* Soft expanding golden light horizon rule */}
        <div
          aria-hidden="true"
          className="mx-auto h-[1px] w-32 bg-gradient-to-r from-transparent via-[#f6c96e] to-transparent transition-all duration-1000"
          style={{
            opacity: entered ? (isGlowing ? 1 : 0.72) : 0,
            transform: `scaleX(${entered ? (isGlowing ? 1.55 : 1) : 0.2})`,
          }}
        />

        {/* Intimate whisper subline */}
        <p
          className="mx-auto max-w-xl font-display italic text-xl sm:text-2xl leading-relaxed text-[#ece5f8]"
          style={{
            opacity: entered ? 1 : 0,
            transform: entered ? 'translate3d(0,0,0)' : 'translate3d(0,14px,0)',
            transition: `opacity 1000ms cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(1800, words.length * 140 + 200)}ms, transform 1000ms cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(1800, words.length * 140 + 200)}ms`,
            textShadow: '0 2px 18px rgba(6, 8, 18, 0.92)',
          }}
        >
          {subline}
        </p>

        {/* Delicate interactive replay cue */}
        <div className="pt-2">
          <button
            type="button"
            onClick={triggerMoment}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#d4c4ff]/40 bg-[#0b1024]/78 text-[#f4effa] font-mono text-xs hover:border-[#f6c96e]/75 hover:text-[#ffe39c] active:scale-[0.97] transition-all cursor-pointer min-h-[44px]"
          >
            <span aria-hidden="true" className="text-[#f6c96e]">
              *
            </span>
            Feel this moment again
          </button>
        </div>
      </div>
    </div>
  );
};
