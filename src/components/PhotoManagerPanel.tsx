import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GardenCustomization,
  mergeCustomization,
} from '../config/gardenConfig';
import {
  compressImageFile,
  createGardenPhoto,
  exportVercelManifestJson,
  isSupportedImageFile,
  parseAlbumJson,
} from '../engine/photoStore';
import { BundledSongConfig } from '../engine/songStore';
import {
  ALL_PLACEMENTS,
  GardenPhoto,
  PLACEMENT_LABELS,
  PhotoDisplaySettings,
  PhotoPlacement,
} from '../types/photos';

interface PhotoManagerPanelProps {
  photos: GardenPhoto[];
  settings: PhotoDisplaySettings;
  customization: GardenCustomization;
  bundledPhotoCount: number;
  exportSong: BundledSongConfig | null;
  onChangePhotos: (next: GardenPhoto[]) => void;
  onChangeSettings: (next: PhotoDisplaySettings) => void;
  onImportCustomization: (next: GardenCustomization) => void;
  onImportSong: (song: BundledSongConfig | null) => void;
}

export const PhotoManagerPanel: React.FC<PhotoManagerPanelProps> = ({
  photos,
  settings,
  customization,
  bundledPhotoCount,
  exportSong,
  onChangePhotos,
  onChangeSettings,
  onImportCustomization,
  onImportSong,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 3200);
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(isSupportedImageFile);
    if (files.length === 0) {
      flashNotice('Please choose JPG, JPEG, PNG, or WebP images.');
      return;
    }

    setBusy(true);
    try {
      const added: GardenPhoto[] = [];
      let nextOrder = photos.length;
      for (const file of files) {
        const compressed = await compressImageFile(file);
        added.push(createGardenPhoto(compressed, file.name, nextOrder++, ['gallery', 'floating']));
      }
      const next = [...photos, ...added].map((p, idx) => ({ ...p, order: idx }));
      onChangePhotos(next);
      flashNotice(`Added ${added.length} resized ${added.length === 1 ? 'photo' : 'photos'}.`);
    } catch {
      flashNotice('Could not process one of the selected images.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    if (!isSupportedImageFile(file)) {
      flashNotice('Unsupported format. Use JPG, PNG, or WebP.');
      return;
    }
    setBusy(true);
    try {
      const compressed = await compressImageFile(file);
      onChangePhotos(
        photos.map((p) =>
          p.id === targetId
            ? {
                ...p,
                dataUrl: compressed.dataUrl,
                fileName: file.name,
                width: compressed.width,
                height: compressed.height,
                aspect: compressed.aspect,
              }
            : p
        )
      );
      flashNotice('Photograph replaced.');
    } catch {
      flashNotice('Failed to replace photograph.');
    } finally {
      setBusy(false);
      replaceTargetIdRef.current = null;
    }
  };

  const handleDelete = (id: string) => {
    const filtered = photos
      .filter((p) => p.id !== id)
      .map((p, idx) => ({ ...p, order: idx }));
    onChangePhotos(filtered);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    onChangePhotos(copy.map((p, idx) => ({ ...p, order: idx })));
  };

  const toggleFeatured = (id: string) => {
    onChangePhotos(photos.map((p) => (p.id === id ? { ...p, featured: !p.featured } : p)));
  };

  const togglePlacement = (id: string, placement: PhotoPlacement) => {
    onChangePhotos(
      photos.map((p) => {
        if (p.id !== id) return p;
        const exists = p.placements.includes(placement);
        const nextPlacements = exists
          ? p.placements.filter((pl) => pl !== placement)
          : [...p.placements, placement];
        return { ...p, placements: nextPlacements };
      })
    );
  };

  const updatePhoto = (id: string, patch: Partial<GardenPhoto>) => {
    onChangePhotos(photos.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleExport = () => {
    const json = exportVercelManifestJson(photos, settings, customization, exportSong);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    flashNotice(
      exportSong?.publicFileName
        ? `Downloaded manifest.json! Also put ${exportSong.publicFileName} in public/audio/ before deploying.`
        : 'Downloaded manifest.json — replace public/photos/manifest.json & push to Vercel.'
    );
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseAlbumJson(text);
      onChangePhotos(backup.photos);
      onChangeSettings(backup.settings);
      if (backup.customization) {
        onImportCustomization(mergeCustomization(backup.customization));
      }
      if (backup.song) {
        onImportSong(backup.song);
      }
      flashNotice(`Imported ${backup.photos.length} memories.`);
    } catch {
      flashNotice('That file is not a valid manifest or backup JSON.');
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleReplaceFile}
        className="hidden"
      />
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        onChange={handleImport}
        className="hidden"
      />

      {/* Upload & Drag-Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-lg border border-dashed px-5 py-7 text-center transition-colors ${
          dragging
            ? 'border-[#f6c96e] bg-[#f6c96e]/10'
            : 'border-white/20 bg-[#10142a]'
        }`}
      >
        <Upload className="mx-auto h-6 w-6 text-[#f6c96e] mb-2" />
        <p className="font-display text-xl text-[#f4effa]">
          {busy ? 'Optimizing your photographs…' : 'Add her photographs'}
        </p>
        <p className="font-mono text-[11px] text-[#a6a2bc] mt-1">
          Drag & drop or choose multiple JPG, PNG, or WebP files. Auto-resized for fast iOS & Android loading.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-md bg-[#f6c96e] text-[#14101d] font-mono text-xs font-medium hover:bg-[#ffdb8e] disabled:opacity-60 cursor-pointer min-h-[40px]"
          >
            Upload photos
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#f6c96e]/50 text-[#f6c96e] font-mono text-xs hover:bg-[#f6c96e]/12 cursor-pointer min-h-[40px]"
          >
            <Download className="h-3.5 w-3.5" />
            Export for Vercel
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3.5 py-2 rounded-md border border-white/15 text-[#d7d0e8] font-mono text-xs hover:border-[#c2b0f6] cursor-pointer min-h-[40px]"
          >
            Import manifest
          </button>
        </div>
        {notice && (
          <p className="mt-3 font-mono text-xs text-[#f6c96e]">{notice}</p>
        )}
      </div>

      {/* Global Decoration Toggles & Final Memory Caption */}
      <div className="border-t border-b border-white/10 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2.5 text-xs font-mono text-[#e4dff2] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.decorationsEnabled}
              onChange={(e) =>
                onChangeSettings({ ...settings, decorationsEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#f6c96e]"
            />
            Show floating Polaroid decorations
          </label>
          <label className="inline-flex items-center gap-2.5 text-xs font-mono text-[#e4dff2] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.backgroundAccentsEnabled}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  backgroundAccentsEnabled: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#f6c96e]"
            />
            Soft section background photo accents
          </label>
        </div>
        <div>
          <label className="block font-mono text-[11px] text-[#b7b1ce] mb-1">
            Caption for “One Last Little Memory”
          </label>
          <input
            type="text"
            value={settings.finalCaption}
            onChange={(e) =>
              onChangeSettings({ ...settings, finalCaption: e.target.value })
            }
            className="w-full rounded-md bg-[#12162d] border border-white/15 px-3 py-2 text-sm text-[#f4effa] focus:border-[#f6c96e] focus:outline-none"
          />
        </div>
        <p className="font-mono text-[10px] text-[#b7b1ce] leading-relaxed">
          <span className="text-[#f6c96e]">Vercel publishing:</span> Currently{' '}
          <span className="text-[#f4effa]">{bundledPhotoCount}</span>{' '}
          {bundledPhotoCount === 1 ? 'photo is' : 'photos are'} bundled inside{' '}
          <code className="text-[#c2b0f6]">public/photos/manifest.json</code>. After uploading or editing photos and text here, click{' '}
          <strong className="text-[#f4effa]">Export for Vercel</strong>, replace{' '}
          <code className="text-[#c2b0f6]">public/photos/manifest.json</code> in your repo, and redeploy—she will see every photo & message on her phone, and Customize stays completely hidden.
        </p>
      </div>

      {/* Uploaded Photographs List */}
      {photos.length === 0 ? (
        <p className="py-6 text-center font-display italic text-lg text-[#b7b1ce]">
          No photographs uploaded yet. Every placeholder frame stays tasteful until you add your own.
        </p>
      ) : (
        <div className="space-y-5">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="rounded-lg border border-white/10 bg-[#101428] p-4 space-y-4"
            >
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded bg-[#faf3e8] p-1 pb-3">
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption || photo.fileName}
                    className="h-full w-full object-cover rounded-[2px]"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#9c96b8] truncate max-w-[200px]">
                      {String(index + 1).padStart(2, '0')} · {photo.fileName}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleFeatured(photo.id)}
                        title={photo.featured ? 'Unfeature photo' : 'Mark as featured'}
                        className={`p-1.5 rounded cursor-pointer transition-colors ${
                          photo.featured
                            ? 'text-[#f6c96e]'
                            : 'text-[#8f89ab] hover:text-[#f4effa]'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${photo.featured ? 'fill-[#f6c96e]' : ''}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        title="Move up"
                        className="p-1.5 text-[#a6a2bc] hover:text-[#f4effa] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === photos.length - 1}
                        title="Move down"
                        className="p-1.5 text-[#a6a2bc] hover:text-[#f4effa] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          replaceTargetIdRef.current = photo.id;
                          replaceInputRef.current?.click();
                        }}
                        title="Replace image"
                        className="p-1.5 text-[#a6a2bc] hover:text-[#c2b0f6] cursor-pointer"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(photo.id)}
                        title="Delete photo"
                        className="p-1.5 text-[#a6a2bc] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={photo.caption}
                    onChange={(e) => updatePhoto(photo.id, { caption: e.target.value })}
                    placeholder="Write a sweet handwritten caption…"
                    className="w-full rounded bg-[#0a0e1f] border border-white/15 px-3 py-1.5 text-sm text-[#f4effa] placeholder:text-[#7e7899] focus:border-[#f6c96e] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[#b7b1ce]">
                    <label className="inline-flex items-center gap-1.5">
                      Date note
                      <input
                        type="text"
                        value={photo.dateNote ?? ''}
                        onChange={(e) => updatePhoto(photo.id, { dateNote: e.target.value })}
                        placeholder="optional"
                        className="w-24 rounded bg-[#0a0e1f] border border-white/15 px-2 py-1 text-[11px] text-[#f4effa] focus:border-[#f6c96e] focus:outline-none"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      Size
                      <select
                        value={photo.size}
                        onChange={(e) =>
                          updatePhoto(photo.id, {
                            size: e.target.value as GardenPhoto['size'],
                          })
                        }
                        className="rounded bg-[#0a0e1f] border border-white/15 px-2 py-1 text-[11px] text-[#f4effa]"
                      >
                        <option value="sm">Small</option>
                        <option value="md">Medium</option>
                        <option value="lg">Large</option>
                      </select>
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      Tilt {photo.tiltDeg.toFixed(0)}°
                      <input
                        type="range"
                        min={-8}
                        max={8}
                        step={0.5}
                        value={photo.tiltDeg}
                        onChange={(e) =>
                          updatePhoto(photo.id, { tiltDeg: Number(e.target.value) })
                        }
                        className="w-16 accent-[#f6c96e]"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Display location assignment checkboxes */}
              <div className="border-t border-white/8 pt-3">
                <p className="font-mono text-[10px] text-[#9c96b8] mb-2">
                  Show this photograph in:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_PLACEMENTS.map((pl) => {
                    const active = photo.placements.includes(pl);
                    return (
                      <button
                        key={pl}
                        type="button"
                        onClick={() => togglePlacement(photo.id, pl)}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#f6c96e]/20 text-[#f6c96e] border border-[#f6c96e]/50'
                            : 'bg-white/5 text-[#9c96b8] border border-white/10 hover:text-[#f4effa]'
                        }`}
                      >
                        {PLACEMENT_LABELS[pl]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
