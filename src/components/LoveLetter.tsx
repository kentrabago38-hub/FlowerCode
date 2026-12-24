import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { gardenAudio } from '../engine/audioEngine';
import { GardenPhoto } from '../types/photos';
import { PolaroidFrame } from './PolaroidFrame';

interface LoveLetterProps {
  greeting: string;
  body: string;
  closing: string;
  senderName: string;
  recipientName: string;
  topPhoto?: GardenPhoto | null;
  bottomPhoto?: GardenPhoto | null;
  onOpenPhoto?: (photo: GardenPhoto) => void;
  onOpened?: () => void;
}

const SPARK_OFFSETS = [
  { dx: '-46px', dy: '-96px', delay: '0s', char: '*' },
  { dx: '42px', dy: '-104px', delay: '0.18s', char: '+' },
  { dx: '-18px', dy: '-128px', delay: '0.32s', char: '·' },
  { dx: '22px', dy: '-120px', delay: '0.52s', char: '*' },
  { dx: '-64px', dy: '-76px', delay: '0.24s', char: '+' },
  { dx: '62px', dy: '-82px', delay: '0.44s', char: '·' },
  { dx: '0px', dy: '-140px', delay: '0.68s', char: '*' },
  { dx: '-34px', dy: '-114px', delay: '0.82s', char: 'o' },
  { dx: '38px', dy: '-110px', delay: '0.94s', char: 'o' },
];

export const LoveLetter: React.FC<LoveLetterProps> = ({
  greeting,
  body,
  closing,
  senderName,
  recipientName,
  topPhoto = null,
  bottomPhoto = null,
  onOpenPhoto,
  onOpened,
}) => {
  const [stage, setStage] = useState<'sealed' | 'opening' | 'open'>('sealed');
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  const handleOpen = () => {
    if (stage !== 'sealed') return;
    gardenAudio.playEnvelopeOpen();
    setStage('opening');
    openTimerRef.current = window.setTimeout(() => {
      setStage('open');
      onOpened?.();
    }, 680);
  };

  const handleRefold = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setStage('sealed');
  };

  const paragraphs = body.split(/\n{2,}/).filter(Boolean);
  const personalizedGreeting =
    greeting.trim().toLowerCase() === 'dear you,' &&
    recipientName &&
    recipientName !== 'My Favorite Flower'
      ? `Dear ${recipientName},`
      : greeting;

  return (
    <div className="relative mx-auto flex w-full max-w-xl flex-col items-center">
      {stage !== 'open' ? (
        <div className="flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={handleOpen}
            aria-label="Open the digital love letter"
            className="envelope-stage animate-gentle-float group relative w-[290px] sm:w-[340px] h-[200px] sm:h-[225px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c96e] rounded-md"
          >
            {/* Soft pulsing aura underneath */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-7 rounded-full animate-soft-glow"
              style={{
                background:
                  'radial-gradient(circle, rgba(242, 143, 176, 0.25) 0%, rgba(246, 201, 110, 0.1) 46%, rgba(6, 8, 18, 0) 72%)',
              }}
            />

            {/* Envelope back */}
            <div className="relative w-full h-full rounded-[6px] bg-gradient-to-b from-[#231d38] to-[#19152b] shadow-2xl border border-[#e7d6c5]/22 overflow-visible">
              {/* Rising inner paper sheet hint */}
              <div
                className={`absolute left-4 right-4 top-3 bottom-4 rounded-[3px] bg-[#f8f1e6] shadow-md transition-transform duration-700 ease-out ${
                  stage === 'opening' ? '-translate-y-16' : 'translate-y-0 group-hover:-translate-y-2.5'
                }`}
              >
                <div className="px-5 pt-4 space-y-2">
                  <div className="h-[1px] w-14 bg-[#c99696]/50" />
                  <div className="h-[1px] w-24 bg-[#8a768e]/30" />
                  <div className="h-[1px] w-20 bg-[#8a768e]/25" />
                </div>
              </div>

              {/* Left and right envelope folds */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6px]"
                style={{
                  background:
                    'linear-gradient(151deg, rgba(44, 34, 68, 0.96) 0%, rgba(44, 34, 68, 0.96) 49.5%, transparent 50%), linear-gradient(209deg, rgba(38, 29, 60, 0.96) 0%, rgba(38, 29, 60, 0.96) 49.5%, transparent 50%)',
                }}
              />

              {/* Bottom fold triangle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6px]"
                style={{
                  clipPath: 'polygon(0 100%, 50% 48%, 100% 100%)',
                  background: 'linear-gradient(to top, #2d2346 0%, #362a52 100%)',
                  borderTop: '1px solid rgba(255, 232, 210, 0.14)',
                }}
              />

              {/* Top hinged flap */}
              <div
                className={`envelope-flap absolute inset-x-0 top-0 h-[56%] ${
                  stage === 'opening' ? 'is-open' : ''
                }`}
              >
                <div
                  className="w-full h-full rounded-t-[6px]"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                    background: 'linear-gradient(to bottom, #3a2d59 0%, #2a2042 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255, 235, 215, 0.25)',
                  }}
                />
              </div>

              {/* Wax seal with gentle beating heart */}
              <div
                className={`absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
                  stage === 'opening' ? 'opacity-0 scale-75' : 'group-hover:scale-105'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -inset-2 rounded-full border border-[#ffd9c2]/45 animate-soft-glow"
                />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#d96b96] to-[#9b375e] shadow-lg ring-2 ring-[#ffd9c2]/35">
                  <Heart className="h-5 w-5 text-[#fff4ea] fill-[#fff4ea]/85 animate-heart-soft" />
                </div>
              </div>
            </div>
          </button>

          <p className="font-mono text-xs tracking-wide text-[#b7b1ce]">
            Tap the sealed envelope to open your letter
          </p>
        </div>
      ) : (
        <div className="relative w-full animate-fade-up">
          {/* Drifting floating character particles around the opened letter */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
            {SPARK_OFFSETS.map((s, idx) => (
              <span
                key={idx}
                className="absolute left-1/2 bottom-10 font-mono text-sm text-[#f6c96e]/85"
                style={
                  {
                    '--dx': s.dx,
                    '--dy': s.dy,
                    animation: `particleDrift 3.6s ease-out ${s.delay} infinite`,
                  } as React.CSSProperties
                }
              >
                {s.char}
              </span>
            ))}
          </div>

          {/* Unfolded warm ivory memory-book letter paper */}
          <article className="relative z-10 rounded-[6px] bg-[#faf3e8] px-7 py-9 sm:px-12 sm:py-12 text-[#2d2433] text-left shadow-[0_28px_70px_rgba(0,0,0,0.58)]">
            <div className="mb-6 flex items-center justify-between border-b border-[#d6c6b8]/65 pb-4">
              <span className="font-hand text-3xl text-[#7d3b59]">
                {personalizedGreeting}
              </span>
              <Heart
                aria-hidden="true"
                className="h-5 w-5 text-[#cf5d8a] fill-[#cf5d8a] animate-heart-soft shrink-0"
              />
            </div>

            {/* Optional small Polaroid tucked at the beginning of the letter */}
            {topPhoto && (
              <div className="mb-7 flex justify-center sm:float-right sm:ml-6 sm:mb-4">
                <PolaroidFrame
                  photo={topPhoto}
                  size="sm"
                  variant="paper"
                  tape
                  tiltDeg={topPhoto.tiltDeg || 3.2}
                  onClick={onOpenPhoto ? () => onOpenPhoto(topPhoto) : undefined}
                />
              </div>
            )}

            <div className="space-y-5 font-hand text-[24px] sm:text-[26px] leading-[1.45] text-[#33283b]">
              {paragraphs.map((p, i) => (
                <p
                  key={i}
                  className="opacity-0 animate-fade-up"
                  style={{ animationDelay: `${140 + i * 260}ms` }}
                >
                  {p}
                </p>
              ))}
            </div>

            {/* Optional second Polaroid near the ending of the letter */}
            {bottomPhoto && (
              <div className="clear-both mt-8 flex justify-center">
                <PolaroidFrame
                  photo={bottomPhoto}
                  size="sm"
                  variant="paper"
                  tape
                  accent="heart"
                  tiltDeg={bottomPhoto.tiltDeg || -2.8}
                  onClick={onOpenPhoto ? () => onOpenPhoto(bottomPhoto) : undefined}
                />
              </div>
            )}

            <div
              className="clear-both mt-9 pt-5 border-t border-[#d6c6b8]/55 flex flex-col sm:flex-row sm:items-end justify-between gap-4 opacity-0 animate-fade-up"
              style={{ animationDelay: `${280 + paragraphs.length * 260}ms` }}
            >
              <div>
                <p className="font-hand text-2xl text-[#8d3c62]">{closing}</p>
                <p className="font-display italic text-base text-[#66566c] mt-1">
                  — {senderName}
                </p>
                <div className="mt-2.5 flex items-center gap-1.5 text-[#cf5d8a]">
                  <Heart aria-hidden="true" className="h-3.5 w-3.5 fill-[#cf5d8a]/80" />
                  <span className="font-mono text-[10px] text-[#7b6c84]">always blooming</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefold}
                className="self-start sm:self-end font-mono text-[11px] tracking-wide text-[#75647c] hover:text-[#33283b] border-b border-[#75647c]/40 transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
              >
                Fold letter back
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
