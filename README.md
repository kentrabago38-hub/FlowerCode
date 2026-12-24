# A Bouquet Made of Code

> *"She wanted wildflowers, but they're out of season, so I made them by hand."*

An interactive, mobile-responsive digital wildflower bouquet constructed entirely out of individually positioned, colorful ASCII and programming characters—designed as a personal romantic gift that can be shared as a public link on Messenger, Instagram, iOS, and Android.

## What Makes It Special

- **100% Character-Generated Wildflower Bouquet** (`src/engine/bouquetGenerator.ts` + `src/components/BouquetCanvas.tsx`):
  Every petal, stem, leaf, seed spiral, floret, and ribbon bow is mathematically positioned and shaded using monospace characters (`*`, `=`, `+`, `~`, `(`, `)`, `{`, `}`, `@`, `#`, `:`, `;`, `/`, `\`, `|`, `o`, `O`, `.`, etc.) on a high-DPI HTML5 `<canvas>`—never stock photos, emojis, or SVG flower illustrations.
  - **Sunflowers** using a Fibonacci golden-angle spiral seed disc and dual-layer tapered ray petals.
  - **Daisies** with stippled golden centers and crisp white/periwinkle petals.
  - **Tulips** in rose, soft violet, and coral using curved vertical-contour cup petals.
  - **Lavender spikes** arching gracefully with clustered floret characters.
  - **Poppies** with ruffled concentric crimson-coral paper petals and dark plum cores.
  - **Baby's Breath** sprays and small accent **wildflowers** woven throughout.
  - **Eucalyptus & collar leaves** tied together by a woven dusty-rose & gold **ribbon bow**.
- **Opening Terminal Sequence**: Types out the six introductory lines with a **Skip animation** option, then animates stems → leaves → petals blooming outward.
- **Interactive Garden**: Tap or click individual flowers to make them bloom with brighter light, particles, a soft chime, and a personal flower meaning; use **Touch to make them bloom** for a full-bouquet wave; or **Replay the magic** anytime.
- **Song-Inspired Moments**: Attach your own local authorized audio file (or use the gentle built-in ambient chord pad), adjust volume, and watch progressive lyric cues shift the bouquet's lighting and mood.
- **Main Character Moment & Sky Transition**: Scroll through dedicated chapters with dimmed surround illumination, golden center-outward glow, rising fireflies, and brightening starlight.
- **Your Cute Pictures, Personally Chosen** (`src/components/PhotoGallery.tsx`, `src/components/PolaroidFrame.tsx`, `src/components/PhotoLightbox.tsx`):
  Upload your own photographs (JPG, JPEG, PNG, or WebP) with automatic resizing and compression—no stock photos, AI substitutes, or placeholder internet URLs are ever inserted. Display them as Polaroids and rounded memory frames across four dedicated sections (**One of My Favorite Views**, **Every Little Moment With You**, **If I Could Keep One Moment Forever**, and **One Last Little Memory**), as floating accents around the bouquet and chapters, as a soft song backdrop, and tucked inside the unfolded digital love letter. Includes a full-screen lightbox viewer with keyboard and button navigation.
- **Digital Love Letter**: Sealed 3D animated envelope that flips open to unfold a handwritten letter with floating glowing particles, a beating heart, and optional top/bottom embedded Polaroids.
- **Private Owner Studio & Hidden-by-Default Recipient View** (`src/components/CustomizeModal.tsx`, `src/components/PhotoManagerPanel.tsx`): **Customize**, upload prompts, and share-link buttons are **completely hidden by default** on every normal Vercel link. Open the Studio privately whenever you want with `?edit=1`, `#studio`, `Ctrl/Cmd + Shift + E`, or **5 quick taps** on the `Wildflowers in Code` title in the header.

## Customizing Defaults Directly in Code

Edit `src/config/gardenConfig.ts`:
- `DEFAULT_CUSTOMIZATION.recipientName` — her name
- `DEFAULT_CUSTOMIZATION.senderName` — your signature
- `DEFAULT_CUSTOMIZATION.romanticHeadline` / `romanticBody` — message below the bouquet
- `DEFAULT_CUSTOMIZATION.skyLyricQuote` / `skyLyricNote` — Chapter 03 animated sky lyric and whisper note
- `DEFAULT_CUSTOMIZATION.letterGreeting` / `letterBody` / `letterClosing` — inside the sealed envelope
- `DEFAULT_CUSTOMIZATION.finalMessage` / `finalSignature` — closing chapter
- `DEFAULT_LYRIC_CUES` — replace with your own supplied lyrics and timestamps (in seconds)

To update the social preview card shown on Messenger/Instagram/X, update the `<meta property="og:*">` tags in `index.html` and replace the preview image URL with your absolute public HTTPS URL after deploying (e.g., `https://your-garden.vercel.app/preview.jpg`).

## Automatic Save to GitHub (One-Click from the Studio)

This project includes a secure Vercel serverless endpoint (`api/publish.ts`) so edits you make in the **Private Owner Studio** can commit directly to your GitHub repo and trigger an automatic Vercel rebuild—without ever putting a GitHub token in browser code or asking for tokens in the UI.

In **Vercel → Project Settings → Environment Variables**, add these 4 variables once, then redeploy:

| Variable | Value |
| --- | --- |
| `GITHUB_TOKEN` | A fine-grained GitHub Personal Access Token with **Contents: Read and write** on this repository only |
| `GITHUB_REPO` | Your repo in `owner/repo` format (for example, `yourname/bouquet-of-code`) |
| `GITHUB_BRANCH` | Usually `main` |
| `OWNER_PUBLISH_PASSWORD` | A private password only you know (asked before saving to GitHub) |

After that, open your live Vercel site with `?edit=1` (or press `Ctrl/Cmd + Shift + E` / 5 quick taps on `Wildflowers in Code`), edit your photos, song, and messages, type your owner password, and click **Save to GitHub**:
- Photos upload individually to `public/photos/` and keep `manifest.json` tiny and fast.
- Song files up to **3.5 MB** upload directly to `public/audio/`. (For larger MP3s, upload the file once into `public/audio/` on GitHub and click **Save to GitHub** to link it.)
- Vercel automatically rebuilds her live link in ~20 seconds with **Customize** hidden.

### Manual Fallback (Without Setting Env Vars)

You can also click **Export for Vercel** in the **Photos** tab to download `manifest.json`, replace `public/photos/manifest.json` (and put your song file in `public/audio/` via **Download file** in the **Favorite song** tab), and push to GitHub manually.

## Deploying to Vercel (Step-by-Step)

1. Push this project to a GitHub repository.
2. Sign in at [vercel.com](https://vercel.com) and click **Add New → Project**.
3. Import your GitHub repository.
4. Vercel automatically detects Vite:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Click **Deploy**.
6. Send her the clean Vercel HTTPS URL—no `?view=recipient` parameter or `#gift=` hash is required to hide editing controls.

No login, database, environment variables, or backend server are required.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Acceptance Testing Checklist

- **Visual Quality**
  - [x] Every flower is constructed procedurally from ASCII and programming characters (sunflowers, daisies, tulips, poppies, lavender, baby's breath, wildflowers, eucalyptus leaves, woven ribbon bow).
  - [x] No flower stock photos, emojis, or SVG illustrations used in the bouquet.
  - [x] Crisp luminous shading against midnight blue sky with feather-edged scrims behind spotlight & sky chapters.
  - [x] Refined Polaroid placeholders shown until personal photographs are uploaded (zero stock or AI substitute photos).
- **Functionality**
  - [x] Terminal typing opening sequence with **Skip animation** button and hairline progress bar.
  - [x] Stems grow bottom-up, foliage unfurls, and flowers bloom with trailing sparks.
  - [x] Individual flower tap interactions, **Touch to make them bloom**, and **Replay the magic** work on mouse and touch.
  - [x] Animated Chapter 03 favorite sky lyric with word-by-word rise, aurora glow, and **Feel this moment again** replay.
  - [x] Optional local audio upload, ambient Web Audio pad fallback, volume control, and synchronized lyric cues.
  - [x] 3D sealed envelope unfolds into a handwritten letter with staggered paragraphs, beating heart, floating particles, and embedded Polaroids.
  - [x] **Your Cute Pictures, Personally Chosen** gallery, 4 dedicated memory sections, decorative floating Polaroids, song backdrop accent, and keyboard-navigable lightbox.
  - [x] **Private Owner Studio** with multi-upload, drag-and-drop, replace/delete/reorder, featured star, captions, sizes, tilt, placement toggles, JSON Export/Import backup, **Preview as her**, and UTF-8 safe shareable URL links that hide editing tools (`#gift=...` / `?view=recipient`).
- **Mobile & iOS Performance**
  - [x] GPU-cached offscreen character sprites (smooth 60 FPS on iOS Safari / WebKit with zero heavy `backdrop-blur` layers over the canvas).
  - [x] Smooth vertical touch scrolling (`touch-action: pan-y`) with no dual-container scroll trap.
  - [x] Responsive scaling across portrait/landscape phones and desktops, DPR capping, `prefers-reduced-motion` support, and Chrome/Safari fallback note.
- **Sharing & Build**
  - [x] Open Graph / Twitter metadata configured (`A Little Garden Made Just for You`).
  - [x] Zero TypeScript errors (`tsc --noEmit`) and clean production Vite bundle (`npm run build`).

## Notes on Audio & Compatibility

- No copyrighted audio or lyrics are bundled. Attach your own authorized audio file in the **Soundtrack** section, or enjoy the gentle browser-synthesized Web Audio chime and ambient pad.
- Works on Chrome, Safari, Android, iPhone, Messenger, and Instagram in-app browsers with `prefers-reduced-motion` support and DPR capping for smooth battery-friendly performance.
