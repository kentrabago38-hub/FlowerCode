import crypto from 'node:crypto';

/**
 * Vercel Serverless Function: POST /api/publish
 *
 * Securely commits photos (`public/photos/<file>`), her song (`public/audio/<file>`),
 * and `public/photos/manifest.json` directly into your connected GitHub repository
 * so Vercel automatically rebuilds and updates the live link for her.
 *
 * Required server-side environment variables (set in Vercel Project Settings):
 * - GITHUB_TOKEN           Fine-grained GitHub token with Contents: Read & write on this repo
 * - GITHUB_REPO            Target repository in "owner/repo" format
 * - GITHUB_BRANCH          Branch to commit to (defaults to "main")
 * - OWNER_PUBLISH_PASSWORD Private password required before any write to GitHub
 */

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: Record<string, unknown>) => void;
  setHeader: (name: string, value: string) => void;
}

const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const BRANCH_PATTERN = /^[A-Za-z0-9._/-]{1,80}$/;
const PHOTO_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,60}\.(webp|jpg|jpeg|png)$/;
const AUDIO_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,60}\.(mp3|m4a|wav|ogg|aac|webm)$/;
const MAX_MEDIA_BYTES = 3_500_000; // Stays safely under Vercel's 4.5 MB serverless limit
const MAX_MANIFEST_BYTES = 450_000;

function safeEqualSecret(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

function getHeader(req: ApiRequest, name: string): string {
  const raw = req.headers?.[name] ?? req.headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return typeof raw === 'string' ? raw : '';
}

function isSameOrigin(req: ApiRequest): boolean {
  const origin = getHeader(req, 'origin');
  if (!origin) return true; // Non-browser or same-origin callers omitting Origin
  const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function readConfig() {
  const token = (process.env.GITHUB_TOKEN ?? '').trim();
  const repo = (process.env.GITHUB_REPO ?? '').trim();
  const branch = (process.env.GITHUB_BRANCH ?? 'main').trim() || 'main';
  const ownerPassword = process.env.OWNER_PUBLISH_PASSWORD ?? '';

  const validRepo = REPO_PATTERN.test(repo);
  const validBranch = BRANCH_PATTERN.test(branch) && !branch.includes('..');
  const configured = Boolean(token && validRepo && validBranch && ownerPassword);

  return { token, repo, branch, ownerPassword, configured, validRepo };
}

function parseJsonBody(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return null;
}

function isValidBase64(input: string): boolean {
  const clean = input.replace(/\s+/g, '');
  return clean.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(clean);
}

async function getExistingFileSha(
  repo: string,
  branch: string,
  filePath: string,
  token: string
): Promise<string | undefined> {
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'bouquet-made-of-code-publisher',
    },
  });
  if (res.status === 404) return undefined;
  if (!res.ok) {
    throw new Error(`Could not inspect repository path (${res.status}).`);
  }
  const data = (await res.json()) as { sha?: string };
  return typeof data.sha === 'string' ? data.sha : undefined;
}

async function commitGitHubFile(params: {
  repo: string;
  branch: string;
  token: string;
  path: string;
  contentBase64: string;
  message: string;
}): Promise<void> {
  const sha = await getExistingFileSha(params.repo, params.branch, params.path, params.token);
  const url = `https://api.github.com/repos/${params.repo}/contents/${params.path}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${params.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'bouquet-made-of-code-publisher',
    },
    body: JSON.stringify({
      message: params.message,
      content: params.contentBase64,
      branch: params.branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!res.ok) {
    const hint = res.status === 401 || res.status === 403
      ? 'Check that GITHUB_TOKEN has Contents Read & write access to this repo.'
      : `GitHub API returned ${res.status}.`;
    throw new Error(hint);
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
    return;
  }

  const body = parseJsonBody(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  const action = typeof body.action === 'string' ? body.action : '';
  const cfg = readConfig();

  if (action === 'status') {
    res.status(200).json({
      configured: cfg.configured,
      repo: cfg.validRepo ? cfg.repo : undefined,
      branch: cfg.configured ? cfg.branch : undefined,
    });
    return;
  }

  if (!cfg.configured) {
    res.status(503).json({
      error:
        'GitHub auto-save is not configured yet. Add GITHUB_TOKEN, GITHUB_REPO, and OWNER_PUBLISH_PASSWORD in Vercel Environment Variables.',
    });
    return;
  }

  const providedPassword = typeof body.password === 'string' ? body.password : '';
  if (!providedPassword || !safeEqualSecret(providedPassword, cfg.ownerPassword)) {
    res.status(401).json({ error: 'Incorrect owner password.' });
    return;
  }

  try {
    if (action === 'uploadPhoto') {
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim().toLowerCase() : '';
      const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64.replace(/\s+/g, '') : '';

      if (!PHOTO_NAME_PATTERN.test(fileName)) {
        res.status(400).json({ error: 'Invalid photo filename.' });
        return;
      }
      if (!isValidBase64(contentBase64)) {
        res.status(400).json({ error: 'Invalid photo data.' });
        return;
      }
      const byteLength = Buffer.byteLength(contentBase64, 'base64');
      if (byteLength > MAX_MEDIA_BYTES) {
        res.status(413).json({ error: 'Photo exceeds the 3.5 MB upload limit.' });
        return;
      }

      const targetPath = `public/photos/${fileName}`;
      await commitGitHubFile({
        repo: cfg.repo,
        branch: cfg.branch,
        token: cfg.token,
        path: targetPath,
        contentBase64,
        message: `Update memory photo: ${fileName}`,
      });

      res.status(200).json({ ok: true, publicUrl: `/photos/${fileName}` });
      return;
    }

    if (action === 'uploadSong') {
      const fileName = typeof body.fileName === 'string' ? body.fileName.trim().toLowerCase() : '';
      const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64.replace(/\s+/g, '') : '';

      if (!AUDIO_NAME_PATTERN.test(fileName)) {
        res.status(400).json({ error: 'Invalid audio filename.' });
        return;
      }
      if (!isValidBase64(contentBase64)) {
        res.status(400).json({ error: 'Invalid audio data.' });
        return;
      }
      const byteLength = Buffer.byteLength(contentBase64, 'base64');
      if (byteLength > MAX_MEDIA_BYTES) {
        res.status(413).json({
          error:
            'This song file is larger than Vercel’s 3.5 MB direct upload limit. Upload it directly into public/audio/ in GitHub once, and Save to GitHub will keep linking to it.',
        });
        return;
      }

      const targetPath = `public/audio/${fileName}`;
      await commitGitHubFile({
        repo: cfg.repo,
        branch: cfg.branch,
        token: cfg.token,
        path: targetPath,
        contentBase64,
        message: `Update favorite song: ${fileName}`,
      });

      res.status(200).json({ ok: true, publicUrl: `/audio/${fileName}` });
      return;
    }

    if (action === 'publishManifest') {
      const manifestRaw = typeof body.manifestJson === 'string' ? body.manifestJson : '';
      if (!manifestRaw || manifestRaw.length > MAX_MANIFEST_BYTES) {
        res.status(400).json({ error: 'Invalid or oversized manifest payload.' });
        return;
      }

      const parsed = JSON.parse(manifestRaw) as {
        photos?: unknown;
        song?: { url?: unknown };
      };
      if (!parsed || !Array.isArray(parsed.photos)) {
        res.status(400).json({ error: 'Manifest must include a photos array.' });
        return;
      }

      const safeMediaUrl = (val: unknown) => {
        if (typeof val !== 'string') return false;
        const t = val.trim().toLowerCase();
        return (
          t.startsWith('/photos/') ||
          t.startsWith('/audio/') ||
          t.startsWith('https://') ||
          t.startsWith('http://') ||
          t.startsWith('data:image/') ||
          t.startsWith('data:audio/')
        );
      };

      for (const p of parsed.photos) {
        if (!p || typeof p !== 'object' || !safeMediaUrl((p as { dataUrl?: unknown }).dataUrl)) {
          res.status(400).json({ error: 'Manifest contains an invalid photo URL.' });
          return;
        }
      }
      if (parsed.song?.url !== undefined && !safeMediaUrl(parsed.song.url)) {
        res.status(400).json({ error: 'Manifest contains an invalid song URL.' });
        return;
      }

      const cleanJson = JSON.stringify(parsed, null, 2);
      const contentBase64 = Buffer.from(cleanJson, 'utf8').toString('base64');

      await commitGitHubFile({
        repo: cfg.repo,
        branch: cfg.branch,
        token: cfg.token,
        path: 'public/photos/manifest.json',
        contentBase64,
        message: 'Update garden memories, song, and messages',
      });

      res.status(200).json({ ok: true });
      return;
    }

    res.status(400).json({ error: 'Unknown publish action.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save to GitHub.';
    res.status(502).json({ error: message });
  }
}
