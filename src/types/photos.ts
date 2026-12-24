export type PhotoPlacement =
  | 'gallery'
  | 'floating'
  | 'bouquet'
  | 'firstMemory'
  | 'romantic'
  | 'song'
  | 'keepForever'
  | 'letterTop'
  | 'letterBottom'
  | 'finalMemory';

export interface GardenPhoto {
  id: string;
  /** Optimized compressed data URL (resized for smooth iOS/Android loading) */
  dataUrl: string;
  /** Optional original filename for owner reference inside the studio */
  fileName: string;
  /** Handwritten caption displayed beneath the Polaroid */
  caption: string;
  /** Optional short date or memory whisper */
  dateNote?: string;
  /** Detected aspect category to prevent layout shifts */
  aspect: 'portrait' | 'landscape' | 'square';
  width: number;
  height: number;
  order: number;
  featured: boolean;
  placements: PhotoPlacement[];
  size: 'sm' | 'md' | 'lg';
  tiltDeg: number;
}

export interface PhotoDisplaySettings {
  decorationsEnabled: boolean;
  backgroundAccentsEnabled: boolean;
  finalCaption: string;
}

export const PLACEMENT_LABELS: Record<PhotoPlacement, string> = {
  gallery: 'Main gallery',
  floating: 'Floating Polaroids',
  bouquet: 'Beside bouquet',
  firstMemory: 'One of My Favorite Views',
  romantic: 'Romantic message',
  song: 'Song section',
  keepForever: 'Keep One Moment Forever',
  letterTop: 'Love letter (top)',
  letterBottom: 'Love letter (bottom)',
  finalMemory: 'One Last Little Memory',
};

export const ALL_PLACEMENTS: PhotoPlacement[] = [
  'gallery',
  'floating',
  'bouquet',
  'firstMemory',
  'romantic',
  'song',
  'keepForever',
  'letterTop',
  'letterBottom',
  'finalMemory',
];

export const DEFAULT_PHOTO_SETTINGS: PhotoDisplaySettings = {
  decorationsEnabled: true,
  backgroundAccentsEnabled: true,
  finalCaption: "Here's to more memories, more laughter, and more beautiful moments together.",
};
