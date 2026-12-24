/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Volume2, VolumeX } from 'lucide-react';
import { BouquetCanvas } from './components/BouquetCanvas';
import { CustomizeModal } from './components/CustomizeModal';
import { LoveLetter } from './components/LoveLetter';
import { OpeningSequence } from './components/OpeningSequence';
import {
  FinalMemorySection,
  FirstMemorySection,
  FloatingPolaroidDecor,
  KeepForeverSection,
  MainGallerySection,
} from './components/PhotoGallery';
import { PhotoLightbox } from './components/PhotoLightbox';
import { PhotoBackdrop } from './components/PolaroidFrame';
import { Reveal } from './components/Reveal';
import { SkyLyricMoment } from './components/SkyLyricMoment';
import { SongExperience } from './components/SongExperience';
import {
  DEFAULT_CUSTOMIZATION,
  GardenCustomization,
  SceneMode,
  buildShareableUrl,
  hasGiftHash,
  hasStoredCustomization,
  loadCustomization,
  mergeCustomization,
  resetCustomization,
  saveCustomization,
} from './config/gardenConfig';
import { gardenAudio } from './engine/audioEngine';
import { FlowerMeta } from './engine/bouquetGenerator';
import {
  getPhotosForPlacement,
  getPrimaryPhotoForPlacement,
  loadAllPhotos,
  loadBundledAlbum,
  loadPhotoSettings,
  saveAllPhotos,
  savePhotoSettings,
} from './engine/photoStore';
import {
  BundledSongConfig,
  StoredLocalSong,
  clearLocalSong,
  isSupportedAudioFile,
  loadLocalSong,
  normalizeSongUrl,
  saveLocalSongFile,
} from './engine/songStore';
import {
  DEFAULT_PHOTO_SETTINGS,
  GardenPhoto,
  PhotoDisplaySettings,
} from './types/photos';

function detectExplicitStudio(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hash === '#studio') return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('edit') === '1';
}

function detectExplicitRecipient(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hash.startsWith('#gift=')) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'recipient';
}

export default function App() {
  const [config, setConfig] = useState<GardenCustomization>(() => loadCustomization());
  const [photos, setPhotos] = useState<GardenPhoto[]>([]);
  const [photoSettings, setPhotoSettings] = useState<PhotoDisplaySettings>(
    () => (typeof window !== 'undefined' ? loadPhotoSettings() : DEFAULT_PHOTO_SETTINGS)
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Private owner studio visibility — HIDDEN by default on public Vercel links.
  // Unlock only via ?edit=1, #studio, Ctrl/Cmd+Shift+E, or 5 quick taps on the title.
  const [ownerUnlocked, setOwnerUnlocked] = useState<boolean>(() =>
    !detectExplicitRecipient() && detectExplicitStudio()
  );
  const [customizeOpen, setCustomizeOpen] = useState<boolean>(() =>
    !detectExplicitRecipient() && detectExplicitStudio()
  );
  const [studioTab, setStudioTab] = useState<'photos' | 'messages' | 'letter' | 'lyrics'>('photos');
  const [bundledPhotoCount, setBundledPhotoCount] = useState<number>(0);
  const [localSong, setLocalSong] = useState<StoredLocalSong | null>(null);
  const [localSongUrl, setLocalSongUrl] = useState<string | null>(null);
  const [bundledSong, setBundledSong] = useState<BundledSongConfig | null>(null);

  const isOwnerMode = ownerUnlocked;
  const titleTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const [introDone, setIntroDone] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [bloomWaveKey, setBloomWaveKey] = useState(0);
  const [scene, setScene] = useState<SceneMode>('garden');
  const [songMoodBoost, setSongMoodBoost] = useState<
    'none' | 'bloom' | 'shimmer' | 'mainCharacter' | 'sky' | 'warmth'
  >('none');
  const [selectedFlower, setSelectedFlower] = useState<FlowerMeta | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.55);
  const [shareCopied, setShareCopied] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);

  // Typewriter state for romantic message section
  const [messageVisible, setMessageVisible] = useState(false);
  const [typedLen, setTypedLen] = useState(0);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const gardenRef = useRef<HTMLElement | null>(null);
  const messageRef = useRef<HTMLElement | null>(null);
  const songRef = useRef<HTMLElement | null>(null);
  const mainCharRef = useRef<HTMLElement | null>(null);
  const skyRef = useRef<HTMLElement | null>(null);
  const letterRef = useRef<HTMLElement | null>(null);
  const finaleRef = useRef<HTMLElement | null>(null);

  // Load bundled Vercel manifest (for every visitor) + local IndexedDB drafts (for owner edits)
  useEffect(() => {
    let active = true;
    const isRecipientView = detectExplicitRecipient();

    Promise.all([loadBundledAlbum(), loadAllPhotos(), loadLocalSong()]).then(
      ([bundled, localList, savedSong]) => {
        if (!active) return;

        const bundledPhotos = bundled?.photos ?? [];
        setBundledPhotoCount(bundledPhotos.length);

        if (bundled?.song) {
          setBundledSong(bundled.song);
        }

        if (isRecipientView) {
          if (bundledPhotos.length > 0) {
            setPhotos(bundledPhotos);
            if (bundled?.settings) setPhotoSettings(bundled.settings);
          } else if (localList.length > 0) {
            setPhotos(localList);
          }
          if (!bundled?.song && savedSong) {
            setLocalSong(savedSong);
          }
        } else {
          if (localList.length > 0) {
            setPhotos(localList);
          } else if (bundledPhotos.length > 0) {
            setPhotos(bundledPhotos);
            if (bundled?.settings) setPhotoSettings(bundled.settings);
          }
          if (savedSong) {
            setLocalSong(savedSong);
          }
        }

        if (bundled?.customization && !hasGiftHash() && !hasStoredCustomization()) {
          setConfig(mergeCustomization(bundled.customization));
        }
      }
    );

    return () => {
      active = false;
    };
  }, []);

  // Create and clean up a stable playable URL whenever the persisted local song changes
  useEffect(() => {
    if (!localSong) {
      setLocalSongUrl(null);
      return;
    }
    const url = URL.createObjectURL(localSong.blob);
    setLocalSongUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [localSong]);

  const handleSelectSongFile = useCallback(async (file: File) => {
    if (!isSupportedAudioFile(file)) return;
    const saved = await saveLocalSongFile(file);
    setLocalSong(saved);
  }, []);

  const handleClearLocalSong = useCallback(async () => {
    await clearLocalSong();
    setLocalSong(null);
  }, []);

  const activeSongUrl = localSongUrl ?? (bundledSong?.url ? normalizeSongUrl(bundledSong.url) : null);
  const activeSongSourceLabel = localSong
    ? localSong.fileName
    : bundledSong?.fileName || null;

  // Private owner keyboard shortcut (Ctrl/Cmd + Shift + E)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setOwnerUnlocked(true);
        setStudioTab('photos');
        setCustomizeOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Discreet 5-tap title unlock so the owner can open the studio on iOS/Android
  const handleBrandTap = () => {
    const now = Date.now();
    if (now - titleTapRef.current.lastAt > 2000) {
      titleTapRef.current = { count: 1, lastAt: now };
    } else {
      titleTapRef.current.count += 1;
      titleTapRef.current.lastAt = now;
    }
    if (titleTapRef.current.count >= 5) {
      titleTapRef.current = { count: 0, lastAt: 0 };
      setOwnerUnlocked(true);
      setStudioTab('photos');
      setCustomizeOpen(true);
    }
  };

  // Update page document title softly when recipient name is customized
  useEffect(() => {
    const customName = config.recipientName.trim();
    if (customName && customName !== 'My Favorite Flower') {
      document.title = `For ${customName} — A Little Garden Made Just for You`;
    } else {
      document.title = 'A Little Garden Made Just for You';
    }
  }, [config.recipientName]);

  useEffect(() => {
    gardenAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    gardenAudio.setVolume(volume);
  }, [volume]);

  // GPU-composited scroll progress hairline
  useEffect(() => {
    let raf = 0;
    let lastScrolled = false;

    const updateProgress = () => {
      raf = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
      const nextScrolled = window.scrollY > 80;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setScrolledDown(nextScrolled);
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Observe sections to shift the bouquet canvas mood organically
  useEffect(() => {
    if (!introDone) return;
    const sections: Array<{ el: HTMLElement | null; mode: SceneMode }> = [
      { el: gardenRef.current, mode: 'garden' },
      { el: messageRef.current, mode: 'garden' },
      { el: songRef.current, mode: 'song' },
      { el: mainCharRef.current, mode: 'mainCharacter' },
      { el: skyRef.current, mode: 'sky' },
      { el: letterRef.current, mode: 'letter' },
      { el: finaleRef.current, mode: 'finale' },
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        let best: { mode: SceneMode; ratio: number } | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const match = sections.find((s) => s.el === entry.target);
            if (match && (!best || entry.intersectionRatio > best.ratio)) {
              best = { mode: match.mode, ratio: entry.intersectionRatio };
            }
          }
          if (entry.target === messageRef.current && entry.isIntersecting) {
            setMessageVisible(true);
          }
        }
        if (best) {
          setScene(best.mode);
          if (best.mode === 'garden') {
            setSongMoodBoost('none');
          }
        }
      },
      { threshold: [0.22, 0.45, 0.65] }
    );

    sections.forEach((s) => {
      if (s.el) observer.observe(s.el);
    });

    return () => observer.disconnect();
  }, [introDone]);

  // Smooth typewriter animation for the romantic message
  useEffect(() => {
    if (!messageVisible) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTypedLen(config.romanticBody.length);
      return;
    }
    if (typedLen >= config.romanticBody.length) return;

    const step = window.setTimeout(() => {
      setTypedLen((prev) => Math.min(config.romanticBody.length, prev + 2));
    }, 22);
    return () => window.clearTimeout(step);
  }, [messageVisible, typedLen, config.romanticBody.length]);

  const handleChangePhotos = useCallback((next: GardenPhoto[]) => {
    setPhotos(next);
    saveAllPhotos(next);
  }, []);

  const handleChangePhotoSettings = useCallback((next: PhotoDisplaySettings) => {
    setPhotoSettings(next);
    savePhotoSettings(next);
  }, []);

  const handleOpenPhoto = useCallback(
    (target: GardenPhoto) => {
      const idx = photos.findIndex((p) => p.id === target.id);
      if (idx >= 0) setLightboxIdx(idx);
    },
    [photos]
  );

  const handleOpenStudio = useCallback((tab: 'photos' | 'messages' | 'letter' | 'lyrics' = 'photos') => {
    setStudioTab(tab);
    setCustomizeOpen(true);
  }, []);

  // Derive section photo placements cleanly
  const galleryPhotos = useMemo(() => getPhotosForPlacement(photos, 'gallery'), [photos]);
  const floatingPhotos = useMemo(() => getPhotosForPlacement(photos, 'floating'), [photos]);
  const bouquetPhotos = useMemo(() => {
    const direct = getPhotosForPlacement(photos, 'bouquet');
    return direct.length > 0 ? direct : floatingPhotos.slice(0, 2);
  }, [photos, floatingPhotos]);
  const firstMemoryPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'firstMemory', false),
    [photos]
  );
  const romanticPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'romantic', false),
    [photos]
  );
  const songBgPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'song', false),
    [photos]
  );
  const keepForeverPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'keepForever', false),
    [photos]
  );
  const letterTopPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'letterTop', false),
    [photos]
  );
  const letterBottomPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'letterBottom', false),
    [photos]
  );
  const finalMemoryPhoto = useMemo(
    () => getPrimaryPhotoForPlacement(photos, 'finalMemory', false),
    [photos]
  );

  const handleTriggerBloom = useCallback(() => {
    setBloomWaveKey((k) => k + 1);
  }, []);

  const handleReplay = useCallback(() => {
    setSelectedFlower(null);
    setSongMoodBoost('none');
    setReplayKey((k) => k + 1);
    gardenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => gardenAudio.playBloomChime(0.95), 350);
  }, []);

  const handleFlowerSelect = useCallback((flower: FlowerMeta) => {
    setSelectedFlower(flower);
  }, []);

  const handleSaveConfig = useCallback((next: GardenCustomization) => {
    setConfig(next);
    setTypedLen(next.romanticBody.length);
    saveCustomization(next);
  }, []);

  const handleResetConfig = useCallback(() => {
    setConfig(DEFAULT_CUSTOMIZATION);
    setTypedLen(DEFAULT_CUSTOMIZATION.romanticBody.length);
    resetCustomization();
  }, []);

  const handleCopyLink = async () => {
    const url = buildShareableUrl(config);
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2600);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2600);
      } catch {
        // Silent ignore
      }
      document.body.removeChild(input);
    }
  };

  const scrollTo = (el: HTMLElement | null) => {
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const typedBody = config.romanticBody.slice(0, typedLen);
  const headlineLines = config.romanticHeadline.split('\n');
  const finalParagraphs = config.finalMessage.split(/\n{2,}/).filter(Boolean);

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#060812] text-[#f4effa]">
      {/* Opening terminal typing sequence */}
      {!introDone && <OpeningSequence onComplete={() => setIntroDone(true)} />}

      {/* Fixed full-viewport atmospheric Bouquet Canvas */}
      <div
        className={`fixed inset-0 z-0 transform-gpu transition-opacity duration-500 ${
          scene === 'letter' ? 'opacity-48' : scene === 'garden' ? 'opacity-100' : 'opacity-74'
        }`}
        style={{ willChange: 'opacity, transform', WebkitBackfaceVisibility: 'hidden' }}
      >
        <BouquetCanvas
          started={introDone}
          replayKey={replayKey}
          bloomWaveKey={bloomWaveKey}
          scene={scene}
          songMoodBoost={songMoodBoost}
          onFlowerSelect={handleFlowerSelect}
        />
      </div>

      {/* Subtle readability gradient scrim strictly when scrolled past the hero */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[1] transition-opacity duration-500 ${
          scene === 'garden' ? 'opacity-0' : scene === 'mainCharacter' ? 'opacity-52' : 'opacity-65'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(6, 8, 18, 0.12) 0%, rgba(6, 8, 18, 0.72) 82%)',
        }}
      />

      {/* Hairline golden scroll progress bar along top edge */}
      <div aria-hidden="true" className="fixed top-0 inset-x-0 z-40 h-[2px] pointer-events-none">
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#a279ec] via-[#f28fb0] to-[#f6c96e]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Minimal 3-zone Top Navigation Bar */}
      <header className="fixed top-0 inset-x-0 z-30 safe-top">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 sm:px-8 py-3">
          <a
            href="#garden"
            onClick={handleBrandTap}
            className="font-display text-lg sm:text-xl tracking-tight text-[#f4effa] whitespace-nowrap shrink-0 select-none"
          >
            Wildflowers in Code
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[15px] text-[#c7c1dd]">
            <a href="#message" className="hover:text-[#f6c96e] transition-colors whitespace-nowrap shrink-0">
              Message
            </a>
            {(galleryPhotos.length > 0 || isOwnerMode) && (
              <a href="#gallery" className="hover:text-[#f6c96e] transition-colors whitespace-nowrap shrink-0">
                Memories
              </a>
            )}
            <a href="#song" className="hover:text-[#f6c96e] transition-colors whitespace-nowrap shrink-0">
              Song
            </a>
            <a href="#letter" className="hover:text-[#f6c96e] transition-colors whitespace-nowrap shrink-0">
              Love letter
            </a>
          </nav>

          {isOwnerMode ? (
            <button
              type="button"
              onClick={() => handleOpenStudio('photos')}
              className="px-4 py-2 text-xs font-mono text-[#f4effa] border border-white/20 rounded-md hover:border-[#f6c96e]/70 hover:text-[#f6c96e] bg-[#060812]/80 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              Customize
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTriggerBloom}
              className="px-4 py-2 text-xs font-mono text-[#f6c96e] border border-[#f6c96e]/40 rounded-md hover:bg-[#f6c96e] hover:text-[#14101d] bg-[#060812]/75 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              Bloom
            </button>
          )}
        </div>
      </header>

      {/* Main scrollable narrative canvas */}
      <main className="relative z-10 pointer-events-none overflow-x-clip">
        {/* 1. HERO: THE INTERACTIVE CODE-GENERATED BOUQUET */}
        <section
          id="garden"
          ref={gardenRef}
          className="relative flex min-h-[100dvh] flex-col items-center justify-between px-5 pt-20 pb-7 sm:pb-9"
          style={{ touchAction: 'pan-y' }}
        >
          {/* Floating Polaroid accents tucked cleanly in outer hero margins */}
          <FloatingPolaroidDecor
            photos={bouquetPhotos.slice(0, 1)}
            position="heroLeft"
            enabled={photoSettings.decorationsEnabled}
            onOpenPhoto={handleOpenPhoto}
          />
          <FloatingPolaroidDecor
            photos={bouquetPhotos.slice(1, 2)}
            position="heroRight"
            enabled={photoSettings.decorationsEnabled}
            onOpenPhoto={handleOpenPhoto}
          />

          <div className="pointer-events-auto text-center max-w-xl mx-auto">
            <p className="font-display italic text-base sm:text-lg text-[#d7d0e8]/95 drop-shadow-[0_2px_12px_rgba(6,8,18,0.85)]">
              For {config.recipientName}
            </p>
          </div>

          <div className="flex-1 w-full" />

          <div className="pointer-events-auto flex w-full max-w-2xl flex-col items-center gap-4 text-center">
            <div className="min-h-[44px] flex items-center justify-center px-3">
              {selectedFlower ? (
                <p
                  key={selectedFlower.id}
                  className="animate-fade-up font-display text-base sm:text-lg text-[#f7effc] drop-shadow-[0_2px_14px_rgba(6,8,18,0.95)]"
                >
                  <span className="text-[#f6c96e] font-medium">{selectedFlower.name}</span>
                  <span aria-hidden="true" className="mx-2 text-[#a6a2bc]">
                    ·
                  </span>
                  <span className="italic">{selectedFlower.meaning}</span>
                </p>
              ) : (
                <p className="font-mono text-[11px] sm:text-xs text-[#b7b1ce]/90 drop-shadow-[0_2px_10px_rgba(6,8,18,0.95)]">
                  Tap any flower in the bouquet to make it bloom
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleTriggerBloom}
                className="px-5 py-2.5 rounded-md bg-[#f6c96e] text-[#14101d] font-mono text-xs font-medium hover:bg-[#ffdb8e] active:scale-[0.97] transition-all cursor-pointer min-h-[44px] whitespace-nowrap shadow-[0_8px_28px_rgba(246,201,110,0.25)]"
              >
                Touch to make them bloom
              </button>

              <button
                type="button"
                onClick={() => scrollTo(messageRef.current)}
                className="px-4 py-2.5 rounded-md border border-white/20 bg-[#0b1024]/86 text-[#f4effa] font-mono text-xs hover:border-[#f6c96e]/60 hover:text-[#f6c96e] active:scale-[0.97] transition-all cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                A little message for you
              </button>

              <button
                type="button"
                onClick={handleReplay}
                className="px-4 py-2.5 rounded-md border border-white/15 bg-[#0b1024]/80 text-[#d2cce2] font-mono text-xs hover:border-white/35 hover:text-[#f4effa] active:scale-[0.97] transition-all cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                Replay the magic
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-md border border-white/15 bg-[#0b1024]/80 text-[#d2cce2] hover:border-[#f6c96e]/60 hover:text-[#f6c96e] active:scale-[0.96] transition-all cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => scrollTo(messageRef.current)}
              aria-label="Scroll to the message"
              className={`mt-1 inline-flex items-center justify-center text-[#c7c1dd]/75 hover:text-[#f6c96e] transition-opacity duration-500 cursor-pointer animate-gentle-float ${
                scrolledDown ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        </section>

        {/* 2. DEDICATED PHOTO AREA A — "ONE OF MY FAVORITE VIEWS" */}
        <FirstMemorySection
          photo={firstMemoryPhoto}
          isOwnerMode={isOwnerMode}
          onOpenPhoto={handleOpenPhoto}
          onOpenStudio={() => handleOpenStudio('photos')}
        />

        {/* 3. ROMANTIC MESSAGE SECTION */}
        <section
          id="message"
          ref={messageRef}
          className="pointer-events-auto relative flex min-h-[86dvh] items-center justify-center px-6 py-24"
        >
          <Reveal className="relative mx-auto max-w-2xl text-center space-y-10 bg-[#060812]/84 rounded-xl px-6 py-12 sm:px-12 sm:py-16 border border-white/10">
            <FloatingPolaroidDecor
              photos={romanticPhoto ? [romanticPhoto] : []}
              position="cornerRight"
              enabled={photoSettings.decorationsEnabled}
              onOpenPhoto={handleOpenPhoto}
            />

            <h1
              className="font-display text-[clamp(2rem,4.4vw,3.35rem)] leading-[1.18] font-normal text-[#f8f3fc]"
              style={{ textWrap: 'balance' }}
            >
              {headlineLines.map((line, i) => (
                <span key={i} className={i === 0 ? 'block' : 'block italic text-[#f6c96e] mt-1'}>
                  {line}
                </span>
              ))}
            </h1>

            <div className="mx-auto h-[1px] w-20 bg-gradient-to-r from-transparent via-[#f6c96e]/65 to-transparent animate-shimmer-line" />

            <div className="font-hand text-[26px] sm:text-[30px] leading-[1.45] text-[#ede6f6] whitespace-pre-line min-h-[210px]">
              {typedBody}
              {typedLen < config.romanticBody.length && (
                <span
                  aria-hidden="true"
                  className="ml-1 inline-block h-[0.85em] w-[2px] translate-y-[2px] bg-[#f6c96e] animate-caret"
                />
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => scrollTo(songRef.current)}
                className="font-mono text-xs tracking-wide text-[#c2b0f6] hover:text-[#f6c96e] border-b border-[#c2b0f6]/40 hover:border-[#f6c96e]/60 pb-1 transition-colors cursor-pointer"
              >
                Listen to her favorite song
              </button>
            </div>
          </Reveal>
        </section>

        {/* 4. DEDICATED PHOTO AREA B — "YOUR CUTE PICTURES, PERSONALLY CHOSEN" */}
        <MainGallerySection
          photos={galleryPhotos}
          isOwnerMode={isOwnerMode}
          onOpenPhoto={handleOpenPhoto}
          onOpenStudio={() => handleOpenStudio('photos')}
        />

        {/* 5. SONG-INSPIRED EXPERIENCE */}
        <section
          id="song"
          ref={songRef}
          className="pointer-events-auto relative flex min-h-[85dvh] flex-col items-center justify-center px-6 py-24"
        >
          <Reveal className="relative mx-auto w-full max-w-3xl rounded-xl bg-[#070a18]/88 border border-white/10 px-6 py-12 sm:px-12 sm:py-16">
            {photoSettings.backgroundAccentsEnabled && songBgPhoto && (
              <PhotoBackdrop photo={songBgPhoto} opacity={0.2} />
            )}

            <div className="relative z-10">
              <div className="text-center mb-4 space-y-2">
                <p className="font-mono text-xs tracking-wide text-[#f6c96e]">
                  Her favorite song
                </p>
                <h2
                  className="font-display text-3xl sm:text-4xl font-normal text-[#f4effa]"
                  style={{ textWrap: 'balance' }}
                >
                  A Song for You
                </h2>
              </div>

              <SongExperience
                songTitleLabel={config.songTitleLabel}
                highlightedLyric={config.skyLyricQuote}
                songUrl={activeSongUrl}
                songSourceLabel={activeSongSourceLabel}
                isOwnerMode={isOwnerMode}
                soundEnabled={soundEnabled}
                volume={volume}
                onToggleSound={() => setSoundEnabled((s) => !s)}
                onVolumeChange={setVolume}
                onMoodChange={setSongMoodBoost}
                onSelectSongFile={handleSelectSongFile}
                onEnterSky={() => scrollTo(skyRef.current)}
              />
            </div>
          </Reveal>
        </section>

        {/* 6. THE MAIN CHARACTER MOMENT */}
        <section
          id="spotlight"
          ref={mainCharRef}
          className="pointer-events-auto relative flex min-h-[100dvh] flex-col items-center justify-center px-6 py-28 text-center"
        >
          <Reveal className="relative max-w-3xl space-y-8 px-6 py-12 sm:px-10 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 sm:-inset-12 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(10, 9, 26, 0.78) 0%, rgba(10, 9, 26, 0.45) 50%, rgba(6, 8, 18, 0) 76%)',
              }}
            />
            <div className="relative z-10 space-y-8">
              <p className="font-mono text-xs tracking-wide text-[#f6c96e]">
                A quiet reminder
              </p>

              <h2
                className="font-display text-[clamp(2.25rem,5.2vw,4rem)] font-normal leading-[1.15] text-[#fff6df] drop-shadow-[0_0_32px_rgba(246,201,110,0.45)]"
                style={{ textWrap: 'balance' }}
              >
                {config.mainCharacterLine}
              </h2>

              <p className="mx-auto max-w-xl font-display italic text-xl sm:text-2xl leading-relaxed text-[#f0e8fa] drop-shadow-[0_2px_18px_rgba(6,8,18,0.95)]">
                {config.mainCharacterSubline}
              </p>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={handleTriggerBloom}
                  className="px-5 py-2.5 rounded-md border border-[#f6c96e]/55 bg-[#0b1024]/82 text-[#ffe3a1] font-mono text-xs hover:bg-[#f6c96e] hover:text-[#14101d] active:scale-[0.97] transition-all cursor-pointer min-h-[44px]"
                >
                  Illuminate the bouquet
                </button>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 7. LIFT YOUR HEAD TO THE SKY */}
        <section
          id="sky"
          ref={skyRef}
          className="pointer-events-auto relative flex min-h-[100dvh] flex-col items-center justify-center px-4 sm:px-6 py-24"
        >
          <SkyLyricMoment
            lyric={config.skyLyricQuote}
            subline={config.skyLyricNote}
            onFeelMoment={() => {
              setSongMoodBoost('sky');
              handleTriggerBloom();
            }}
          />
        </section>

        {/* 8. DEDICATED PHOTO AREA C — "IF I COULD KEEP ONE MOMENT FOREVER" */}
        <KeepForeverSection
          photo={keepForeverPhoto}
          isOwnerMode={isOwnerMode}
          onOpenPhoto={handleOpenPhoto}
          onOpenStudio={() => handleOpenStudio('photos')}
        />

        {/* 9. PHOTO-ENHANCED DIGITAL LOVE LETTER */}
        <section
          id="letter"
          ref={letterRef}
          className="pointer-events-auto relative flex min-h-[96dvh] flex-col items-center justify-center px-6 py-24"
        >
          <Reveal className="w-full max-w-2xl space-y-12 text-center">
            <div className="space-y-3">
              <p className="font-mono text-xs tracking-wide text-[#f28fb0]">
                A hidden surprise
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl font-normal text-[#f4effa]"
                style={{ textWrap: 'balance' }}
              >
                One last thing waiting for you
              </h2>
            </div>

            <LoveLetter
              greeting={config.letterGreeting}
              body={config.letterBody}
              closing={config.letterClosing}
              senderName={config.senderName}
              recipientName={config.recipientName}
              topPhoto={letterTopPhoto}
              bottomPhoto={letterBottomPhoto}
              onOpenPhoto={handleOpenPhoto}
              onOpened={() => setBloomWaveKey((k) => k + 1)}
            />
          </Reveal>
        </section>

        {/* 10. DEDICATED PHOTO AREA D — "ONE LAST LITTLE MEMORY" */}
        <FinalMemorySection
          photo={finalMemoryPhoto}
          caption={photoSettings.finalCaption}
          isOwnerMode={isOwnerMode}
          onOpenPhoto={handleOpenPhoto}
          onOpenStudio={() => handleOpenStudio('photos')}
        />

        {/* 11. FINAL EMOTIONAL MESSAGE */}
        <section
          id="finale"
          ref={finaleRef}
          className="pointer-events-auto relative flex min-h-[92dvh] flex-col items-center justify-center px-6 py-24 text-center"
        >
          <Reveal className="relative mx-auto max-w-2xl rounded-xl bg-[#060812]/84 border border-white/10 px-6 py-14 sm:px-12 sm:py-16 space-y-8">
            <FloatingPolaroidDecor
              photos={floatingPhotos.slice(2, 3)}
              position="cornerLeft"
              enabled={photoSettings.decorationsEnabled}
              onOpenPhoto={handleOpenPhoto}
            />

            <div className="space-y-5 font-display text-xl sm:text-2xl leading-relaxed text-[#eee7f7]">
              {finalParagraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="mx-auto h-[1px] w-24 bg-gradient-to-r from-transparent via-[#f6c96e]/70 to-transparent animate-shimmer-line" />

            <p
              className="font-display italic text-2xl sm:text-3xl text-[#f6c96e]"
              style={{ textWrap: 'balance' }}
            >
              “{config.finalSignature}”
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <button
                type="button"
                onClick={handleReplay}
                className="px-5 py-2.5 rounded-md bg-[#f6c96e] text-[#14101d] font-mono text-xs font-medium hover:bg-[#ffdb8e] active:scale-[0.97] transition-all cursor-pointer min-h-[44px]"
              >
                Watch it bloom again
              </button>
              {isOwnerMode && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-white/20 text-[#f4effa] font-mono text-xs hover:border-[#f6c96e]/60 hover:text-[#f6c96e] active:scale-[0.97] transition-all cursor-pointer min-h-[44px]"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      Link copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy share link
                    </>
                  )}
                </button>
              )}
            </div>
          </Reveal>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 pointer-events-auto border-t border-white/10 bg-[#050711]/90 px-6 py-8 safe-bottom text-center space-y-2">
        <p className="font-display italic text-base text-[#d7d0e8]">
          Real flowers may fade, but this little garden was made to bloom forever.
        </p>
        <p className="font-mono text-[11px] text-[#908aad]">
          If something doesn&rsquo;t display correctly, try opening this page in Chrome or Safari.
        </p>
      </footer>

      {/* Full-screen photo lightbox */}
      <PhotoLightbox
        photos={photos}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onNavigate={setLightboxIdx}
      />

      {/* Private Owner Customization Studio */}
      <CustomizeModal
        open={customizeOpen}
        config={config}
        photos={photos}
        photoSettings={photoSettings}
        bundledPhotoCount={bundledPhotoCount}
        localSong={localSong}
        bundledSong={bundledSong}
        initialTab={studioTab}
        onClose={() => setCustomizeOpen(false)}
        onSave={handleSaveConfig}
        onChangePhotos={handleChangePhotos}
        onChangePhotoSettings={handleChangePhotoSettings}
        onSelectSongFile={handleSelectSongFile}
        onClearLocalSong={handleClearLocalSong}
        onChangeBundledSong={setBundledSong}
        onReset={handleResetConfig}
        onPreviewAsRecipient={() => {
          setCustomizeOpen(false);
          setOwnerUnlocked(false);
        }}
      />
    </div>
  );
}
