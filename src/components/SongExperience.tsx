import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import { LyricCue } from '../config/gardenConfig';
import { gardenAudio } from '../engine/audioEngine';

interface SongExperienceProps {
  lyrics: LyricCue[];
  songTitleLabel: string;
  soundEnabled: boolean;
  volume: number;
  onToggleSound: () => void;
  onVolumeChange: (v: number) => void;
  onMoodChange: (mood: 'none' | 'bloom' | 'shimmer' | 'mainCharacter' | 'sky' | 'warmth') => void;
  onTriggerBloom: () => void;
  onEnterMainCharacter: () => void;
  onEnterSky: () => void;
}

export const SongExperience: React.FC<SongExperienceProps> = ({
  lyrics,
  songTitleLabel,
  soundEnabled,
  volume,
  onToggleSound,
  onVolumeChange,
  onMoodChange,
  onTriggerBloom,
  onEnterMainCharacter,
  onEnterSky,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioFileUrl, setAudioFileUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastCueIdRef = useRef<string | null>(null);

  const fallbackDuration =
    lyrics.length > 0 ? Math.max(...lyrics.map((l) => l.time)) + 7 : 40;
  const effectiveDuration =
    audioDuration && Number.isFinite(audioDuration) && audioDuration > 0
      ? audioDuration
      : fallbackDuration;

  useEffect(() => {
    return () => {
      if (audioFileUrl) URL.revokeObjectURL(audioFileUrl);
      gardenAudio.stopAmbientPad();
    };
  }, [audioFileUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = soundEnabled ? volume : 0;
    }
    if (!soundEnabled && isPlaying && !audioFileUrl) {
      gardenAudio.stopAmbientPad();
    } else if (soundEnabled && isPlaying && !audioFileUrl) {
      gardenAudio.startAmbientPad();
    }
  }, [soundEnabled, volume, isPlaying, audioFileUrl]);

  useEffect(() => {
    if (!isPlaying) return;

    const id = window.setInterval(() => {
      if (audioRef.current && audioFileUrl && !audioRef.current.paused) {
        setElapsed(audioRef.current.currentTime);
      } else if (!audioFileUrl) {
        setElapsed((prev) => {
          const next = prev + 0.12;
          if (next >= effectiveDuration) {
            setIsPlaying(false);
            gardenAudio.stopAmbientPad();
            return effectiveDuration;
          }
          return next;
        });
      }
    }, 120);

    return () => window.clearInterval(id);
  }, [isPlaying, audioFileUrl, effectiveDuration]);

  let activeCue: LyricCue | null = null;
  for (let i = 0; i < lyrics.length; i++) {
    if (elapsed >= lyrics[i].time) {
      activeCue = lyrics[i];
    }
  }
  const activeIdx = activeCue ? lyrics.findIndex((l) => l.id === activeCue?.id) : -1;

  useEffect(() => {
    const id = activeCue?.id ?? null;
    if (id !== lastCueIdRef.current) {
      lastCueIdRef.current = id;
      if (!activeCue) {
        onMoodChange('none');
      } else {
        onMoodChange(activeCue.mood);
        if (activeCue.mood === 'bloom') {
          onTriggerBloom();
        }
      }
    }
  }, [activeCue, onMoodChange, onTriggerBloom]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
      audioRef.current?.pause();
      gardenAudio.stopAmbientPad();
      return;
    }

    if (elapsed >= effectiveDuration - 0.3) {
      setElapsed(0);
      lastCueIdRef.current = null;
      if (audioRef.current) audioRef.current.currentTime = 0;
    }

    setIsPlaying(true);
    if (audioFileUrl && audioRef.current) {
      audioRef.current.volume = soundEnabled ? volume : 0;
      audioRef.current.play().catch(() => {
        setIsPlaying(false);
      });
    } else if (soundEnabled) {
      gardenAudio.startAmbientPad();
    }
  };

  const handleRestart = () => {
    setElapsed(0);
    lastCueIdRef.current = null;
    onMoodChange('none');
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      }
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioFileUrl) URL.revokeObjectURL(audioFileUrl);
    const url = URL.createObjectURL(file);
    setAudioFileUrl(url);
    setAudioFileName(file.name);
    setAudioDuration(null);
    setElapsed(0);
    lastCueIdRef.current = null;
    setIsPlaying(false);
    gardenAudio.stopAmbientPad();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setElapsed(next);
    lastCueIdRef.current = null;
    if (audioRef.current && audioFileUrl) {
      audioRef.current.currentTime = next;
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  };

  const renderHighlightedText = (cue: LyricCue) => {
    if (!cue.highlight || !cue.text.includes(cue.highlight)) {
      return cue.text;
    }
    const idx = cue.text.indexOf(cue.highlight);
    const before = cue.text.slice(0, idx);
    const after = cue.text.slice(idx + cue.highlight.length);
    return (
      <>
        {before}
        <span className="text-[#f6c96e] italic">{cue.highlight}</span>
        {after}
      </>
    );
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      {audioFileUrl && (
        <audio
          ref={audioRef}
          src={audioFileUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setAudioDuration(d);
          }}
          onEnded={() => {
            setIsPlaying(false);
            onMoodChange('none');
          }}
        />
      )}

      {/* Active poetic lyric stage */}
      <div className="min-h-[155px] sm:min-h-[180px] flex flex-col items-center justify-center text-center px-4 py-8">
        {activeCue ? (
          <div key={activeCue.id} className="animate-fade-up space-y-4">
            <p className="font-mono text-xs text-[#9c96b8] tracking-wide tabular-nums">
              Moment {activeIdx + 1} of {lyrics.length}
            </p>
            <blockquote
              className="font-display text-2xl sm:text-3xl md:text-4xl font-normal leading-snug text-[#f4effa] max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              “{renderHighlightedText(activeCue)}”
            </blockquote>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="font-display italic text-xl sm:text-2xl text-[#d7d0e8]">
              Press play to watch the bouquet brighten alongside each line.
            </p>
            <p className="font-mono text-xs text-[#8f89ab]">
              Use the gentle ambient harmony below or attach your own song file.
            </p>
          </div>
        )}
      </div>

      {/* Slim editorial hairline player bar */}
      <div className="border-t border-b border-white/10 py-5 px-2 sm:px-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handlePlayToggle}
              aria-label={isPlaying ? 'Pause song experience' : 'Play song experience'}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f6c96e] text-[#14101d] hover:bg-[#ffdb8e] active:scale-95 transition-all cursor-pointer"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart lyrics from beginning"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#b7b1ce] hover:text-[#f6c96e] active:scale-95 transition-all cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-[#f4effa] truncate max-w-[175px] sm:max-w-[260px]">
                  {audioFileName ?? songTitleLabel}
                </p>
                {/* Lightweight CSS-only soundwave bars when playing */}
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
                {audioFileName ? 'Local audio attached' : 'Gentle ambient pad'}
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
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFilePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 font-mono text-xs text-[#c7c1dd] hover:text-[#f6c96e] transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
            >
              {audioFileName ? <Music className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
              {audioFileName ? 'Change audio file' : 'Attach your song'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onEnterMainCharacter}
              className="font-mono text-xs text-[#f6c96e]/90 hover:text-[#ffe09a] border-b border-transparent hover:border-[#f6c96e]/50 transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              Main character moment
            </button>
            <button
              type="button"
              onClick={onEnterSky}
              className="font-mono text-xs text-[#c2b0f6] hover:text-[#e6dcff] border-b border-transparent hover:border-[#c2b0f6]/50 transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              Lift your head to the sky
            </button>
          </div>
        </div>
      </div>

      {/* Quick cue switcher */}
      <div className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-mono text-[#908aad]">
        {lyrics.map((cue, i) => {
          const isCurrent = cue.id === activeCue?.id;
          return (
            <button
              key={cue.id}
              type="button"
              onClick={() => {
                setElapsed(cue.time);
                lastCueIdRef.current = null;
                if (audioRef.current && audioFileUrl) {
                  audioRef.current.currentTime = cue.time;
                }
                onMoodChange(cue.mood);
              }}
              className={`cursor-pointer transition-colors whitespace-nowrap py-1 ${
                isCurrent
                  ? 'text-[#f6c96e] border-b border-[#f6c96e]/70'
                  : 'hover:text-[#f4effa]'
              }`}
            >
              {String(i + 1).padStart(2, '0')} · {cue.mood === 'mainCharacter' ? 'spotlight' : cue.mood}
            </button>
          );
        })}
      </div>
    </div>
  );
};
