import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import { gardenAudio } from '../engine/audioEngine';

interface SongExperienceProps {
  songTitleLabel: string;
  highlightedLyric: string;
  /** Resolved playable URL (local persisted blob URL, /audio/... on Vercel, or HTTPS URL) */
  songUrl: string | null;
  songSourceLabel?: string | null;
  isOwnerMode: boolean;
  soundEnabled: boolean;
  volume: number;
  onToggleSound: () => void;
  onVolumeChange: (v: number) => void;
  onMoodChange: (mood: 'none' | 'bloom' | 'shimmer' | 'mainCharacter' | 'sky' | 'warmth') => void;
  onSelectSongFile: (file: File) => void;
  onEnterSky: () => void;
}

const DEFAULT_DURATION_SEC = 40;

export const SongExperience: React.FC<SongExperienceProps> = ({
  songTitleLabel,
  highlightedLyric,
  songUrl,
  songSourceLabel = null,
  isOwnerMode,
  soundEnabled,
  volume,
  onToggleSound,
  onVolumeChange,
  onMoodChange,
  onSelectSongFile,
  onEnterSky,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasAudioFile = Boolean(songUrl) && !audioError;
  const effectiveDuration =
    hasAudioFile && audioDuration && Number.isFinite(audioDuration) && audioDuration > 0
      ? audioDuration
      : DEFAULT_DURATION_SEC;

  // Reset playback state smoothly if the configured song URL changes
  useEffect(() => {
    setAudioDuration(null);
    setAudioError(false);
    setElapsed(0);
    setIsPlaying(false);
    gardenAudio.stopAmbientPad();
  }, [songUrl]);

  useEffect(() => {
    return () => {
      gardenAudio.stopAmbientPad();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = soundEnabled ? volume : 0;
    }
    if (!soundEnabled && isPlaying && !hasAudioFile) {
      gardenAudio.stopAmbientPad();
    } else if (soundEnabled && isPlaying && !hasAudioFile) {
      gardenAudio.startAmbientPad();
    }
  }, [soundEnabled, volume, isPlaying, hasAudioFile]);

  useEffect(() => {
    if (!isPlaying) return;

    const id = window.setInterval(() => {
      if (audioRef.current && hasAudioFile && !audioRef.current.paused) {
        setElapsed(audioRef.current.currentTime);
      } else if (!hasAudioFile) {
        setElapsed((prev) => {
          const next = prev + 0.12;
          if (next >= effectiveDuration) {
            setIsPlaying(false);
            gardenAudio.stopAmbientPad();
            onMoodChange('none');
            return effectiveDuration;
          }
          return next;
        });
      }
    }, 120);

    return () => window.clearInterval(id);
  }, [isPlaying, hasAudioFile, effectiveDuration, onMoodChange]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
      audioRef.current?.pause();
      gardenAudio.stopAmbientPad();
      onMoodChange('none');
      return;
    }

    if (elapsed >= effectiveDuration - 0.3) {
      setElapsed(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
    }

    setIsPlaying(true);
    onMoodChange('sky');
    if (hasAudioFile && audioRef.current) {
      audioRef.current.volume = soundEnabled ? volume : 0;
      audioRef.current.play().catch(() => {
        setIsPlaying(false);
        onMoodChange('none');
      });
    } else if (soundEnabled) {
      gardenAudio.startAmbientPad();
    }
  };

  const handleRestart = () => {
    setElapsed(0);
    if (audioRef.current && hasAudioFile) {
      audioRef.current.currentTime = 0;
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      }
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onSelectSongFile(file);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setElapsed(next);
    if (audioRef.current && hasAudioFile) {
      audioRef.current.currentTime = next;
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      {songUrl && !audioError && (
        <audio
          ref={audioRef}
          src={songUrl}
          preload="metadata"
          playsInline
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setAudioDuration(d);
          }}
          onError={() => {
            setAudioError(true);
            setIsPlaying(false);
          }}
          onEnded={() => {
            setIsPlaying(false);
            onMoodChange('none');
          }}
        />
      )}

      {/* Single highlighted favorite lyric */}
      <div className="py-6 sm:py-8 text-center">
        <button
          type="button"
          onClick={onEnterSky}
          className="group inline-flex flex-col items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6c96e] rounded-lg px-3 py-2"
        >
          <blockquote
            className={`font-display italic text-[clamp(1.9rem,4.5vw,3rem)] font-normal leading-snug transition-colors duration-700 ${
              isPlaying
                ? 'sky-lyric-word'
                : 'text-[#ffe6a7] group-hover:text-[#fff3cd]'
            }`}
            style={{ textWrap: 'balance' }}
          >
            “{highlightedLyric}”
          </blockquote>
          <span className="font-mono text-[11px] text-[#b7b1ce]/85 group-hover:text-[#f6c96e] transition-colors">
            Her favorite line · tap to feel this moment
          </span>
        </button>
      </div>

      {/* Pure minimal song player bar */}
      <div className="border-t border-b border-white/10 py-5 px-2 sm:px-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handlePlayToggle}
              aria-label={isPlaying ? 'Pause song' : 'Play song'}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f6c96e] text-[#14101d] hover:bg-[#ffdb8e] active:scale-95 transition-all cursor-pointer"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart song"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#b7b1ce] hover:text-[#f6c96e] active:scale-95 transition-all cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-[#f4effa] truncate max-w-[175px] sm:max-w-[260px]">
                  {songTitleLabel}
                </p>
                {isPlaying && soundEnabled && (
                  <span aria-hidden="true" className="inline-flex items-end gap-[2px] h-3 shrink-0">
                    <span className="sound-bar w-[2px] h-full bg-[#f6c96e]" style={{ animationDelay: '0s' }} />
                    <span className="sound-bar w-[2px] h-full bg-[#f28fb0]" style={{ animationDelay: '0.2s' }} />
                    <span className="sound-bar w-[2px] h-full bg-[#c2b0f6]" style={{ animationDelay: '0.4s' }} />
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] text-[#9c96b8] tabular-nums">
                {formatTime(elapsed)} / {formatTime(effectiveDuration)}
                <span aria-hidden="true"> · </span>
                {hasAudioFile
                  ? songSourceLabel || 'Ready to play'
                  : audioError
                  ? 'Audio file missing — playing ambient pad'
                  : 'Ambient pad'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="inline-flex h-10 w-10 items-center justify-center text-[#c7c1dd] hover:text-[#f6c96e] transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={soundEnabled ? volume : 0}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume control"
              className="w-20 accent-[#f6c96e] cursor-pointer"
            />
          </div>
        </div>

        {/* Progress scrubber */}
        <input
          type="range"
          min={0}
          max={effectiveDuration}
          step={0.1}
          value={Math.min(elapsed, effectiveDuration)}
          onChange={handleSeek}
          aria-label="Playback position"
          className="w-full h-1 bg-white/15 rounded-full accent-[#f6c96e] cursor-pointer"
        />

        {/* Secondary actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {isOwnerMode ? (
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.m4a,.wav,.ogg"
                onChange={handleFilePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 font-mono text-xs text-[#c7c1dd] hover:text-[#f6c96e] transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
              >
                {hasAudioFile ? <Music className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
                {hasAudioFile ? 'Change song file' : 'Attach her favorite song'}
              </button>
            </div>
          ) : (
            <span className="font-mono text-[11px] text-[#8f89ab]">
              Press play and feel every moment
            </span>
          )}

          <button
            type="button"
            onClick={onEnterSky}
            className="font-mono text-xs text-[#c2b0f6] hover:text-[#e6dcff] border-b border-transparent hover:border-[#c2b0f6]/50 transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
          >
            {highlightedLyric}
          </button>
        </div>
      </div>
    </div>
  );
};
