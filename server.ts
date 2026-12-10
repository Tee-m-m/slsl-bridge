import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CONTEXT_AGENT_SYSTEM_PROMPT,
  REPLY_AGENT_SYSTEM_PROMPT,
  REPLY_ICON_KEYS,
  type CounterType,
  type PhraseCandidateInput,
} from './src/agents/prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({ ok: true, geminiConfigured: configured, model: MODEL_NAME });
  });

  app.post('/api/gemini/context', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_KEY_MISSING',
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { candidates, counterType } = req.body as {
      candidates?: PhraseCandidateInput[];
      counterType?: CounterType;
    };

    if (!Array.isArray(candidates) || candidates.length === 0 || !counterType) {
      res.status(400).json({
        error: 'INVALID_REQUEST',
        message: 'candidates array and counterType are required.',
      });
      return;
    }

    try {
      const promptPayload = JSON.stringify({
        counterType,
        candidates: candidates.map((c) => ({
          phraseId: c.phraseId,
          english: c.english,
          sinhala: c.sinhala,
          tamil: c.tamil,
          confidence: Number(c.confidence.toFixed(3)),
        })),
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Interpret these confirmed or top-ranked SLSL sign candidates for a ${counterType} counter:\n${promptPayload}`,
        config: {
          systemInstruction: CONTEXT_AGENT_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              chosenInterpretation: {
                type: Type.STRING,
                description: 'Canonical English summary of the chosen meaning.',
              },
              englishGloss: {
                type: Type.STRING,
                description: 'Uppercase sign gloss sequence.',
              },
              sinhala: {
                type: Type.STRING,
                description: 'Polite natural Sinhala sentence for the staff member.',
              },
              tamil: {
                type: Type.STRING,
                description: 'Polite natural Tamil sentence for the staff member.',
              },
              english: {
                type: Type.STRING,
                description: 'Polite natural English sentence for the staff member.',
              },
              counterContextNote: {
                type: Type.STRING,
                description: 'Brief note explaining how the counter context shaped the sentence.',
              },
            },
            required: [
              'chosenInterpretation',
              'englishGloss',
              'sinhala',
              'tamil',
              'english',
              'counterContextNote',
            ],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gemini Context Agent failed';
      console.error('Context Agent error:', message);
      res.status(502).json({ error: 'GEMINI_UPSTREAM_ERROR', message });
    }
  });

  app.post('/api/gemini/reply', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_KEY_MISSING',
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { transcript, counterType } = req.body as {
      transcript?: string;
      counterType?: CounterType;
    };

    if (!transcript || !transcript.trim()) {
      res.status(400).json({
        error: 'INVALID_REQUEST',
        message: 'Staff reply transcript is required.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Counter type: ${counterType || 'Hospital'}\nStaff reply transcript: "${transcript.trim()}"`,
        config: {
          systemInstruction: REPLY_AGENT_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sinhala: {
                type: Type.STRING,
                description: 'Simple plain-language Sinhala version for the deaf user.',
              },
              tamil: {
                type: Type.STRING,
                description: 'Simple plain-language Tamil version for the deaf user.',
              },
              english: {
                type: Type.STRING,
                description: 'Simple plain-language English version for the deaf user.',
              },
              icons: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: [...REPLY_ICON_KEYS],
                },
                description: '1 to 3 icon keys matching the staff reply.',
              },
            },
            required: ['sinhala', 'tamil', 'english', 'icons'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      const validIcons = Array.isArray(parsed.icons)
        ? parsed.icons.filter((k: string) =>
            (REPLY_ICON_KEYS as readonly string[]).includes(k)
          ).slice(0, 3)
        : ['repeat'];

      res.json({
        sinhala: String(parsed.sinhala || ''),
        tamil: String(parsed.tamil || ''),
        english: String(parsed.english || ''),
        icons: validIcons.length > 0 ? validIcons : ['wait'],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gemini Reply Agent failed';
      console.error('Reply Agent error:', message);
      res.status(502).json({ error: 'GEMINI_UPSTREAM_ERROR', message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SLSL Bridge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
