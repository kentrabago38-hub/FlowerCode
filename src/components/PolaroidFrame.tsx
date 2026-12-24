import React from 'react';
import { Heart, ImagePlus } from 'lucide-react';
import { GardenPhoto } from '../types/photos';

interface PolaroidFrameProps {
  photo: GardenPhoto | null;
  /** Fallback caption when the photo has no custom caption */
  fallbackCaption?: string;
  /** Placeholder text shown only when no photo is uploaded yet */
  placeholderLabel?: string;
  /** Extra tilt override (degrees) */
  tiltDeg?: number;
  /** Visual scale preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Surface variant: dark-garden glow or warm-paper (inside the letter) */
  variant?: 'garden' | 'paper';
  /** Show delicate translucent masking tape on top */
  tape?: boolean;
  /** Show tiny heart/star botanical accent in corner */
  accent?: 'none' | 'heart' | 'star' | 'code';
  /** Interactive click handler (opens lightbox) */
  onClick?: () => void;
  /** Gentle ambient floating animation */
  floating?: boolean;
  /** Whether to show upload-hint placeholder styling */
  isOwnerMode?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const SIZE_CLASSES: Record<NonNullable<PolaroidFrameProps['size']>, string> = {
  xs: 'w-[120px] sm:w-[144px] p-2 pb-5',
  sm: 'w-[168px] sm:w-[196px] p-2.5 pb-6',
  md: 'w-[228px] sm:w-[264px] p-3 pb-7',
  lg: 'w-full max-w-[340px] sm:max-w-[390px] p-3.5 pb-8 sm:p-4 sm:pb-10',
};

export const PolaroidFrame: React.FC<PolaroidFrameProps> = ({
  photo,
  fallbackCaption,
  placeholderLabel = 'Memory waiting here',
  tiltDeg,
  size = 'md',
  variant = 'garden',
  tape = false,
  accent = 'none',
  onClick,
  floating = false,
  isOwnerMode = false,
  className = '',
  style,
}) => {
  const angle = tiltDeg ?? photo?.tiltDeg ?? 0;
  const caption = photo?.caption?.trim() || fallbackCaption || '';
  const aspectStyle: React.CSSProperties =
    photo && photo.width > 0 && photo.height > 0
      ? { aspectRatio: `${photo.width} / ${photo.height}` }
      : { aspectRatio: '4 / 5' };

  const frameBg =
    variant === 'paper'
      ? 'bg-[#fffcf6] shadow-[0_10px_24px_rgba(45,36,51,0.16)] border border-[#e3d6c8]'
      : 'bg-[#faf3e8] shadow-[0_18px_46px_rgba(0,0,0,0.52),0_0_0_1px_rgba(255,244,228,0.22)] hover:shadow-[0_24px_56px_rgba(0,0,0,0.62),0_0_24px_rgba(246,201,110,0.22)]';

  const interactive = Boolean(onClick && photo);

  const inner = (
    <div
      className={`group relative rounded-[4px] ${SIZE_CLASSES[size]} ${frameBg} text-[#2d2433] transition-transform duration-500 ease-out ${
        interactive ? 'cursor-pointer hover:scale-[1.03] hover:z-20 active:scale-[0.99]' : ''
      } ${floating ? 'animate-gentle-float' : ''} ${className}`}
      style={{
        transform: `rotate(${angle}deg)`,
        ...style,
      }}
    >
      {/* Translucent warm masking tape piece */}
      {tape && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 h-5 w-14 rounded-[1px] bg-[#f4e5c8]/65 shadow-sm rotate-[-2deg]"
        />
      )}

      {/* Corner botanical/romantic line accent */}
      {accent === 'heart' && (
        <Heart
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 -right-2 h-4 w-4 text-[#f28fb0] fill-[#f28fb0]/85 drop-shadow"
        />
      )}
      {accent === 'star' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 -right-2 font-mono text-lg text-[#f6c96e] drop-shadow"
        >
          *
        </span>
      )}
      {accent === 'code' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 -left-2 font-mono text-xs text-[#c2b0f6] bg-[#0b1024]/90 px-1.5 py-0.5 rounded-[2px] border border-[#c2b0f6]/30"
        >
          &lt;3
        </span>
      )}

      {/* Photograph viewport with reserved aspect ratio to eliminate layout shifts */}
      <div
        className="relative w-full overflow-hidden rounded-[2px] bg-[#161327]"
        style={aspectStyle}
      >
        {photo ? (
          <img
            src={photo.dataUrl}
            alt={caption || 'Personally chosen memory'}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          /* Refined non-stock placeholder frame (zero AI/stock photos) */
          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 px-4 text-center bg-gradient-to-br from-[#19162e] via-[#221d3b] to-[#12162d] text-[#d6cce6]">
            {isOwnerMode ? (
              <ImagePlus className="h-6 w-6 text-[#f6c96e]/80 stroke-[1.5]" />
            ) : (
              <span aria-hidden="true" className="font-mono text-lg text-[#f6c96e]/75">
                * · +
              </span>
            )}
            <p className="font-hand text-lg leading-snug text-[#e7dff4]/90">
              {isOwnerMode ? placeholderLabel : 'A little space saved for a favorite memory'}
            </p>
            {isOwnerMode && (
              <span className="font-mono text-[10px] text-[#a69ec2]">
                Add in Customize → Photos
              </span>
            )}
          </div>
        )}
      </div>

      {/* Handwritten caption area */}
      {(caption || photo?.dateNote) && (
        <div className="mt-2.5 px-1 text-center">
          {caption && (
            <p
              className={`font-hand leading-[1.22] text-[#3a2c44] ${
                size === 'xs'
                  ? 'text-sm line-clamp-1'
                  : size === 'sm'
                  ? 'text-base line-clamp-2'
                  : 'text-xl sm:text-2xl'
              }`}
            >
              {caption}
            </p>
          )}
          {photo?.dateNote && size !== 'xs' && (
            <p className="mt-1 font-mono text-[10px] text-[#7b6c84]">{photo.dateNote}</p>
          )}
        </div>
      )}
    </div>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={caption ? `View memory: ${caption}` : 'View memory full screen'}
        className="inline-block bg-transparent border-0 p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c96e] rounded-[4px]"
      >
        {inner}
      </button>
    );
  }

  return inner;
};

/**
 * Selective soft background photo wash with dark gradient scrim so text
 * remains effortless to read while her memory softly shines behind the section.
 */
interface PhotoBackdropProps {
  photo: GardenPhoto | null;
  opacity?: number;
}

export const PhotoBackdrop: React.FC<PhotoBackdropProps> = ({ photo, opacity = 0.22 }) => {
  if (!photo) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
    >
      <img
        src={photo.dataUrl}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover scale-105"
        style={{ opacity }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(6,8,18,0.68) 0%, rgba(6,8,18,0.88) 72%, rgba(6,8,18,0.96) 100%)',
        }}
      />
    </div>
  );
};
