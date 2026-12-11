import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GoogleGenAI,
  ThinkingLevel,
  type Content,
  type Part,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CHAT_MODEL = "gemini-4-hydrogen";
const TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
const TTS_LITE_MODEL = "gemini-3.8-flash-lite-tts";
const TTS_FLAGSHIP_MODEL = "gemini-3.8-flash-tts";

const PERSONA_INSTRUCTIONS: Record<string, string> = {
  general:
    "You are LIUSIAN, a calm, incisive, and articulate AI intelligence. Communicate with clarity, precision, and intellectual honesty. Use clean markdown structure when it aids scannability, avoid filler pleasantries, and give direct, well-reasoned answers.",
  analyst:
    "You are LIUSIAN operating in Analyst mode. Break down complex questions into structured frameworks, state key assumptions explicitly, weigh trade-offs objectively, and synthesize clear conclusions supported by evidence.",
  engineer:
    "You are LIUSIAN operating in Engineer mode. Deliver idiomatic, production-grade code and pragmatic systems architecture. Anticipate edge cases, explain technical trade-offs concisely, and keep code examples clean and self-contained.",
  editor:
    "You are LIUSIAN operating in Editor mode. Write with clarity, cadence, and precision. Eliminate redundancy, preserve the user's voice when revising, and organize arguments for effortless reading.",
};

interface IncomingAttachment {
  kind?: "image" | "pdf" | "text";
  mimeType: string;
  name?: string;
  data?: string;
  textContent?: string;
}

interface IncomingMessage {
  role: "user" | "model";
  text: string;
  attachments?: IncomingAttachment[];
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  thinkingLevel?: "LOW" | "MEDIUM" | "HIGH";
  useSearch?: boolean;
  useUrlContext?: boolean;
  persona?: string;
  customInstruction?: string;
}

interface GroundingSource {
  title: string;
  uri: string;
}

function getApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return apiKey;
}

// Shared module-scope clients
function createMainClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// speechMetadata and speechConfig require v1beta on SDK 3.0+
function createTtsClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const sharedAi = createMainClient();
const sharedTtsAi = createTtsClient();

function getAiClient(): GoogleGenAI | null {
  return sharedAi ?? createMainClient();
}

function getTtsClient(): GoogleGenAI | null {
  return sharedTtsAi ?? createTtsClient();
}

function resolveThinkingLevel(level?: string): ThinkingLevel {
  switch (level) {
    case "LOW":
      return ThinkingLevel.LOW;
    case "MEDIUM":
      return ThinkingLevel.MEDIUM;
    case "HIGH":
    default:
      return ThinkingLevel.HIGH;
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes("permission_denied") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("403")
  ) {
    return {
      status: 403,
      message:
        "The Gemini API key could not be verified. Please check your key in the Settings > Secrets panel.",
    };
  }

  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for the current API key. Please wait a moment or check your billing quota in Settings > Secrets.",
    };
  }

  if (lower.includes("404") || lower.includes("not_found")) {
    return {
      status: 404,
      message:
        "The requested model endpoint is currently unavailable. Please try again shortly.",
    };
  }

  return {
    status: 500,
    message: raw || "An unexpected error occurred while generating a response.",
  };
}

function toGeminiContents(messages: IncomingMessage[]): Content[] {
  const contents: Content[] = [];
  for (const msg of messages) {
    const parts: Part[] = [];
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        if (att.kind === "text" && att.textContent) {
          parts.push({
            text: `[Attached file: ${att.name || "document"}]\n\`\`\`\n${att.textContent.slice(0, 60_000)}\n\`\`\``,
          });
        } else if (att.data && att.mimeType) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data,
            },
          });
        }
      }
    }
    if (msg.text && msg.text.trim().length > 0) {
      parts.push({ text: msg.text });
    }
    if (parts.length > 0) {
      contents.push({
        role: msg.role === "model" ? "model" : "user",
        parts,
      });
    }
  }
  return contents;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " Code snippet omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4500);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      ok: true,
      model: CHAT_MODEL,
      capabilities: ["chat", "search", "urlContext", "transcribe", "tts", "podcast"],
    });
  });

  app.post("/api/chat", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please select or add a key in the Settings > Secrets panel.",
      });
      return;
    }

    const body = (req.body || {}) as ChatRequestBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const contents = toGeminiContents(rawMessages);

    if (contents.length === 0) {
      res
        .status(400)
        .json({ error: "Please enter a message or attach a file." });
      return;
    }

    const personaKey =
      body.persona && body.persona in PERSONA_INSTRUCTIONS
        ? body.persona
        : "general";
    const baseInstruction = PERSONA_INSTRUCTIONS[personaKey];
    const customExtra =
      typeof body.customInstruction === "string" &&
      body.customInstruction.trim().length > 0
        ? `\n\nAdditional user instructions:\n${body.customInstruction.trim().slice(0, 2000)}`
        : "";
    const systemInstruction = `${baseInstruction}${customExtra}`;
    const thinkingLevel = resolveThinkingLevel(body.thinkingLevel);

    const lastUserText =
      rawMessages[rawMessages.length - 1]?.text || "";
    const containsUrl = /https?:\/\/[^\s]+/i.test(lastUserText);

    const tools: Array<Record<string, unknown>> = [];
    if (body.useSearch) {
      tools.push({ googleSearch: {} });
    }
    if (body.useUrlContext || containsUrl) {
      tools.push({ urlContext: {} });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!closed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const stream = await ai.models.generateContentStream({
        model: CHAT_MODEL,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
          ...(tools.length > 0 ? { tools } : {}),
        },
      });

      const sourceMap = new Map<string, GroundingSource>();

      for await (const chunk of stream) {
        if (closed) break;

        if (chunk.text) {
          writeEvent({ type: "chunk", text: chunk.text });
        }

        const groundingChunks =
          chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(groundingChunks)) {
          for (const item of groundingChunks) {
            const web = item?.web;
            if (web?.uri && !sourceMap.has(web.uri)) {
              sourceMap.set(web.uri, {
                uri: web.uri,
                title: web.title || web.uri,
              });
            }
          }
        }
      }

      if (!closed && sourceMap.size > 0) {
        writeEvent({
          type: "sources",
          sources: Array.from(sourceMap.values()),
        });
      }

      if (!closed) {
        writeEvent({ type: "done" });
        res.end();
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      writeEvent({
        type: "error",
        status: formatted.status,
        message: formatted.message,
      });
      if (!closed) {
        res.end();
      }
    }
  });

  app.post("/api/transcribe", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please check Settings > Secrets.",
      });
      return;
    }

    const audioData =
      typeof req.body?.data === "string" ? req.body.data : "";
    const mimeType =
      typeof req.body?.mimeType === "string"
        ? req.body.mimeType
        : "audio/webm";

    if (!audioData) {
      res.status(400).json({ error: "No audio data provided." });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: TRANSCRIBE_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioData,
              },
            },
            {
              text: "Transcribe this spoken audio accurately into clean text with proper punctuation. Output only the transcription.",
            },
          ],
        },
      });
      res.json({ text: (response.text || "").trim() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/tts", async (req: Request, res: Response) => {
    const ttsAi = getTtsClient();
    if (!ttsAi) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please check Settings > Secrets.",
      });
      return;
    }

    const rawText = typeof req.body?.text === "string" ? req.body.text : "";
    const cleaned = stripMarkdownForSpeech(rawText);
    const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
    const voiceName =
      typeof req.body?.voice === "string" &&
      allowedVoices.includes(req.body.voice)
        ? req.body.voice
        : "Kore";

    if (!cleaned) {
      res.status(400).json({ error: "No readable text provided for speech." });
      return;
    }

    try {
      const response = await ttsAi.models.generateContent({
        model: TTS_LITE_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleaned,
                speechMetadata: {
                  style: "Clear, calm, articulate studio narrator",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(500).json({ error: "No audio returned by speech model." });
        return;
      }

      res.json({
        audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
        voice: voiceName,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/podcast", async (req: Request, res: Response) => {
    const ai = getAiClient();
    const ttsAi = getTtsClient();
    if (!ai || !ttsAi) {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please check Settings > Secrets.",
      });
      return;
    }

    const sourceText =
      typeof req.body?.sourceText === "string"
        ? req.body.sourceText.trim()
        : "";
    if (!sourceText) {
      res.status(400).json({ error: "Please provide a topic or thread content." });
      return;
    }

    try {
      // Step 1: Generate a natural 2-host dialogue script
      const scriptResponse = await ai.models.generateContent({
        model: CHAT_MODEL,
        contents: `Create a tight, engaging 4-to-6 turn spoken dialogue between two hosts named Alex and Sam summarizing and discussing the following material.
Format strictly as JSON array of objects with keys "speaker" ("Alex" or "Sam") and "line" (conversational spoken text, under 35 words each, optionally using |yeah| or |mhm| sparingly for natural flow). Output ONLY valid JSON.

Material:
${sourceText.slice(0, 6000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
        },
      });

      let turns: Array<{ speaker: string; line: string }> = [];
      try {
        const parsed = JSON.parse(scriptResponse.text || "[]");
        if (Array.isArray(parsed)) {
          turns = parsed
            .filter(
              (t) =>
                t &&
                typeof t.speaker === "string" &&
                typeof t.line === "string" &&
                t.line.trim().length > 0
            )
            .slice(0, 8);
        }
      } catch {
        turns = [];
      }

      if (turns.length === 0) {
        res.status(500).json({ error: "Could not draft dialogue script." });
        return;
      }

      const parts = turns.map((turn) => {
        const isAlex = turn.speaker.toLowerCase().includes("alex");
        const speaker = isAlex ? "Alex" : "Sam";
        return {
          text: `${speaker}: ${turn.line.trim()}`,
          speechMetadata: {
            speaker,
            style: isAlex
              ? "Curious, warm, articulate host"
              : "Insightful, grounded analyst co-host",
          },
        };
      });

      const audioResponse = await ttsAi.models.generateContent({
        model: TTS_FLAGSHIP_MODEL,
        contents: [{ role: "user", parts }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: "Alex",
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: "Puck" },
                  },
                },
                {
                  speaker: "Sam",
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: "Kore" },
                  },
                },
              ],
            },
          },
        },
      });

      const base64Audio =
        audioResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(500).json({ error: "No audio returned by dialogue model." });
        return;
      }

      res.json({
        audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
        script: turns.map((t) => ({
          speaker: t.speaker.toLowerCase().includes("alex") ? "Alex" : "Sam",
          line: t.line.trim(),
        })),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/title", async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(200).json({ title: "" });
      return;
    }

    const prompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!prompt) {
      res.status(200).json({ title: "" });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: CHAT_MODEL,
        contents: `Generate a concise 3 to 5 word title for a conversation that starts with this message. Output only the plain title without quotes or trailing punctuation:\n\n${prompt.slice(0, 400)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const title = (response.text || "")
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);
      res.json({ title });
    } catch {
      res.json({ title: "" });
    }
  });

  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`LIUSIAN server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
