import React from "react";
import { ArrowUpRight, Code2, Compass, FileText, Radio } from "lucide-react";
import type { PersonaMode } from "../types";
import { LiusianMark } from "./LiusianMark";

interface StarterPrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
  persona: PersonaMode;
  useSearch?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const STARTERS: StarterPrompt[] = [
  {
    id: "research",
    category: "Web-grounded research",
    title: "Synthesize recent developments",
    prompt:
      "Summarize the most significant breakthroughs in solid-state battery manufacturing over the past year, and compare the leading commercialization timelines.",
    persona: "analyst",
    useSearch: true,
    icon: Compass,
  },
  {
    id: "canvas",
    category: "Interactive canvas",
    title: "Prototype a live visual tool",
    prompt:
      "Create a self-contained single-file HTML/CSS/JS interactive compound interest and inflation calculator inside a ```html code block with clean typography and a real-time bar comparison.",
    persona: "engineer",
    icon: Code2,
  },
  {
    id: "editorial",
    category: "Structured writing",
    title: "Draft an executive brief",
    prompt:
      "Help me structure a concise two-page technical memo proposing a gradual migration from a monolith to modular services without stalling feature delivery.",
    persona: "editor",
    icon: FileText,
  },
  {
    id: "analysis",
    category: "Decision framework",
    title: "Compare architectural trade-offs",
    prompt:
      "Compare PostgreSQL with pgvector versus a dedicated vector database for a B2B knowledge base at 50 million embeddings. Include cost and operational complexity.",
    persona: "analyst",
    icon: Radio,
  },
];

interface WelcomeViewProps {
  onSelectStarter: (
    prompt: string,
    persona: PersonaMode,
    useSearch?: boolean
  ) => void;
  onOpenCommandPalette: () => void;
  onOpenPodcast: () => void;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  onSelectStarter,
  onOpenCommandPalette,
  onOpenPodcast,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-3xl space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100">
            <LiusianMark size={28} />
            <span className="font-display text-lg font-semibold tracking-tight">
              LIUSIAN
            </span>
          </div>

          <h1 className="font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold tracking-tight leading-[1.12] text-zinc-900 dark:text-zinc-50 text-balance max-w-2xl">
            What would you like to think through?
          </h1>

          <p className="text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400 max-w-xl">
            Write, analyze PDFs and images, dictate by voice, read webpages, or
            preview live HTML and SVG inside Canvas.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
            <button
              type="button"
              onClick={onOpenPodcast}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <Radio className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>Audio Briefing Studio</span>
            </button>
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              <span>Command palette</span>
              <kbd className="font-mono text-[11px] text-zinc-400">⌘K</kbd>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {STARTERS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onSelectStarter(item.prompt, item.persona, item.useSearch)
                }
                className="group flex flex-col justify-between p-4 rounded-xl bg-white dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      <span>{item.category}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-zinc-500 dark:text-zinc-400" />
                  </div>
                  <div className="font-display text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </div>
                  <p className="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {item.prompt}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
