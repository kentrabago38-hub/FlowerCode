/**
 * Persistent client-side IndexedDB store for the owner's uploaded song file.
 *
 * Uses its own database (`bouquet_garden_song_v1`) so existing saved photos in
 * `bouquet_garden_photos_v1` are never disturbed. Also provides helpers for
 * safe `public/audio/` filenames and URL normalization on Vercel deploys.
 */

const DB_NAME = 'bouquet_garden_song_v1';
const DB_VERSION = 1;
const STORE_NAME = 'song';
const SONG_KEY = 'favorite_song';

export interface BundledSongConfig {
  /** Public path (e.g. "/audio/her-song.mp3") or HTTPS audio URL */
  url: string;
  /** Friendly display filename shown inside the player */
  fileName: string;
  /** Optional custom filename inside public/audio/ */
  publicFileName?: string;
}

export interface StoredLocalSong {
  fileName: string;
  publicFileName: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

export function toSafeAudioFileName(originalName: string): string {
  const parts = originalName.trim().split('.');
  const rawExt = parts.length > 1 ? parts.pop() ?? 'mp3' : 'mp3';
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
  const baseName = parts.join('.') || 'favorite-song';
  const slug = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'favorite-song'}.${ext}`;
}

export function normalizeSongUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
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

function openSongDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open song database'));
  });
}

export async function loadLocalSong(): Promise<StoredLocalSong | null> {
  try {
    const db = await openSongDb();
    return await new Promise<StoredLocalSong | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SONG_KEY);
      req.onsuccess = () => {
        const val = req.result as StoredLocalSong | undefined;
        resolve(val && val.blob ? val : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load local song'));
    });
  } catch {
    return null;
  }
}

export async function saveLocalSongFile(file: File): Promise<StoredLocalSong> {
  const entry: StoredLocalSong = {
    fileName: file.name,
    publicFileName: toSafeAudioFileName(file.name),
    mimeType: file.type || 'audio/mpeg',
    blob: file,
    updatedAt: Date.now(),
  };

  try {
    const db = await openSongDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry, SONG_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save song'));
    });
  } catch {
    // Still return the in-memory entry for immediate playback
  }

  return entry;
}

export async function clearLocalSong(): Promise<void> {
  try {
    const db = await openSongDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(SONG_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear song'));
    });
  } catch {
    // Graceful no-op
  }
}

export function isSupportedAudioFile(file: File): boolean {
  if (file.type.toLowerCase().startsWith('audio/')) return true;
  const ext = file.name.toLowerCase().split('.').pop();
  return ext === 'mp3' || ext === 'm4a' || ext === 'wav' || ext === 'ogg' || ext === 'aac' || ext === 'webm';
}
