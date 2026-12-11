import React, { useState } from "react";
import { BookOpen, Plus, SlidersHorizontal, Trash2, Volume2, X } from "lucide-react";
import type { SavedPrompt, TtsVoice } from "../types";

interface SettingsModalProps {
  initialTab: "preferences" | "prompts";
  ttsVoice: TtsVoice;
  globalInstruction: string;
  threadInstruction: string;
  savedPrompts: SavedPrompt[];
  onChangeVoice: (voice: TtsVoice) => void;
  onSaveInstructions: (globalText: string, threadText: string) => void;
  onAddPrompt: (title: string, content: string) => void;
  onDeletePrompt: (id: string) => void;
  onInsertPrompt: (content: string) => void;
  onClose: () => void;
}

const VOICES: { value: TtsVoice; label: string; tone: string }[] = [
  { value: "Kore", label: "Kore", tone: "Warm, balanced studio narrator" },
  { value: "Puck", label: "Puck", tone: "Bright, conversational host" },
  { value: "Charon", label: "Charon", tone: "Deep, composed documentary voice" },
  { value: "Fenrir", label: "Fenrir", tone: "Crisp, energetic delivery" },
  { value: "Zephyr", label: "Zephyr", tone: "Light, calm editorial tone" },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  initialTab,
  ttsVoice,
  globalInstruction,
  threadInstruction,
  savedPrompts,
  onChangeVoice,
  onSaveInstructions,
  onAddPrompt,
  onDeletePrompt,
  onInsertPrompt,
  onClose,
}) => {
  const [tab, setTab] = useState<"preferences" | "prompts">(initialTab);
  const [globalDraft, setGlobalDraft] = useState(globalInstruction);
  const [threadDraft, setThreadDraft] = useState(threadInstruction);

  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  const handleSavePrefs = () => {
    onSaveInstructions(globalDraft, threadDraft);
    onClose();
  };

  const handleCreatePrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    onAddPrompt(newTitle.trim(), newContent.trim());
    setNewTitle("");
    setNewContent("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Workspace Settings and Prompt Library"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#181817] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden flex flex-col max-h-[86vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setTab("preferences")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === "preferences"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Voice &amp; Instructions</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("prompts")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === "prompts"
                  ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Prompt Library</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {tab === "preferences" ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  <Volume2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <span>Read-aloud voice</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VOICES.map((v) => {
                    const active = ttsVoice === v.value;
                    return (
                      <button
                        key={v.value}
                        type="button"
                        onClick={() => onChangeVoice(v.value)}
                        className={`flex flex-col items-start p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? "border-teal-700 dark:border-teal-500 bg-teal-700/5 dark:bg-teal-400/10"
                            : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                        }`}
                      >
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {v.label}
                        </span>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {v.tone}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="global-instruction"
                  className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  Global custom instructions (applied across all threads)
                </label>
                <textarea
                  id="global-instruction"
                  rows={3}
                  value={globalDraft}
                  onChange={(e) => setGlobalDraft(e.target.value)}
                  placeholder="Example: Always respond concisely with bulleted takeaways first, and use TypeScript for code examples."
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="thread-instruction"
                  className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  Current thread instructions
                </label>
                <textarea
                  id="thread-instruction"
                  rows={3}
                  value={threadDraft}
                  onChange={(e) => setThreadDraft(e.target.value)}
                  placeholder="Optional instructions specific to the active conversation..."
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePrefs}
                  className="h-9 px-4 rounded-lg text-xs font-medium bg-teal-700 hover:bg-teal-800 text-white"
                >
                  Save preferences
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2.5">
                {savedPrompts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {p.title}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {p.content}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onInsertPrompt(p.content);
                          onClose();
                        }}
                        className="h-8 px-3 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-600"
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePrompt(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreatePrompt}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3"
              >
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Save new template
                </div>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Template title (e.g. Code Review Checklist)"
                  className="w-full h-9 px-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                />
                <textarea
                  rows={3}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Prompt text..."
                  className="w-full p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!newTitle.trim() || !newContent.trim()}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save prompt</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
