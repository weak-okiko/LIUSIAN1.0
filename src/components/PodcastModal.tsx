import React, { useState } from "react";
import { Download, Loader2, Radio, X } from "lucide-react";

interface PodcastModalProps {
  initialText: string;
  onClose: () => void;
}

interface DialogueTurn {
  speaker: string;
  line: string;
}

export const PodcastModal: React.FC<PodcastModalProps> = ({
  initialText,
  onClose,
}) => {
  const [sourceText, setSourceText] = useState(initialText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [script, setScript] = useState<DialogueTurn[]>([]);

  const handleGenerate = async () => {
    if (!sourceText.trim()) return;
    setLoading(true);
    setError(null);
    setAudioDataUrl(null);
    setScript([]);

    try {
      const res = await fetch("/api/podcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText }),
      });
      const json = (await res.json()) as {
        audioDataUrl?: string;
        script?: DialogueTurn[];
        error?: string;
      };
      if (!res.ok || !json.audioDataUrl) {
        throw new Error(json.error || "Could not generate audio briefing.");
      }
      setAudioDataUrl(json.audioDataUrl);
      setScript(json.script || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate briefing."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="podcast-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#181817] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Radio className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2
              id="podcast-title"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Audio Briefing Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Audio Briefing Studio"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="briefing-source"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Topic, notes, or conversation text for two-host discussion (Alex
              &amp; Sam)
            </label>
            <textarea
              id="briefing-source"
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste notes, an article summary, or a question to turn into a two-host spoken briefing..."
              className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Synthesizes a dual-speaker WAV briefing with transcript
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !sourceText.trim()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating briefing...</span>
                </>
              ) : (
                <span>Generate briefing</span>
              )}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {audioDataUrl && (
            <div className="space-y-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <audio controls src={audioDataUrl} className="flex-1 h-9" />
                <a
                  href={audioDataUrl}
                  download="liusian-briefing.wav"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>WAV</span>
                </a>
              </div>

              {script.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Transcript
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {script.map((turn, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-sm"
                      >
                        <div className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1">
                          {turn.speaker}
                        </div>
                        <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">
                          {turn.line.replace(/\|([^|]+)\|/g, "$1")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
