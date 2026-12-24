export type SceneMode =
  | 'garden'
  | 'song'
  | 'mainCharacter'
  | 'sky'
  | 'letter'
  | 'finale';

export interface LyricCue {
  id: string;
  /** Time offset in seconds from the start of the song or visual progression */
  time: number;
  /** Line displayed progressively */
  text: string;
  /** Optional phrase inside the line to softly highlight in gold/rose */
  highlight?: string;
  /** Visual mood triggered when this cue becomes active */
  mood: 'bloom' | 'shimmer' | 'mainCharacter' | 'sky' | 'warmth';
}

export interface GardenCustomization {
  recipientName: string;
  senderName: string;
  subtitleQuote: string;
  romanticHeadline: string;
  romanticBody: string;
  mainCharacterLine: string;
  mainCharacterSubline: string;
  skyLyricQuote: string;
  skyLyricNote: string;
  letterGreeting: string;
  letterBody: string;
  letterClosing: string;
  finalMessage: string;
  finalSignature: string;
  songTitleLabel: string;
  lyrics: LyricCue[];
}

export const OPENING_LINES: string[] = [
  'Initializing something special...',
  'Searching for the wildflowers...',
  'Gathering colorful characters...',
  'Handcrafting every petal...',
  'Growing something just for you...',
  'Your bouquet is ready.',
];

/**
 * Default non-copyrighted poetic cues inspired by the flower, worth, sky,
 * and main-character themes. Replace these with your own supplied lyrics
 * in the Customize drawer or directly here before deploying.
 */
export const DEFAULT_LYRIC_CUES: LyricCue[] = [
  {
    id: 'cue-1',
    time: 0,
    text: 'Even among a thousand passing seasons, a quiet wildflower carries its own light.',
    highlight: 'quiet wildflower',
    mood: 'bloom',
  },
  {
    id: 'cue-2',
    time: 6.5,
    text: 'Every petal tells a story of patience, color, and everything that makes you rare.',
    highlight: 'makes you rare',
    mood: 'shimmer',
  },
  {
    id: 'cue-3',
    time: 13,
    text: 'You never have to shrink yourself to fit into a world that forgets how bright you are.',
    highlight: 'how bright you are',
    mood: 'warmth',
  },
  {
    id: 'cue-4',
    time: 19.5,
    text: 'In this little universe, you are the main character.',
    highlight: 'the main character',
    mood: 'mainCharacter',
  },
  {
    id: 'cue-5',
    time: 26.5,
    text: 'So lift your head toward the open sky, where every quiet star is learning how to shine.',
    highlight: 'lift your head toward the open sky',
    mood: 'sky',
  },
  {
    id: 'cue-6',
    time: 33.5,
    text: 'Keep blooming in your own time. This little garden will always wait for you.',
    highlight: 'Keep blooming',
    mood: 'bloom',
  },
];

export const DEFAULT_CUSTOMIZATION: GardenCustomization = {
  recipientName: 'My Favorite Flower',
  senderName: 'Someone who adores you',
  subtitleQuote: "She wanted wildflowers, but they're out of season, so I made them by hand.",
  romanticHeadline: 'She wanted wildflowers.\nThey’re out of season, so I made them by hand.',
  romanticBody:
    "I may not be able to give you an endless field of flowers, but I can create a little universe where they will never fade.\n\nEvery petal was made with care, every color chosen with love, and every little detail exists just to remind you how special you are to me.\n\nThese flowers may be made of code, but the thought behind every single one is real.",
  mainCharacterLine: "In this little universe, you're the main character.",
  mainCharacterSubline:
    'And if the world ever makes you forget how special you are, I hope these little flowers remind you.',
  skyLyricQuote: 'Lift your head to the sky',
  skyLyricNote:
    'Every stem reaches a little higher when it remembers there is a whole sky waiting to hold its light.',
  letterGreeting: 'Dear You,',
  letterBody:
    "These flowers may be made of code, but the love behind them is real.\n\nAnd unlike real flowers, these will never wither away.\n\nWhenever you miss having flowers, remember that somewhere in this little digital garden, there's a bouquet that will always bloom for you.",
  letterClosing: 'Made with love, just for you.',
  finalMessage:
    "You're just like a flower, but there's something about you that makes even the most beautiful garden feel incomplete without you.\n\nYou don't have to be perfect to be extraordinary. You don't have to prove anything to anyone to deserve all the beautiful things this world has to offer.\n\nSo, lift your head, keep blooming, and never forget that you are special.\n\nAnd in this little garden, you will always have flowers waiting for you.",
  finalSignature: 'To my favorite flower, in a garden full of stars.',
  songTitleLabel: 'Her Favorite Song',
  lyrics: DEFAULT_LYRIC_CUES,
};

const STORAGE_KEY = 'bouquet_of_code_custom_v1';

/**
 * Loads customizations from URL hash (for shareable links) or localStorage,
 * falling back cleanly to DEFAULT_CUSTOMIZATION.
 */
function decodeGiftHash(): Partial<GardenCustomization> | null {
  try {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#gift=')) return null;
    const base64 = decodeURIComponent(hash.slice(6));
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as Partial<GardenCustomization>;
  } catch {
    return null;
  }
}

export function hasGiftHash(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.location.hash && window.location.hash.startsWith('#gift='));
}

export function hasStoredCustomization(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadCustomization(): GardenCustomization {
  const fromHash = decodeGiftHash();
  if (fromHash) {
    return mergeCustomization(fromHash);
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<GardenCustomization>;
      return mergeCustomization(parsed);
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }

  return DEFAULT_CUSTOMIZATION;
}

export function saveCustomization(config: GardenCustomization): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Storage unavailable in private in-app browser
  }
}

export function resetCustomization(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  if (window.location.hash.startsWith('#gift=')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

export function buildShareableUrl(config: GardenCustomization): string {
  const payload = JSON.stringify({
    recipientName: config.recipientName,
    senderName: config.senderName,
    romanticHeadline: config.romanticHeadline,
    romanticBody: config.romanticBody,
    skyLyricQuote: config.skyLyricQuote,
    skyLyricNote: config.skyLyricNote,
    letterGreeting: config.letterGreeting,
    letterBody: config.letterBody,
    letterClosing: config.letterClosing,
    finalMessage: config.finalMessage,
    finalSignature: config.finalSignature,
    songTitleLabel: config.songTitleLabel,
    lyrics: config.lyrics,
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return `${window.location.origin}${window.location.pathname}#gift=${encodeURIComponent(base64)}`;
}

export function mergeCustomization(parsed: Partial<GardenCustomization>): GardenCustomization {
  return {
    ...DEFAULT_CUSTOMIZATION,
    ...parsed,
    lyrics:
      Array.isArray(parsed.lyrics) && parsed.lyrics.length > 0
        ? parsed.lyrics
        : DEFAULT_LYRIC_CUES,
  };
}

export function loadCustomizationUtf8(): GardenCustomization {
  return loadCustomization();
}
