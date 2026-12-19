import type { NextApiRequest, NextApiResponse } from 'next';

const JUDGE0_URL = 'https://ce.judge0.com/submissions';
const MAX_SOURCE_LENGTH = 50_000;
const MAX_STDIN_LENGTH = 10_000;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const REQUEST_TIMEOUT_MS = 30_000;
const rateLimitEntries = new Map<string, { count: number; resetAt: number }>();
const supportedLanguageIds = new Set([50, 54, 62, 71, 63, 60, 68]);

interface Judge0Result {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  status: { id: number; description: string };
  time: string | null;
  memory: number | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function decodeOutput(value: unknown): string | null {
  return typeof value === 'string' ? Buffer.from(value, 'base64').toString('utf8') : null;
}

function parseJudge0Result(value: unknown): Judge0Result {
  if (!isRecord(value) || !isRecord(value.status) ||
      typeof value.status.id !== 'number' || typeof value.status.description !== 'string') {
    throw new Error('Judge0 returned an invalid execution result.');
  }

  return {
    stdout: decodeOutput(value.stdout),
    stderr: decodeOutput(value.stderr),
    compile_output: decodeOutput(value.compile_output),
    message: decodeOutput(value.message),
    status: { id: value.status.id, description: value.status.description },
    time: typeof value.time === 'string' ? value.time : null,
    memory: typeof value.memory === 'number' ? value.memory : null,
  };
}

function clientAddress(req: NextApiRequest): string {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();

  const forwardedFor = req.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }

  return req.socket.remoteAddress ?? 'unknown';
}

function isRateLimited(address: string, now: number): boolean {
  const current = rateLimitEntries.get(address);
  if (!current || now >= current.resetAt) {
    if (rateLimitEntries.size >= 5_000) {
      for (const [key, entry] of rateLimitEntries) {
        if (now >= entry.resetAt) rateLimitEntries.delete(key);
      }
      if (rateLimitEntries.size >= 5_000) return true;
    }

    rateLimitEntries.set(address, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }

  if (current.count >= RATE_LIMIT) return true;
  current.count += 1;
  return false;
}

async function readJudge0Response(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`Judge0 request failed with status ${response.status}.`);
  }
  return response.json();
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '64kb',
    },
  },
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const now = Date.now();
  const address = clientAddress(req);
  if (isRateLimited(address, now)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'Too many execution requests. Please try again in a minute.' });
  }

  const { source_code, language_id, stdin } = req.body ?? {};
  if (typeof source_code !== 'string' || source_code.length > MAX_SOURCE_LENGTH) {
    return res.status(typeof source_code === 'string' ? 413 : 400).json({
      error: `source_code must be a string no longer than ${MAX_SOURCE_LENGTH} characters.`,
    });
  }
  if (!Number.isInteger(language_id) || !supportedLanguageIds.has(language_id)) {
    return res.status(400).json({ error: 'language_id is not supported.' });
  }
  if (stdin !== undefined && typeof stdin !== 'string') {
    return res.status(400).json({ error: 'stdin must be a string.' });
  }
  if (typeof stdin === 'string' && stdin.length > MAX_STDIN_LENGTH) {
    return res.status(413).json({ error: `stdin must be no longer than ${MAX_STDIN_LENGTH} characters.` });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const submissionResponse = await fetch(
      `${JUDGE0_URL}?base64_encoded=true&wait=true`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_code: Buffer.from(source_code, 'utf8').toString('base64'),
          language_id,
          stdin: Buffer.from(stdin ?? '', 'utf8').toString('base64'),
        }),
        signal: controller.signal,
      },
    );
    const submission: unknown = await readJudge0Response(submissionResponse);
    if (!isRecord(submission)) throw new Error('Judge0 returned an invalid submission.');

    let result = parseJudge0Result(submission);
    const token = submission.token;
    const pollingDeadline = Date.now() + 25_000;

    while (result.status.id < 3 && typeof token === 'string' && Date.now() < pollingDeadline) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const pollResponse = await fetch(
        `${JUDGE0_URL}/${encodeURIComponent(token)}?base64_encoded=true`,
        { signal: controller.signal },
      );
      const pollResult: unknown = await readJudge0Response(pollResponse);
      result = parseJudge0Result(pollResult);
    }

    if (result.status.id < 3) {
      return res.status(504).json({ error: 'Execution did not finish before the time limit. Please try again.' });
    }

    return res.status(200).json(result);
  } catch (error) {
    if (controller.signal.aborted) {
      return res.status(504).json({ error: 'The execution service timed out. Please try again.' });
    }
    console.error('Judge0 execution request failed:', error);
    return res.status(502).json({ error: 'The execution service is temporarily unavailable.' });
  } finally {
    clearTimeout(timeout);
  }
}
