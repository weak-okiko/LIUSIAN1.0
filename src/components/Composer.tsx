import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  FileText,
  Globe,
  Link2,
  Loader2,
  Mic,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import type { MessageAttachment, PersonaMode } from "../types";

interface SlashCommand {
  command: string;
  label: string;
  description: string;
  template: string;
}

const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: "/summarize",
    label: "Summarize",
    description: "Distill key takeaways and decisions",
    template: "Summarize the key points, decisions, and open questions from:\n\n",
  },
  {
    command: "/explain",
    label: "Explain clearly",
    description: "Step-by-step mental model with examples",
    template: "Explain this step by step with concrete examples:\n\n",
  },
  {
    command: "/code",
    label: "Write code",
    description: "Production implementation with edge cases",
    template: "Write clean, well-typed code for:\n\n",
  },
  {
    command: "/table",
    label: "Comparison table",
    description: "Structured side-by-side matrix",
    template: "Create a structured comparison table weighing trade-offs for:\n\n",
  },
  {
    command: "/critique",
    label: "Critical review",
    description: "Identify blind spots and improvements",
    template: "Provide a constructive, rigorous critique and identify blind spots in:\n\n",
  },
  {
    command: "/translate",
    label: "Translate",
    description: "Natural translation preserving tone",
    template: "Translate the following naturally while preserving tone and nuance into [Language]:\n\n",
  },
  {
    command: "/brief",
    label: "Executive brief",
    description: "Concise memo with recommendations",
    template: "Draft a concise executive brief with clear recommendations on:\n\n",
  },
  {
    command: "/html",
    label: "Interactive HTML",
    description: "Build a live previewable HTML/SVG artifact",
    template: "Create a self-contained single-file HTML/CSS/JS prototype (in a ```html code block) for:\n\n",
  },
];

interface ComposerProps {
  value: string;
  attachments: MessageAttachment[];
  useSearch: boolean;
  useUrlContext: boolean;
  persona: PersonaMode;
  isStreaming: boolean;
  onChange: (value: string) => void;
  onAddAttachments: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onToggleSearch: () => void;
  onToggleUrlContext: () => void;
  onChangePersona: (persona: PersonaMode) => void;
  onOpenPrompts: () => void;
  onSend: () => void;
  onStop: () => void;
  onNotice: (msg: string | null) => void;
}

const PERSONA_OPTIONS: { value: PersonaMode; label: string }[] = [
  { value: "general", label: "General" },
  { value: "analyst", label: "Analyst" },
  { value: "engineer", label: "Engineer" },
  { value: "editor", label: "Editor" },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const Composer: React.FC<ComposerProps> = ({
  value,
  attachments,
  useSearch,
  useUrlContext,
  persona,
  isStreaming,
  onChange,
  onAddAttachments,
  onRemoveAttachment,
  onToggleSearch,
  onToggleUrlContext,
  onChangePersona,
  onOpenPrompts,
  onSend,
  onStop,
  onNotice,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [selectedSlashIdx, setSelectedSlashIdx] = useState(0);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const slashMatches = useMemo(() => {
    if (!value.startsWith("/")) return [];
    const firstToken = value.split(/\s/)[0].toLowerCase();
    if (value.includes(" ") || value.includes("\n")) return [];
    return SLASH_COMMANDS.filter((c) => c.command.startsWith(firstToken));
  }, [value]);

  useEffect(() => {
    setSelectedSlashIdx(0);
  }, [slashMatches.length]);

  const applySlashCommand = (cmd: SlashCommand) => {
    onChange(cmd.template);
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  };

  const canSend =
    !isStreaming &&
    !isRecording &&
    !isTranscribing &&
    (value.trim().length > 0 || attachments.length > 0);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedSlashIdx((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedSlashIdx(
          (i) => (i - 1 + slashMatches.length) % slashMatches.length
        );
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        applySlashCommand(slashMatches[selectedSlashIdx] || slashMatches[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onChange("");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      onAddAttachments(items);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      onAddAttachments(e.dataTransfer.files);
    }
  };

  const transcribeAudioBlob = async (blob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read audio."));
        reader.readAsDataURL(blob);
      });
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;

      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: base64, mimeType }),
      });

      const json = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Transcription failed.");
      }

      if (json.text) {
        onChange(value ? `${value.trimEnd()} ${json.text}` : json.text);
        textareaRef.current?.focus();
      } else {
        onNotice("No speech detected in the recording.");
      }
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : "Could not transcribe recording."
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onNotice("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: preferredMime });
        if (blob.size > 0) {
          void transcribeAudioBlob(blob, preferredMime);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSec(0);
      setIsRecording(true);
      onNotice(null);

      timerRef.current = window.setInterval(() => {
        setRecordingSec((s) => s + 1);
      }, 1000);
    } catch {
      onNotice("Microphone permission was denied or unavailable.");
    }
  };

  return (
    <div className="px-4 sm:px-6 pb-4 pt-2 shrink-0 relative">
      <div className="max-w-3xl mx-auto relative">
        {slashMatches.length > 0 && (
          <div
            role="listbox"
            aria-label="Slash commands"
            className="absolute bottom-full left-0 right-0 mb-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg overflow-hidden z-20"
          >
            <div className="px-3.5 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Quick templates — Tab or Enter to insert
            </div>
            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {slashMatches.map((cmd, idx) => (
                <button
                  key={cmd.command}
                  type="button"
                  role="option"
                  aria-selected={idx === selectedSlashIdx}
                  onClick={() => applySlashCommand(cmd)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                    idx === selectedSlashIdx
                      ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-medium text-teal-700 dark:text-teal-400 shrink-0">
                      {cmd.command}
                    </span>
                    <span className="font-medium truncate">{cmd.label}</span>
                  </div>
                  <span className="text-zinc-500 dark:text-zinc-400 truncate hidden sm:inline">
                    {cmd.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl bg-white dark:bg-zinc-900 border transition-colors ${
            isDragging
              ? "border-teal-600 dark:border-teal-500 ring-2 ring-teal-600/20"
              : "border-zinc-200 dark:border-zinc-800 focus-within:border-zinc-300 dark:focus-within:border-zinc-700"
          }`}
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2.5 px-4 pt-3.5">
              {attachments.map((att) =>
                att.kind === "image" && att.previewUrl ? (
                  <div
                    key={att.id}
                    className="relative group rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-zinc-900/80 text-white flex items-center justify-center hover:bg-zinc-900 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs max-w-[220px]"
                  >
                    <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {formatSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              )}
            </div>
          )}

          <div className="px-4 pt-3 pb-2">
            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                isRecording
                  ? "Listening... click the mic button to finish recording"
                  : isTranscribing
                    ? "Transcribing speech..."
                    : "Message LIUSIAN... (type / for templates, or drop files)"
              }
              aria-label="Message LIUSIAN"
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none max-h-[220px]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1 flex-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.py,.html,.css,.sql,.xml,.yaml,.yml,audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    const files = Array.from(e.target.files);
                    const audioFile = files.find((f) =>
                      f.type.startsWith("audio/")
                    );
                    const otherFiles = files.filter(
                      (f) => !f.type.startsWith("audio/")
                    );
                    if (otherFiles.length > 0) {
                      onAddAttachments(otherFiles);
                    }
                    if (audioFile) {
                      void transcribeAudioBlob(
                        audioFile,
                        audioFile.type || "audio/mp3"
                      );
                    }
                    e.target.value = "";
                  }
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach files"
                title="Attach images, PDFs, code, or audio"
                className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <Paperclip className="w-4 h-4" />
                <span className="hidden sm:inline ml-1.5">Attach</span>
              </button>

              <button
                type="button"
                onClick={toggleRecording}
                disabled={isTranscribing}
                aria-label={isRecording ? "Stop recording" : "Voice dictation"}
                title="Dictate with microphone"
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isRecording
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                {isRecording && (
                  <span className="font-mono tabular-nums">
                    {formatDuration(recordingSec)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleSearch}
                aria-pressed={useSearch}
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  useSearch
                    ? "bg-teal-700/10 dark:bg-teal-400/15 text-teal-800 dark:text-teal-300 border border-teal-700/25 dark:border-teal-400/25"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Web search</span>
              </button>

              <button
                type="button"
                onClick={onToggleUrlContext}
                aria-pressed={useUrlContext}
                title="Read webpage URLs mentioned in prompt"
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  useUrlContext
                    ? "bg-teal-700/10 dark:bg-teal-400/15 text-teal-800 dark:text-teal-300 border border-teal-700/25 dark:border-teal-400/25"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent"
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Read URL</span>
              </button>

              <button
                type="button"
                onClick={onOpenPrompts}
                title="Saved prompt templates"
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Prompts</span>
              </button>

              <label className="inline-flex items-center">
                <span className="sr-only">Response focus</span>
                <select
                  value={persona}
                  onChange={(e) => onChangePersona(e.target.value as PersonaMode)}
                  aria-label="Response focus"
                  className="h-9 px-2 rounded-lg text-xs font-medium bg-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
                >
                  {PERSONA_OPTIONS.map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                      className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                    >
                      Focus: {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generating"
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSend}
                  disabled={!canSend}
                  aria-label="Send message"
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    canSend
                      ? "bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600 cursor-not-allowed"
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
