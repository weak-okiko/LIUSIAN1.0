import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  RotateCcw,
  Volume2,
} from "lucide-react";
import type { CanvasArtifact, ChatMessage, TtsVoice } from "../types";
import { LiusianMark } from "./LiusianMark";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MessageItemProps {
  message: ChatMessage;
  ttsVoice: TtsVoice;
  isStreaming?: boolean;
  isLastAssistant?: boolean;
  onRegenerate?: () => void;
  onEditUserMessage?: (messageId: string, newText: string) => void;
  onOpenCanvas?: (artifact: CanvasArtifact) => void;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function extractDomain(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, "");
  } catch {
    return uri;
  }
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  ttsVoice,
  isStreaming = false,
  isLastAssistant = false,
  onRegenerate,
  onEditUserMessage,
  onOpenCanvas,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.text);

  const [audioLoading, setAudioLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const handleCopy = async () => {
    if (!message.text) return;
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleListen = async () => {
    if (audioUrl) {
      setAudioUrl(null);
      return;
    }
    if (!message.text.trim()) return;
    setAudioLoading(true);
    setAudioError(null);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message.text, voice: ttsVoice }),
      });
      const json = (await res.json()) as {
        audioDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !json.audioDataUrl) {
        throw new Error(json.error || "Could not synthesize audio.");
      }
      setAudioUrl(json.audioDataUrl);
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : "Speech synthesis failed."
      );
    } finally {
      setAudioLoading(false);
    }
  };

  const handleSaveEdit = () => {
    const trimmed = editDraft.trim();
    if (!trimmed || !onEditUserMessage) return;
    setIsEditing(false);
    onEditUserMessage(message.id, trimmed);
  };

  if (message.role === "user") {
    return (
      <div className="group flex justify-end">
        <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === "image" && att.previewUrl ? (
                  <div
                    key={att.id}
                    className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name || "Uploaded attachment"}
                      referrerPolicy="no-referrer"
                      className="max-h-56 max-w-[260px] object-cover block"
                    />
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300"
                  >
                    <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span className="truncate max-w-[200px] font-medium">
                      {att.name}
                    </span>
                  </div>
                )
              )}
            </div>
          )}

          {isEditing ? (
            <div className="p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 space-y-2.5 min-w-[280px] sm:min-w-[380px]">
              <textarea
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                rows={3}
                aria-label="Edit message"
                className="w-full resize-y bg-transparent text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(message.text);
                    setIsEditing(false);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800"
                >
                  Save &amp; re-run
                </button>
              </div>
            </div>
          ) : (
            message.text.trim().length > 0 && (
              <div className="px-4 py-3 rounded-2xl bg-zinc-200/75 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                {message.text}
              </div>
            )
          )}

          <div className="flex items-center justify-end gap-2 px-1 text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
            {onEditUserMessage && !isEditing && (
              <button
                type="button"
                onClick={() => {
                  setEditDraft(message.text);
                  setIsEditing(true);
                }}
                aria-label="Edit message"
                className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
            )}
            <span>{formatTime(message.createdAt)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex items-start gap-3.5">
      <div className="mt-0.5 shrink-0 text-zinc-900 dark:text-zinc-100">
        <LiusianMark size={22} />
      </div>

      <div className="flex-1 min-w-0 space-y-2.5">
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-display font-semibold text-zinc-900 dark:text-zinc-100">
            LIUSIAN
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
          {isStreaming && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-teal-700 dark:text-teal-400 font-medium">
                Streaming
              </span>
            </>
          )}
        </div>

        {message.isError ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p>{message.text}</p>
              {onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try again</span>
                </button>
              )}
            </div>
          </div>
        ) : message.text.length === 0 && isStreaming ? (
          <div className="py-2 text-sm text-zinc-500 dark:text-zinc-400">
            Thinking...
          </div>
        ) : (
          <div className="max-w-[72ch]">
            <MarkdownRenderer
              content={message.text}
              onOpenCanvas={onOpenCanvas}
            />
          </div>
        )}

        {audioUrl && (
          <div className="max-w-[460px] flex items-center gap-3 p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <audio
              controls
              autoPlay
              src={audioUrl}
              className="h-9 flex-1 min-w-0"
            />
            <a
              href={audioUrl}
              download="liusian-speech.wav"
              aria-label="Download WAV audio"
              title="Download WAV"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4" />
            </a>
          </div>
        )}

        {audioError && (
          <div className="text-xs text-red-600 dark:text-red-400">
            {audioError}
          </div>
        )}

        {message.sources && message.sources.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2 max-w-[72ch]">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Web sources ({message.sources.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {message.sources.map((src, idx) => (
                <a
                  key={`${src.uri}-${idx}`}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {src.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {extractDomain(src.uri)}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                </a>
              ))}
            </div>
          </div>
        )}

        {!isStreaming && !message.isError && message.text.length > 0 && (
          <div className="flex items-center gap-1 pt-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleListen}
              disabled={audioLoading}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              {audioLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>{audioUrl ? "Hide audio" : "Listen"}</span>
            </button>

            {isLastAssistant && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
