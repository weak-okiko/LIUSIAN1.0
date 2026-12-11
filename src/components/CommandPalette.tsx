import React, { useMemo, useState } from "react";
import {
  BookOpen,
  MessageSquare,
  Moon,
  Plus,
  Radio,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import type { Conversation } from "../types";

interface CommandPaletteProps {
  conversations: Conversation[];
  isDark: boolean;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenPrompts: () => void;
  onOpenPodcast: () => void;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  conversations,
  isDark,
  onSelectConversation,
  onNewChat,
  onToggleTheme,
  onOpenSettings,
  onOpenPrompts,
  onOpenPodcast,
  onClose,
}) => {
  const [query, setQuery] = useState("");

  const actions = useMemo(
    () => [
      {
        id: "new",
        label: "New conversation",
        icon: Plus,
        run: () => {
          onNewChat();
          onClose();
        },
      },
      {
        id: "podcast",
        label: "Open Audio Briefing Studio",
        icon: Radio,
        run: () => {
          onClose();
          onOpenPodcast();
        },
      },
      {
        id: "prompts",
        label: "Open Prompt Library",
        icon: BookOpen,
        run: () => {
          onClose();
          onOpenPrompts();
        },
      },
      {
        id: "settings",
        label: "Voice & Custom Instructions",
        icon: SlidersHorizontal,
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
      {
        id: "theme",
        label: isDark ? "Switch to Light appearance" : "Switch to Dark appearance",
        icon: isDark ? Sun : Moon,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
    ],
    [
      isDark,
      onClose,
      onNewChat,
      onOpenPodcast,
      onOpenPrompts,
      onOpenSettings,
      onToggleTheme,
    ]
  );

  const q = query.trim().toLowerCase();

  const matchedActions = actions.filter((a) =>
    a.label.toLowerCase().includes(q)
  );

  const matchedThreads = conversations
    .filter(
      (c) =>
        c.messages.length > 0 &&
        (c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.text.toLowerCase().includes(q)))
    )
    .slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#181817] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter") {
                if (matchedActions.length > 0) {
                  matchedActions[0].run();
                } else if (matchedThreads.length > 0) {
                  onSelectConversation(matchedThreads[0].id);
                  onClose();
                }
              }
            }}
            placeholder="Jump to thread or run action..."
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-2 space-y-3">
          {matchedActions.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Actions
              </div>
              <div className="space-y-0.5">
                {matchedActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={act.run}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>{act.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchedThreads.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Conversations
              </div>
              <div className="space-y-0.5">
                {matchedThreads.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate font-medium">{conv.title}</span>
                    </span>
                    <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                      {conv.messages.length} msgs
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedActions.length === 0 && matchedThreads.length === 0 && (
            <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No matching commands or threads.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
