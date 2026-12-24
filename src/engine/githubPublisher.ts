import { GardenCustomization } from '../config/gardenConfig';
import { GardenPhoto, PhotoDisplaySettings } from '../types/photos';
import { exportVercelManifestJson } from './photoStore';
import { BundledSongConfig, StoredLocalSong } from './songStore';

export interface PublishStatus {
  configured: boolean;
  repo?: string;
  branch?: string;
}

export interface PublishResult {
  updatedPhotos: GardenPhoto[];
  savedSongConfig: BundledSongConfig | null;
  songSkippedReason?: string;
  uploadedPhotoCount: number;
}

const MAX_UPLOAD_BYTES = 3_500_000;

function toSafePhotoFileName(photo: GardenPhoto): string {
  const mimeMatch = photo.dataUrl.match(/^data:image\/(webp|jpeg|jpg|png);base64,/i);
  const rawExt = (mimeMatch?.[1] ?? 'webp').toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const slug = photo.id
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'memory-photo'}.${ext}`;
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read audio file.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(stripDataUrlPrefix(result));
    };
    reader.readAsDataURL(blob);
  });
}

async function postPublish<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function checkPublishStatus(): Promise<PublishStatus> {
  try {
    const res = await fetch('/api/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status' }),
    });
    if (!res.ok) return { configured: false };
    const data = (await res.json()) as PublishStatus;
    return {
      configured: Boolean(data.configured),
      repo: data.repo,
      branch: data.branch,
    };
  } catch {
    return { configured: false };
  }
}

/**
 * Commits new photos individually, uploads the song when <= 3.5 MB, and finally
 * commits a compact `public/photos/manifest.json` so Vercel auto-redeploys.
 */
export async function publishGardenToGitHub(params: {
  password: string;
  photos: GardenPhoto[];
  settings: PhotoDisplaySettings;
  customization: GardenCustomization;
  localSong: StoredLocalSong | null;
  bundledSong: BundledSongConfig | null;
  onProgress?: (label: string) => void;
}): Promise<PublishResult> {
  const { password, photos, settings, customization, localSong, bundledSong, onProgress } = params;

  const updatedPhotos: GardenPhoto[] = [];
  let uploadedPhotoCount = 0;

  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    if (photo.dataUrl.startsWith('data:image/')) {
      const safeName = toSafePhotoFileName(photo);
      onProgress?.(`Saving photo ${i + 1} of ${photos.length} to GitHub…`);
      const res = await postPublish<{ publicUrl: string }>({
        action: 'uploadPhoto',
        password,
        fileName: safeName,
        contentBase64: stripDataUrlPrefix(photo.dataUrl),
      });
      uploadedPhotoCount += 1;
      updatedPhotos.push({ ...photo, dataUrl: res.publicUrl });
    } else {
      updatedPhotos.push(photo);
    }
  }

  let savedSongConfig: BundledSongConfig | null = bundledSong;
  let songSkippedReason: string | undefined;

  if (localSong) {
    const targetConfig: BundledSongConfig = {
      url: `/audio/${localSong.publicFileName}`,
      fileName: localSong.fileName,
      publicFileName: localSong.publicFileName,
    };

    if (localSong.blob.size <= MAX_UPLOAD_BYTES) {
      onProgress?.('Saving her favorite song to GitHub…');
      const contentBase64 = await blobToBase64(localSong.blob);
      await postPublish<{ publicUrl: string }>({
        action: 'uploadSong',
        password,
        fileName: localSong.publicFileName,
        contentBase64,
      });
      savedSongConfig = targetConfig;
    } else {
      savedSongConfig = targetConfig;
      songSkippedReason = `Song saved link to /audio/${localSong.publicFileName}, but the file is over 3.5 MB — upload it directly to public/audio/ in GitHub once.`;
    }
  }

  onProgress?.('Updating manifest.json to trigger Vercel deploy…');
  const manifestJson = exportVercelManifestJson(
    updatedPhotos,
    settings,
    customization,
    savedSongConfig
  );

  await postPublish({
    action: 'publishManifest',
    password,
    manifestJson,
  });

  return {
    updatedPhotos,
    savedSongConfig,
    songSkippedReason,
    uploadedPhotoCount,
  };
}
