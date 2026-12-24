import React, { useRef, useState } from 'react';
import { Check, CloudUpload, Copy, Download, Eye, Music, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import {
  DEFAULT_CUSTOMIZATION,
  GardenCustomization,
  buildShareableUrl,
} from '../config/gardenConfig';
import { PublishStatus, checkPublishStatus, publishGardenToGitHub } from '../engine/githubPublisher';
import { BundledSongConfig, StoredLocalSong } from '../engine/songStore';
import { GardenPhoto, PhotoDisplaySettings } from '../types/photos';
import { PhotoManagerPanel } from './PhotoManagerPanel';

interface CustomizeModalProps {
  open: boolean;
  config: GardenCustomization;
  photos: GardenPhoto[];
  photoSettings: PhotoDisplaySettings;
  bundledPhotoCount: number;
  localSong: StoredLocalSong | null;
  bundledSong: BundledSongConfig | null;
  onClose: () => void;
  onSave: (next: GardenCustomization) => void;
  onChangePhotos: (next: GardenPhoto[]) => void;
  onChangePhotoSettings: (next: PhotoDisplaySettings) => void;
  onSelectSongFile: (file: File) => void;
  onClearLocalSong: () => void;
  onChangeBundledSong: (song: BundledSongConfig | null) => void;
  onReset: () => void;
  onPreviewAsRecipient: () => void;
  initialTab?: 'photos' | 'messages' | 'letter' | 'lyrics';
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  open,
  config,
  photos,
  photoSettings,
  bundledPhotoCount,
  localSong,
  bundledSong,
  onClose,
  onSave,
  onChangePhotos,
  onChangePhotoSettings,
  onSelectSongFile,
  onClearLocalSong,
  onChangeBundledSong,
  onReset,
  onPreviewAsRecipient,
  initialTab = 'photos',
}) => {
  const songInputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState<GardenCustomization>(config);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'photos' | 'messages' | 'letter' | 'lyrics'>(initialTab);
  const [publishStatus, setPublishStatus] = useState<PublishStatus>({ configured: false });
  const [ownerPassword, setOwnerPassword] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishMessage, setPublishMessage] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraft(config);
      setCopied(false);
      setTab(initialTab);
      setPublishMessage(null);
      let active = true;
      checkPublishStatus().then((st) => {
        if (active) setPublishStatus(st);
      });
      return () => {
        active = false;
      };
    }
  }, [open, config, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateField = <K extends keyof GardenCustomization>(
    key: K,
    value: GardenCustomization[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  const handleCopyShareLink = async () => {
    onSave(draft);
    const url = buildShareableUrl(draft);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2600);
      } catch {
        // Silent ignore
      }
      document.body.removeChild(input);
    }
  };

  const inputClass =
    'w-full rounded-md bg-[#12162d] border border-white/15 px-3.5 py-2.5 text-sm text-[#f4effa] placeholder:text-[#7e7899] focus:border-[#f6c96e] focus:outline-none transition-colors';
  const labelClass = 'block font-mono text-xs text-[#b7b1ce] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04060f]/90 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Private owner customization studio"
    >
      <form
        onSubmit={handleSave}
        className="flex w-full max-w-3xl max-h-[92dvh] flex-col rounded-t-xl sm:rounded-xl bg-[#0c1022] border border-white/12 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl text-[#f4effa]">Private Owner Studio</h2>
            <p className="font-mono text-[11px] text-[#9c96b8] mt-0.5 truncate">
              Hidden on your Vercel link · Open with Ctrl+Shift+E, ?edit=1, or 5 taps on title
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onPreviewAsRecipient();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/15 font-mono text-[11px] text-[#d7d0e8] hover:border-[#f6c96e]/60 hover:text-[#f6c96e] transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview as her
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customization panel"
              className="inline-flex h-10 w-10 items-center justify-center text-[#b7b1ce] hover:text-[#f4effa] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Interactive segmented tab switcher */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-white/10 px-6 py-2.5 bg-[#090c1a]">
          {(
            [
              { id: 'photos', label: `Photos (${photos.length})` },
              { id: 'messages', label: 'Messages' },
              { id: 'letter', label: 'Love letter' },
              { id: 'lyrics', label: 'Favorite song' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white/12 text-[#f6c96e]'
                  : 'text-[#a6a2bc] hover:text-[#f4effa]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {tab === 'photos' && (
            <PhotoManagerPanel
              photos={photos}
              settings={photoSettings}
              customization={draft}
              bundledPhotoCount={bundledPhotoCount}
              exportSong={
                localSong
                  ? {
                      url: `/audio/${localSong.publicFileName}`,
                      fileName: localSong.fileName,
                      publicFileName: localSong.publicFileName,
                    }
                  : bundledSong
              }
              onChangePhotos={onChangePhotos}
              onChangeSettings={onChangePhotoSettings}
              onImportCustomization={(next) => {
                setDraft(next);
                onSave(next);
              }}
              onImportSong={onChangeBundledSong}
            />
          )}

          {tab === 'messages' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="custom-recipient">
                    Her name
                  </label>
                  <input
                    id="custom-recipient"
                    type="text"
                    className={inputClass}
                    value={draft.recipientName}
                    onChange={(e) => updateField('recipientName', e.target.value)}
                    placeholder="e.g., Maya"
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="custom-sender">
                    Your name / signature
                  </label>
                  <input
                    id="custom-sender"
                    type="text"
                    className={inputClass}
                    value={draft.senderName}
                    onChange={(e) => updateField('senderName', e.target.value)}
                    placeholder="e.g., Always yours"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-headline">
                  Opening bouquet caption
                </label>
                <textarea
                  id="custom-headline"
                  rows={2}
                  className={inputClass}
                  value={draft.romanticHeadline}
                  onChange={(e) => updateField('romanticHeadline', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-romantic-body">
                  Romantic message beneath the bouquet
                </label>
                <textarea
                  id="custom-romantic-body"
                  rows={5}
                  className={inputClass}
                  value={draft.romanticBody}
                  onChange={(e) => updateField('romanticBody', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-sky-lyric">
                  Her favorite lyric (Chapter 03 sky highlight)
                </label>
                <input
                  id="custom-sky-lyric"
                  type="text"
                  className={inputClass}
                  value={draft.skyLyricQuote}
                  onChange={(e) => updateField('skyLyricQuote', e.target.value)}
                  placeholder="Paste her favorite lyric line here"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-sky-note">
                  Whisper line beneath the lyric
                </label>
                <textarea
                  id="custom-sky-note"
                  rows={2}
                  className={inputClass}
                  value={draft.skyLyricNote}
                  onChange={(e) => updateField('skyLyricNote', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-final-sig">
                  Closing signature line
                </label>
                <input
                  id="custom-final-sig"
                  type="text"
                  className={inputClass}
                  value={draft.finalSignature}
                  onChange={(e) => updateField('finalSignature', e.target.value)}
                />
              </div>
            </>
          )}

          {tab === 'letter' && (
            <>
              <div>
                <label className={labelClass} htmlFor="custom-letter-greeting">
                  Letter greeting
                </label>
                <input
                  id="custom-letter-greeting"
                  type="text"
                  className={inputClass}
                  value={draft.letterGreeting}
                  onChange={(e) => updateField('letterGreeting', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-letter-body">
                  Letter message
                </label>
                <textarea
                  id="custom-letter-body"
                  rows={6}
                  className={inputClass}
                  value={draft.letterBody}
                  onChange={(e) => updateField('letterBody', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-letter-closing">
                  Closing line
                </label>
                <input
                  id="custom-letter-closing"
                  type="text"
                  className={inputClass}
                  value={draft.letterClosing}
                  onChange={(e) => updateField('letterClosing', e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-final-msg">
                  Final reflection message
                </label>
                <textarea
                  id="custom-final-msg"
                  rows={5}
                  className={inputClass}
                  value={draft.finalMessage}
                  onChange={(e) => updateField('finalMessage', e.target.value)}
                />
              </div>
            </>
          )}

          {tab === 'lyrics' && (
            <div className="space-y-5">
              <p className="text-sm text-[#b7b1ce] leading-relaxed">
                Upload her favorite song so it stays saved here and exports cleanly for Vercel, plus customize the title and single highlighted lyric.
              </p>

              {/* Permanent Vercel Song Setup Card */}
              <div className="rounded-lg border border-white/12 bg-[#10142a] p-4 space-y-3.5">
                <input
                  ref={songInputRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) onSelectSongFile(file);
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Music className="h-4 w-4 text-[#f6c96e] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm text-[#f4effa] truncate">
                        {localSong
                          ? localSong.fileName
                          : bundledSong?.fileName || 'No song file attached yet'}
                      </p>
                      <p className="font-mono text-[10px] text-[#9c96b8] truncate">
                        {localSong
                          ? `Target Vercel path: /audio/${localSong.publicFileName}`
                          : bundledSong?.url
                          ? `Bundled URL: ${bundledSong.url}`
                          : 'MP3, M4A, WAV, or OGG supported'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => songInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#f6c96e] text-[#14101d] font-mono text-xs font-medium hover:bg-[#ffdb8e] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {localSong || bundledSong ? 'Replace' : 'Upload song'}
                    </button>
                    {localSong && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const url = URL.createObjectURL(localSong.blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = localSong.publicFileName;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#f6c96e]/45 text-[#f6c96e] font-mono text-xs hover:bg-[#f6c96e]/12 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download file
                        </button>
                        <button
                          type="button"
                          onClick={onClearLocalSong}
                          aria-label="Remove local song"
                          className="p-1.5 text-[#a6a2bc] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="custom-song-url">
                    Or enter a hosted audio URL / Vercel path (optional)
                  </label>
                  <input
                    id="custom-song-url"
                    type="text"
                    className={inputClass}
                    value={localSong ? `/audio/${localSong.publicFileName}` : (bundledSong?.url ?? '')}
                    readOnly={Boolean(localSong)}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      onChangeBundledSong(
                        val
                          ? {
                              url: val,
                              fileName: draft.songTitleLabel || 'Her Favorite Song',
                            }
                          : null
                      );
                    }}
                    placeholder="/audio/her-song.mp3 or https://..."
                  />
                </div>

                <p className="font-mono text-[10px] text-[#b7b1ce] leading-relaxed">
                  <span className="text-[#f6c96e]">Keep on Vercel:</span> Place{' '}
                  <code className="text-[#c2b0f6]">
                    {localSong ? localSong.publicFileName : 'her-song.mp3'}
                  </code>{' '}
                  inside <code className="text-[#c2b0f6]">public/audio/</code>, click{' '}
                  <strong className="text-[#f4effa]">Export for Vercel</strong> in the Photos tab to update{' '}
                  <code className="text-[#c2b0f6]">public/photos/manifest.json</code>, then redeploy.
                </p>
              </div>

              <div>
                <label className={labelClass} htmlFor="custom-song-title">
                  Song title label
                </label>
                <input
                  id="custom-song-title"
                  type="text"
                  className={inputClass}
                  value={draft.songTitleLabel}
                  onChange={(e) => updateField('songTitleLabel', e.target.value)}
                  placeholder="Her Favorite Song"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="custom-fav-lyric">
                  Highlighted favorite lyric
                </label>
                <input
                  id="custom-fav-lyric"
                  type="text"
                  className={inputClass}
                  value={draft.skyLyricQuote}
                  onChange={(e) => updateField('skyLyricQuote', e.target.value)}
                  placeholder="Lift your head to the sky"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="custom-fav-note">
                  Whisper line beneath the lyric
                </label>
                <textarea
                  id="custom-fav-note"
                  rows={3}
                  className={inputClass}
                  value={draft.skyLyricNote}
                  onChange={(e) => updateField('skyLyricNote', e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Automatic Save to GitHub / Vercel Bar */}
        <div className="border-t border-white/10 bg-[#0b1024] px-6 py-3 space-y-2">
          {publishStatus.configured ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <CloudUpload className="h-4 w-4 text-[#f6c96e] shrink-0" />
                <p className="font-mono text-[11px] text-[#d7d0e8] truncate">
                  Auto-save to{' '}
                  <span className="text-[#f4effa]">{publishStatus.repo}</span>
                  {publishStatus.branch ? ` (${publishStatus.branch})` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Owner password"
                  aria-label="Owner publish password"
                  autoComplete="off"
                  className="w-36 rounded-md bg-[#12162d] border border-white/15 px-2.5 py-1.5 text-xs text-[#f4effa] placeholder:text-[#7e7899] focus:border-[#f6c96e] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={publishing || !ownerPassword}
                  onClick={async () => {
                    onSave(draft);
                    setPublishing(true);
                    setPublishMessage({ kind: 'info', text: 'Preparing changes…' });
                    try {
                      const result = await publishGardenToGitHub({
                        password: ownerPassword,
                        photos,
                        settings: photoSettings,
                        customization: draft,
                        localSong,
                        bundledSong,
                        onProgress: (label) => setPublishMessage({ kind: 'info', text: label }),
                      });
                      onChangePhotos(result.updatedPhotos);
                      if (result.savedSongConfig) {
                        onChangeBundledSong(result.savedSongConfig);
                      }
                      setPublishMessage({
                        kind: 'ok',
                        text: result.songSkippedReason
                          ? `Saved to GitHub! Vercel is redeploying. ${result.songSkippedReason}`
                          : 'Saved to GitHub! Vercel is automatically rebuilding her link now.',
                      });
                    } catch (err) {
                      setPublishMessage({
                        kind: 'err',
                        text: err instanceof Error ? err.message : 'Could not save to GitHub.',
                      });
                    } finally {
                      setPublishing(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#c2b0f6] text-[#14101d] font-mono text-xs font-medium hover:bg-[#d7cbff] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap min-h-[34px]"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  {publishing ? 'Saving…' : 'Save to GitHub'}
                </button>
              </div>
            </div>
          ) : (
            <p className="font-mono text-[10px] text-[#a6a2bc] leading-relaxed">
              <span className="text-[#f6c96e]">One-click GitHub auto-save:</span> Add{' '}
              <code className="text-[#c2b0f6]">GITHUB_TOKEN</code>,{' '}
              <code className="text-[#c2b0f6]">GITHUB_REPO</code>,{' '}
              <code className="text-[#c2b0f6]">GITHUB_BRANCH</code>, and{' '}
              <code className="text-[#c2b0f6]">OWNER_PUBLISH_PASSWORD</code> in Vercel Environment Variables to save directly to GitHub from here (never commit tokens to code).
            </p>
          )}
          {publishMessage && (
            <p
              className={`font-mono text-[11px] ${
                publishMessage.kind === 'ok'
                  ? 'text-emerald-300'
                  : publishMessage.kind === 'err'
                  ? 'text-rose-300'
                  : 'text-[#f6c96e]'
              }`}
            >
              {publishMessage.text}
            </p>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4 bg-[#090c1a] safe-bottom">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setDraft(DEFAULT_CUSTOMIZATION);
                onReset();
              }}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#a6a2bc] hover:text-[#f4effa] transition-colors cursor-pointer min-h-[40px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset text
            </button>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#c2b0f6] hover:text-[#e9e0ff] transition-colors cursor-pointer min-h-[40px]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Link copied' : 'Copy share link'}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-mono text-[#c7c1dd] hover:text-[#f4effa] cursor-pointer min-h-[40px]"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-md bg-[#f6c96e] text-[#14101d] text-xs font-mono font-medium hover:bg-[#ffdb8e] transition-colors cursor-pointer min-h-[40px]"
            >
              Save changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
