import React from 'react';
import { GardenPhoto } from '../types/photos';
import { PolaroidFrame } from './PolaroidFrame';
import { Reveal } from './Reveal';

interface FirstMemorySectionProps {
  photo: GardenPhoto | null;
  isOwnerMode: boolean;
  onOpenPhoto: (photo: GardenPhoto) => void;
  onOpenStudio: () => void;
}

/**
 * Dedicated Section A — placed after the main code-generated bouquet.
 */
export const FirstMemorySection: React.FC<FirstMemorySectionProps> = ({
  photo,
  isOwnerMode,
  onOpenPhoto,
  onOpenStudio,
}) => {
  if (!photo && !isOwnerMode) return null;

  return (
    <section
      id="first-memory"
      className="pointer-events-auto relative flex min-h-[78dvh] items-center justify-center px-6 py-20 sm:py-24"
    >
      <Reveal className="relative mx-auto flex w-full max-w-4xl flex-col items-center gap-10 md:flex-row md:items-center md:justify-center md:gap-16">
        {/* Soft readability radial scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 sm:-inset-14 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(6,8,18,0.78) 0%, rgba(6,8,18,0.42) 56%, rgba(6,8,18,0) 78%)',
          }}
        />

        <div className="relative z-10 flex justify-center shrink-0">
          <PolaroidFrame
            photo={photo}
            size="lg"
            tiltDeg={photo?.tiltDeg ?? -2.4}
            tape
            accent="heart"
            placeholderLabel="Upload one of your favorite views of her"
            fallbackCaption={photo ? undefined : ''}
            isOwnerMode={isOwnerMode}
            onClick={photo ? () => onOpenPhoto(photo) : onOpenStudio}
          />
        </div>

        <div className="relative z-10 max-w-md text-center md:text-left space-y-5">
          <p className="font-mono text-xs tracking-wide text-[#f28fb0]">
            The first memory
          </p>
          <h2
            className="font-display text-3xl sm:text-5xl font-normal leading-tight text-[#f8f3fc]"
            style={{ textWrap: 'balance' }}
          >
            One of My Favorite Views
          </h2>
          <p className="font-display italic text-xl leading-relaxed text-[#dfd8ee]">
            {photo?.caption
              ? `“${photo.caption}”`
              : 'Every flower in this garden tries to hold a little piece of the warmth you bring to an ordinary day.'}
          </p>
          {isOwnerMode && !photo && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="px-4 py-2 rounded-md border border-[#f6c96e]/45 text-[#f6c96e] font-mono text-xs hover:bg-[#f6c96e] hover:text-[#14101d] transition-colors cursor-pointer min-h-[40px]"
            >
              Add this photograph
            </button>
          )}
        </div>
      </Reveal>
    </section>
  );
};

interface MainGallerySectionProps {
  photos: GardenPhoto[];
  isOwnerMode: boolean;
  onOpenPhoto: (photo: GardenPhoto) => void;
  onOpenStudio: () => void;
}

/**
 * Dedicated Section B — Scrapbook photo gallery titled
 * "Your Cute Pictures, Personally Chosen" / "Every Little Moment With You".
 */
export const MainGallerySection: React.FC<MainGallerySectionProps> = ({
  photos,
  isOwnerMode,
  onOpenPhoto,
  onOpenStudio,
}) => {
  if (photos.length === 0 && !isOwnerMode) return null;

  const accents: Array<'heart' | 'star' | 'code' | 'none'> = ['heart', 'star', 'none', 'code'];
  const tilts = [-3.2, 2.6, -1.8, 3.1, -2.5, 1.9];

  return (
    <section
      id="gallery"
      className="pointer-events-auto relative px-6 py-24 sm:py-28"
    >
      <div className="mx-auto max-w-5xl rounded-xl bg-[#070a18]/84 border border-white/10 px-5 py-14 sm:px-12 sm:py-16">
        <Reveal className="text-center max-w-2xl mx-auto space-y-4 mb-14">
          <p className="font-mono text-xs tracking-wide text-[#f6c96e]">
            Every little moment with you
          </p>
          <h2
            className="font-display text-[clamp(2rem,4.6vw,3.4rem)] font-normal leading-tight text-[#f8f3fc]"
            style={{ textWrap: 'balance' }}
          >
            Your Cute Pictures, Personally Chosen
          </h2>
          <p className="font-display italic text-lg sm:text-xl text-[#d7d0e8]">
            Because every little picture of you deserves a special place in my little universe.
          </p>
        </Reveal>

        {photos.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-12 sm:gap-x-10 sm:gap-y-14 py-4">
            {photos.map((photo, idx) => {
              const sizePreset = photo.featured ? 'lg' : photo.size === 'lg' ? 'lg' : photo.size === 'sm' ? 'sm' : 'md';
              return (
                <Reveal
                  key={photo.id}
                  delayMs={Math.min(480, idx * 90)}
                  className={idx % 3 === 1 ? 'sm:translate-y-6' : idx % 3 === 2 ? 'sm:-translate-y-3' : ''}
                >
                  <PolaroidFrame
                    photo={photo}
                    size={sizePreset}
                    tiltDeg={photo.tiltDeg ?? tilts[idx % tilts.length]}
                    tape={idx % 2 === 0}
                    accent={accents[idx % accents.length]}
                    onClick={() => onOpenPhoto(photo)}
                  />
                </Reveal>
              );
            })}
          </div>
        ) : (
          /* Refined scrapbook placeholder collage shown strictly in Owner mode */
          <div className="space-y-8 text-center">
            <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-10 py-4">
              <PolaroidFrame
                photo={null}
                size="md"
                tiltDeg={-3.4}
                tape
                accent="heart"
                placeholderLabel="Your first chosen photo"
                isOwnerMode={isOwnerMode}
              />
              <PolaroidFrame
                photo={null}
                size="md"
                tiltDeg={2.8}
                accent="star"
                placeholderLabel="A candid smile"
                isOwnerMode={isOwnerMode}
                className="sm:translate-y-6"
              />
              <PolaroidFrame
                photo={null}
                size="sm"
                tiltDeg={-2.0}
                tape
                accent="code"
                placeholderLabel="A tiny favorite moment"
                isOwnerMode={isOwnerMode}
              />
            </div>

            <button
              type="button"
              onClick={onOpenStudio}
              className="px-5 py-2.5 rounded-md bg-[#f6c96e] text-[#14101d] font-mono text-xs font-medium hover:bg-[#ffdb8e] active:scale-[0.97] transition-all cursor-pointer min-h-[44px]"
            >
              Upload her photographs
            </button>
            <p className="font-mono text-[11px] text-[#9c96b8]">
              This upload prompt is hidden automatically in the recipient&rsquo;s shared link.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

interface KeepForeverSectionProps {
  photo: GardenPhoto | null;
  isOwnerMode: boolean;
  onOpenPhoto: (photo: GardenPhoto) => void;
  onOpenStudio: () => void;
}

/**
 * Dedicated Section C — placed directly before the handwritten love letter.
 */
export const KeepForeverSection: React.FC<KeepForeverSectionProps> = ({
  photo,
  isOwnerMode,
  onOpenPhoto,
  onOpenStudio,
}) => {
  if (!photo && !isOwnerMode) return null;

  return (
    <section
      id="keep-forever"
      className="pointer-events-auto relative flex min-h-[75dvh] items-center justify-center px-6 py-20"
    >
      <Reveal className="relative mx-auto flex w-full max-w-4xl flex-col-reverse items-center gap-10 md:flex-row md:items-center md:justify-center md:gap-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 sm:-inset-14 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(6,8,18,0.8) 0%, rgba(6,8,18,0.45) 56%, rgba(6,8,18,0) 78%)',
          }}
        />

        <div className="relative z-10 max-w-md text-center md:text-right space-y-5">
          <p className="font-mono text-xs tracking-wide text-[#c2b0f6]">
            A memory worth keeping
          </p>
          <h2
            className="font-display text-3xl sm:text-5xl font-normal leading-tight text-[#f8f3fc]"
            style={{ textWrap: 'balance' }}
          >
            If I Could Keep One Moment Forever
          </h2>
          <p className="font-display italic text-xl leading-relaxed text-[#dfd8ee]">
            {photo?.caption
              ? `“${photo.caption}”`
              : 'It would be right here—soft, quiet, and glowing just like this little corner of the night.'}
          </p>
          {isOwnerMode && !photo && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="px-4 py-2 rounded-md border border-[#c2b0f6]/45 text-[#d8ccff] font-mono text-xs hover:bg-[#c2b0f6] hover:text-[#14101d] transition-colors cursor-pointer min-h-[40px]"
            >
              Choose featured memory
            </button>
          )}
        </div>

        <div className="relative z-10 flex justify-center shrink-0">
          <PolaroidFrame
            photo={photo}
            size="lg"
            tiltDeg={photo?.tiltDeg ?? 2.6}
            tape
            accent="star"
            placeholderLabel="Select the moment you would keep forever"
            isOwnerMode={isOwnerMode}
            onClick={photo ? () => onOpenPhoto(photo) : onOpenStudio}
          />
        </div>
      </Reveal>
    </section>
  );
};

interface FinalMemorySectionProps {
  photo: GardenPhoto | null;
  caption: string;
  isOwnerMode: boolean;
  onOpenPhoto: (photo: GardenPhoto) => void;
  onOpenStudio: () => void;
}

/**
 * Dedicated Section D — placed near the ending of the website.
 */
export const FinalMemorySection: React.FC<FinalMemorySectionProps> = ({
  photo,
  caption,
  isOwnerMode,
  onOpenPhoto,
  onOpenStudio,
}) => {
  if (!photo && !isOwnerMode) return null;

  return (
    <section
      id="final-memory"
      className="pointer-events-auto relative flex min-h-[70dvh] flex-col items-center justify-center px-6 py-20 text-center"
    >
      <Reveal className="relative flex flex-col items-center gap-8 max-w-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-10 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(16,12,32,0.78) 0%, rgba(16,12,32,0.35) 56%, rgba(6,8,18,0) 78%)',
          }}
        />

        <div className="relative z-10 space-y-2">
          <p className="font-mono text-xs tracking-wide text-[#f6c96e]">
            The final picture
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-normal text-[#f8f3fc]"
            style={{ textWrap: 'balance' }}
          >
            One Last Little Memory
          </h2>
        </div>

        <div className="relative z-10">
          <PolaroidFrame
            photo={photo}
            size="lg"
            tiltDeg={photo?.tiltDeg ?? -1.8}
            tape
            accent="heart"
            fallbackCaption={caption}
            placeholderLabel="Choose a closing photograph"
            isOwnerMode={isOwnerMode}
            onClick={photo ? () => onOpenPhoto(photo) : onOpenStudio}
          />
        </div>

        <p className="relative z-10 font-hand text-2xl sm:text-3xl text-[#f4eaf9] leading-snug max-w-md">
          {caption}
        </p>
      </Reveal>
    </section>
  );
};

interface FloatingPolaroidDecorProps {
  photos: GardenPhoto[];
  position: 'heroLeft' | 'heroRight' | 'cornerRight' | 'cornerLeft';
  enabled: boolean;
  onOpenPhoto: (photo: GardenPhoto) => void;
}

/**
 * Subtle decorative floating Polaroid accents positioned strictly in outer
 * margins so they never block central text, navigation, or the code bouquet.
 */
export const FloatingPolaroidDecor: React.FC<FloatingPolaroidDecorProps> = ({
  photos,
  position,
  enabled,
  onOpenPhoto,
}) => {
  if (!enabled || photos.length === 0) return null;
  const photo = photos[0];

  const posClass =
    position === 'heroLeft'
      ? 'hidden lg:block absolute left-8 xl:left-14 bottom-28 z-10 opacity-90'
      : position === 'heroRight'
      ? 'hidden lg:block absolute right-8 xl:right-14 top-28 z-10 opacity-90'
      : position === 'cornerRight'
      ? 'hidden lg:block absolute -right-14 -top-10 z-20 opacity-95'
      : 'hidden lg:block absolute -left-14 -bottom-10 z-20 opacity-95';

  return (
    <div className={`pointer-events-auto ${posClass}`}>
      <PolaroidFrame
        photo={photo}
        size="sm"
        tiltDeg={position === 'heroLeft' || position === 'cornerLeft' ? -6 : 6}
        floating
        accent={position === 'heroRight' ? 'heart' : 'star'}
        onClick={() => onOpenPhoto(photo)}
      />
    </div>
  );
};
