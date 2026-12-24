import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { GardenPhoto } from '../types/photos';

interface PhotoLightboxProps {
  photos: GardenPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  activeIndex,
  onClose,
  onNavigate,
}) => {
  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen && activeIndex !== null ? photos[activeIndex] : null;
  const hasMultiple = photos.length > 1;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        onNavigate((activeIndex + 1) % photos.length);
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        onNavigate((activeIndex - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeIndex, photos.length, hasMultiple, onClose, onNavigate]);

  if (!isOpen || activeIndex === null || !activePhoto) return null;

  const goPrev = () => onNavigate((activeIndex - 1 + photos.length) % photos.length);
  const goNext = () => onNavigate((activeIndex + 1) % photos.length);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#04060f]/94 p-4 sm:p-8 animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label="Full screen memory viewer"
      onClick={onClose}
    >
      {/* Top close & counter bar */}
      <div
        className="absolute top-0 inset-x-0 flex items-center justify-between px-5 sm:px-8 py-4 safe-top"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="font-mono text-xs text-[#c7c1dd] tabular-nums">
          Memory {activeIndex + 1} of {photos.length}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#0b1024]/80 text-[#f4effa] hover:border-[#f6c96e] hover:text-[#f6c96e] transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Center framed Polaroid photograph */}
      <div
        className="relative flex max-h-[82dvh] max-w-[92vw] sm:max-w-3xl flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          key={activePhoto.id}
          className="animate-fade-up rounded-[6px] bg-[#faf3e8] p-3 pb-7 sm:p-4 sm:pb-9 shadow-[0_32px_80px_rgba(0,0,0,0.72)] text-[#2d2433]"
        >
          <img
            src={activePhoto.dataUrl}
            alt={activePhoto.caption || 'Personally chosen memory'}
            referrerPolicy="no-referrer"
            className="max-h-[62dvh] w-auto max-w-[82vw] sm:max-w-[700px] rounded-[2px] object-contain bg-[#161327]"
          />
          {(activePhoto.caption || activePhoto.dateNote) && (
            <div className="mt-3 text-center px-2">
              {activePhoto.caption && (
                <p className="font-hand text-2xl sm:text-3xl leading-snug text-[#3a2c44]">
                  {activePhoto.caption}
                </p>
              )}
              {activePhoto.dateNote && (
                <p className="mt-1 font-mono text-[11px] text-[#7b6c84]">
                  {activePhoto.dateNote}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Prev / Next navigation */}
        {hasMultiple && (
          <div className="mt-5 flex items-center gap-4">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photograph"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0b1024]/85 text-[#f4effa] hover:border-[#f6c96e] hover:text-[#f6c96e] active:scale-95 transition-all cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photograph"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0b1024]/85 text-[#f4effa] hover:border-[#f6c96e] hover:text-[#f6c96e] active:scale-95 transition-all cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
