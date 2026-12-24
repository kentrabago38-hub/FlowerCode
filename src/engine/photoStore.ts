import {
  DEFAULT_PHOTO_SETTINGS,
  GardenPhoto,
  PhotoDisplaySettings,
  PhotoPlacement,
} from '../types/photos';
import { BundledSongConfig, normalizeSongUrl } from './songStore';

/**
 * Client-side IndexedDB photo store + automatic image resizer/compressor.
 *
 * Stores owner-uploaded photographs persistently in the browser without any
 * backend server, login, or exposed API credentials. Includes Export / Import
 * JSON backup so photos can be moved between devices or saved alongside the
 * static deployment package.
 */

const DB_NAME = 'bouquet_garden_photos_v1';
const DB_VERSION = 1;
const PHOTO_STORE = 'photos';
const SETTINGS_KEY = 'bouquet_garden_photo_settings_v1';

const MAX_DIMENSION = 1100; // Crisp on Retina phones without bloating memory
const COMPRESS_QUALITY = 0.82;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        db.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open photo database'));
  });
}

export async function loadAllPhotos(): Promise<GardenPhoto[]> {
  try {
    const db = await openDb();
    return await new Promise<GardenPhoto[]>((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const store = tx.objectStore(PHOTO_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as GardenPhoto[]) ?? [];
        list.sort((a, b) => a.order - b.order);
        resolve(list);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load photos'));
    });
  } catch {
    return [];
  }
}

export async function saveAllPhotos(photos: GardenPhoto[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      const store = tx.objectStore(PHOTO_STORE);
      const clearReq = store.clear();
      clearReq.onsuccess = () => {
        for (const p of photos) {
          store.put(p);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save photos'));
    });
  } catch {
    // Graceful no-op in restricted webviews
  }
}

export function loadPhotoSettings(): PhotoDisplaySettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_PHOTO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PhotoDisplaySettings>;
    return {
      ...DEFAULT_PHOTO_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_PHOTO_SETTINGS;
  }
}

export function savePhotoSettings(settings: PhotoDisplaySettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage restriction
  }
}

export function isSupportedImageFile(file: File): boolean {
  if (ALLOWED_TYPES.has(file.type.toLowerCase())) return true;
  const ext = file.name.toLowerCase().split('.').pop();
  return ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp';
}

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  aspect: 'portrait' | 'landscape' | 'square';
}

/**
 * Automatically resizes and compresses JPG/JPEG/PNG/WebP uploads using Canvas
 * for fast loading on iOS Safari, Android Chrome, and Messenger/IG webviews.
 */
export function compressImageFile(file: File): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Unsupported image: ${file.name}`));
      img.onload = () => {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        const maxSide = Math.max(naturalW, naturalH);
        const scale = maxSide > MAX_DIMENSION ? MAX_DIMENSION / maxSide : 1;
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Prefer WebP when supported, fall back to JPEG cleanly
        let dataUrl = '';
        try {
          dataUrl = canvas.toDataURL('image/webp', COMPRESS_QUALITY);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', COMPRESS_QUALITY);
          }
        } catch {
          dataUrl = canvas.toDataURL('image/jpeg', COMPRESS_QUALITY);
        }

        const ratio = targetW / targetH;
        const aspect: 'portrait' | 'landscape' | 'square' =
          ratio > 1.12 ? 'landscape' : ratio < 0.88 ? 'portrait' : 'square';

        resolve({
          dataUrl,
          width: targetW,
          height: targetH,
          aspect,
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

const DEFAULT_TILTS = [-3.5, 2.8, -2.1, 3.4, -1.6, 2.2];

export function createGardenPhoto(
  compressed: CompressedImageResult,
  fileName: string,
  order: number,
  initialPlacements: PhotoPlacement[] = ['gallery', 'floating']
): GardenPhoto {
  const id = `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const tilt = DEFAULT_TILTS[order % DEFAULT_TILTS.length];
  return {
    id,
    dataUrl: compressed.dataUrl,
    fileName,
    caption: '',
    dateNote: '',
    aspect: compressed.aspect,
    width: compressed.width,
    height: compressed.height,
    order,
    featured: order === 0,
    placements: initialPlacements,
    size: 'md',
    tiltDeg: tilt,
  };
}

/**
 * Convenience helpers to select photos cleanly for each website placement.
 */
export function getPhotosForPlacement(
  photos: GardenPhoto[],
  placement: PhotoPlacement
): GardenPhoto[] {
  return photos
    .filter((p) => p.placements.includes(placement))
    .sort((a, b) => a.order - b.order);
}

export function getPrimaryPhotoForPlacement(
  photos: GardenPhoto[],
  placement: PhotoPlacement,
  fallbackFeatured = false
): GardenPhoto | null {
  const direct = getPhotosForPlacement(photos, placement);
  if (direct.length > 0) return direct[0];
  if (fallbackFeatured && photos.length > 0) {
    return photos.find((p) => p.featured) ?? photos[0];
  }
  return null;
}

export interface AlbumBackupPayload {
  version: 1;
  exportedAt: string;
  settings: PhotoDisplaySettings;
  photos: GardenPhoto[];
  customization?: Partial<import('../config/gardenConfig').GardenCustomization>;
  song?: BundledSongConfig;
}

function normalizePhotoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${cleanRel}`;
}

function normalizePhotoList(list: unknown[]): GardenPhoto[] {
  return list
    .filter((p): p is GardenPhoto => Boolean(p && typeof p === 'object' && typeof (p as GardenPhoto).id === 'string' && typeof (p as GardenPhoto).dataUrl === 'string'))
    .map((p, idx): GardenPhoto => ({
      ...p,
      dataUrl: normalizePhotoUrl(p.dataUrl),
      fileName: typeof p.fileName === 'string' ? p.fileName : `photo-${idx + 1}`,
      caption: typeof p.caption === 'string' ? p.caption : '',
      dateNote: typeof p.dateNote === 'string' ? p.dateNote : '',
      order: typeof p.order === 'number' ? p.order : idx,
      featured: Boolean(p.featured),
      placements: Array.isArray(p.placements) ? p.placements : (['gallery'] as PhotoPlacement[]),
      tiltDeg: typeof p.tiltDeg === 'number' ? p.tiltDeg : 0,
      size: p.size === 'sm' || p.size === 'lg' ? p.size : 'md',
      width: typeof p.width === 'number' && p.width > 0 ? p.width : 800,
      height: typeof p.height === 'number' && p.height > 0 ? p.height : 1000,
      aspect:
        p.aspect === 'portrait' || p.aspect === 'landscape' || p.aspect === 'square'
          ? p.aspect
          : 'portrait',
    }))
    .sort((a, b) => a.order - b.order);
}

/**
 * Loads the static album bundled with the Vercel deployment at
 * `public/photos/manifest.json` so every visitor on any phone sees your photos
 * and custom text immediately without a backend or database.
 */
export async function loadBundledAlbum(): Promise<AlbumBackupPayload | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const res = await fetch(`${normalizedBase}photos/manifest.json`, {
      cache: 'no-cache',
    });
    if (!res.ok) return null;
    const raw = await res.text();
    if (!raw.trim()) return null;
    return parseAlbumJson(raw);
  } catch {
    return null;
  }
}

export function exportAlbumJson(
  photos: GardenPhoto[],
  settings: PhotoDisplaySettings,
  customization?: Partial<import('../config/gardenConfig').GardenCustomization>,
  song?: BundledSongConfig | null
): string {
  const payload: AlbumBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    photos,
    ...(customization ? { customization } : {}),
    ...(song && song.url ? { song } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportVercelManifestJson(
  photos: GardenPhoto[],
  settings: PhotoDisplaySettings,
  customization: import('../config/gardenConfig').GardenCustomization,
  song?: BundledSongConfig | null
): string {
  return exportAlbumJson(photos, settings, customization, song);
}

function normalizeSongConfig(raw: unknown): BundledSongConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Partial<BundledSongConfig>;
  if (typeof candidate.url !== 'string' || !candidate.url.trim()) return undefined;
  const url = normalizeSongUrl(candidate.url);
  if (!url) return undefined;
  return {
    url,
    fileName:
      typeof candidate.fileName === 'string' && candidate.fileName.trim()
        ? candidate.fileName.trim()
        : 'favorite-song',
    ...(typeof candidate.publicFileName === 'string' && candidate.publicFileName.trim()
      ? { publicFileName: candidate.publicFileName.trim() }
      : {}),
  };
}

export function parseAlbumJson(raw: string): AlbumBackupPayload {
  const parsed = JSON.parse(raw) as Partial<AlbumBackupPayload>;
  if (!parsed || !Array.isArray(parsed.photos)) {
    throw new Error('Invalid album backup file.');
  }
  const song = normalizeSongConfig(parsed.song);
  return {
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    settings: {
      ...DEFAULT_PHOTO_SETTINGS,
      ...(parsed.settings ?? {}),
    },
    photos: normalizePhotoList(parsed.photos),
    ...(parsed.customization && typeof parsed.customization === 'object'
      ? { customization: parsed.customization }
      : {}),
    ...(song ? { song } : {}),
  };
}

