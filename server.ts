import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const ALLOWED_PDF_TYPES = new Set(['application/pdf']);
const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/3gpp',
  'video/x-matroska',
]);

const MAX_DECODED_BYTES = 26 * 1024 * 1024; // ~26 MB

function getMimeCategory(rawMime: string): { mime: string; type: 'image' | 'document' | 'video' } | null {
  const mime = rawMime.trim().toLowerCase();
  if (ALLOWED_IMAGE_TYPES.has(mime)) {
    return { mime: mime === 'image/jpg' ? 'image/jpeg' : mime, type: 'image' };
  }
  if (ALLOWED_PDF_TYPES.has(mime)) {
    return { mime: 'application/pdf', type: 'document' };
  }
  if (ALLOWED_VIDEO_TYPES.has(mime)) {
    return { mime, type: 'video' };
  }
  return null;
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidISODate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(String(val ?? '').trim());
  return Number.isFinite(n) ? n : fallback;
}

function sanitizeExtractedEntry(raw: Record<string, unknown>, todayISO: string) {
  const isHoliday = Boolean(raw.isHoliday);
  const rawDate = isValidISODate(raw.rawDate) ? String(raw.rawDate).trim() : todayISO;

  const shiftStr = String(raw.shift ?? '').toLowerCase();
  const shift: 'Morning' | 'Evening' =
    shiftStr.includes('even') ||
    shiftStr.includes('pm') ||
    shiftStr.includes('shaam') ||
    shiftStr.includes('sham') ||
    shiftStr.includes('शाम')
      ? 'Evening'
      : 'Morning';

  const animalStr = String(raw.animal ?? '').toLowerCase();
  const animal: 'Cow' | 'Buffalo' =
    animalStr.includes('buff') ||
    animalStr.includes('bhains') ||
    animalStr.includes('bhais') ||
    animalStr.includes('भैंस')
      ? 'Buffalo'
      : 'Cow';

  const liter = isHoliday ? 0 : Math.max(0, Math.round(toFiniteNumber(raw.liter, 0) * 100) / 100);
  const fat = isHoliday ? 0 : Math.max(0, Math.round(toFiniteNumber(raw.fat, 0) * 10) / 10);

  let snf: number | 'N/A' = 'N/A';
  if (!isHoliday && raw.snf !== null && raw.snf !== undefined && String(raw.snf).trim() !== '' && String(raw.snf).toUpperCase() !== 'N/A') {
    const parsedSnf = toFiniteNumber(raw.snf, 0);
    if (parsedSnf > 0 && parsedSnf <= 20) {
      snf = Math.round(parsedSnf * 10) / 10;
    }
  }

  const rate = isHoliday ? 0 : Math.max(0, Math.round(toFiniteNumber(raw.rate, 0) * 100) / 100);
  let total = isHoliday ? 0 : Math.max(0, Math.round(toFiniteNumber(raw.total, 0) * 100) / 100);
  if (!isHoliday && total <= 0 && liter > 0 && rate > 0) {
    total = Math.round(liter * rate * 100) / 100;
  }

  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 140) : '';

  if (!isHoliday && liter <= 0 && fat <= 0) {
    return null;
  }

  return {
    rawDate,
    shift,
    animal,
    liter,
    fat,
    snf,
    rate,
    total,
    isHoliday,
    notes,
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('overloaded');
      if (!isTransient || attempt === maxRetries) break;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '42mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/scan-entry', async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const rawMime = typeof body?.mimeType === 'string' ? body.mimeType : '';
  const rawData = typeof body?.data === 'string' ? body.data.trim() : '';
  const lang: 'hi' | 'en' = body?.language === 'en' ? 'en' : 'hi';
  const todayISO = isValidISODate(body?.todayISO) ? String(body?.todayISO) : getTodayISO();

  const mediaInfo = getMimeCategory(rawMime);
  if (!mediaInfo) {
    res.status(400).json({
      error:
        lang === 'hi'
          ? 'यह फ़ाइल प्रकार समर्थित नहीं है। कृपया फोटो (JPG/PNG/WEBP), PDF या वीडियो (MP4/WEBM/MOV) चुनें।'
          : 'Unsupported file type. Please choose an image (JPG/PNG/WEBP), PDF, or video (MP4/WEBM/MOV).',
    });
    return;
  }

  // Strip optional data URL prefix if client sent one
  const cleanBase64 = rawData.includes('base64,')
    ? rawData.slice(rawData.indexOf('base64,') + 7).trim()
    : rawData;

  if (!cleanBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
    res.status(400).json({
      error:
        lang === 'hi'
          ? 'फ़ाइल डेटा खाली या गलत है। कृपया दोबारा फ़ाइल चुनें।'
          : 'File data is empty or invalid. Please select the file again.',
    });
    return;
  }

  const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (estimatedBytes > MAX_DECODED_BYTES) {
    res.status(413).json({
      error:
        lang === 'hi'
          ? 'फ़ाइल बहुत बड़ी है (अधिकतम 25 MB)। कृपया छोटा वीडियो या साफ फोटो/PDF चुनें।'
          : 'File is too large (max 25 MB). Please use a shorter video or smaller photo/PDF.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        lang === 'hi'
          ? 'AI स्कैन सेवा अभी सेट नहीं है। कृपया Settings > Secrets में API key जांचें।'
          : 'AI scanning service is not configured. Please check your API key in Settings > Secrets.',
    });
    return;
  }

  const systemInstruction = [
    'You are an expert Indian dairy slip, milk collection report PDF, handwritten register, and meter/slip video reader for the MP Milk app.',
    'Extract EVERY distinct milk entry visible in the image, PDF, or video.',
    'Common Indian dairy terms: गाय / Cow / Gay / G = Cow; भैंस / Buffalo / Bhains / B / Buff = Buffalo; सुबह / Morning / M / AM = Morning; शाम / Evening / E / PM = Evening; लीटर / Qty / Wt / Ltr = liter; फैट / Fat % = fat; एसएनएफ / SNF % / CLR-derived SNF = snf; भाव / दर / Rate / ₹/L = rate; कुल / राशि / Amt / Amount / Total = total.',
    'If a row or slip says Holiday / छुट्टी / दूध नहीं गया / Off / 0 L, set isHoliday: true, liter: 0, fat: 0, rate: 0, total: 0.',
    `Convert dates (like DD-MM-YYYY, DD/MM/YY, "26 Dec 2026") strictly into YYYY-MM-DD format. If a year is missing, assume ${todayISO.slice(0, 4)}. If no date is visible at all, use "${todayISO}".`,
    'If SNF is not visible, return null or 0 for snf. If rate is not visible, return 0. If total is not visible, return 0 (or liter * rate if both are clearly visible).',
    'Never invent fake entries if the media contains no dairy/milk data; in that case return an empty entries array and explain clearly in summary.',
    lang === 'hi'
      ? 'Write the summary field in concise, simple Hindi/Hinglish (1 short sentence).'
      : 'Write the summary field in concise, simple English (1 short sentence).',
  ].join('\n');

  const promptText =
    mediaInfo.type === 'video'
      ? 'Analyze this video carefully (including multiple frames if panning across a milk slip, register, or dairy screen) and extract all milk collection entries into structured JSON.'
      : mediaInfo.type === 'document'
      ? 'Read every page and table row of this dairy PDF document and extract all milk collection entries into structured JSON.'
      : 'Read this dairy slip, bill, handwritten register, or machine screen photo carefully and extract all milk collection entries into structured JSON.';

  try {
    const interaction = await callGeminiWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: [
          {
            type: mediaInfo.type,
            mime_type: mediaInfo.mime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Short 1-sentence summary of the extracted milk records.',
              },
              entries: {
                type: 'array',
                description: 'All milk entries extracted from the image, PDF, or video.',
                items: {
                  type: 'object',
                  properties: {
                    rawDate: {
                      type: 'string',
                      description: 'Date in YYYY-MM-DD format.',
                    },
                    shift: {
                      type: 'string',
                      enum: ['Morning', 'Evening'],
                    },
                    animal: {
                      type: 'string',
                      enum: ['Cow', 'Buffalo'],
                    },
                    liter: {
                      type: 'number',
                      description: 'Milk quantity in liters (0 if holiday).',
                    },
                    fat: {
                      type: 'number',
                      description: 'Fat percentage (0 if unavailable or holiday).',
                    },
                    snf: {
                      type: 'number',
                      description: 'SNF percentage, or 0 if not shown.',
                    },
                    rate: {
                      type: 'number',
                      description: 'Per-liter rate in INR, or 0 if not shown.',
                    },
                    total: {
                      type: 'number',
                      description: 'Total amount in INR, or 0 if not shown.',
                    },
                    isHoliday: {
                      type: 'boolean',
                      description: 'True only if marked as holiday / no milk delivered.',
                    },
                    notes: {
                      type: 'string',
                      description: 'Optional short note such as unclear digit warning.',
                    },
                  },
                  required: ['rawDate', 'shift', 'animal', 'liter', 'fat', 'isHoliday'],
                },
              },
            },
            required: ['summary', 'entries'],
          },
        },
      })
    );

    const outputText = (interaction.output_text ?? '').trim();
    if (!outputText) {
      res.status(502).json({
        error:
          lang === 'hi'
            ? 'AI से कोई जवाब नहीं मिला। कृपया साफ फोटो, PDF या छोटा वीडियो आज़माएं।'
            : 'No response received from AI. Please try a clearer image, PDF, or shorter video.',
      });
      return;
    }

    let parsed: { summary?: unknown; entries?: unknown };
    try {
      parsed = JSON.parse(outputText) as { summary?: unknown; entries?: unknown };
    } catch {
      res.status(502).json({
        error:
          lang === 'hi'
            ? 'AI का परिणाम पढ़ने में दिक्कत आई। कृपया दोबारा प्रयास करें।'
            : 'Could not parse AI output. Please try again.',
      });
      return;
    }

    const rawEntries = Array.isArray(parsed.entries) ? parsed.entries : [];
    const entries = rawEntries
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map((item) => sanitizeExtractedEntry(item, todayISO))
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 100);

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 240)
        : lang === 'hi'
        ? `${entries.length} दूध एंट्री मिलीं।`
        : `Found ${entries.length} milk entries.`;

    res.json({ summary, entries });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('403')) {
      res.status(403).json({
        error:
          lang === 'hi'
            ? 'API key अमान्य या अनुमति नहीं है। कृपया Settings > Secrets जांचें।'
            : 'API key is invalid or lacks permission. Please check Settings > Secrets.',
      });
      return;
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      res.status(429).json({
        error:
          lang === 'hi'
            ? 'AI लिमिट पूरी हो गई है। कृपया थोड़ी देर बाद दोबारा कोशिश करें।'
            : 'AI rate limit reached. Please try again shortly.',
      });
      return;
    }
    res.status(500).json({
      error:
        lang === 'hi'
          ? 'फ़ाइल स्कैन करने में त्रुटि हुई। कृपया साफ फोटो, PDF या छोटा वीडियो चुनकर दोबारा प्रयास करें।'
          : 'Failed to scan file. Please try again with a clearer image, PDF, or shorter video.',
    });
  }
});

async function startServer() {
  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.ENABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        watch: hmrEnabled ? {} : null,
      },
      appType: 'spa',
    });

    if (!hmrEnabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patched = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MP Milk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MP Milk server:', err);
  process.exit(1);
});
