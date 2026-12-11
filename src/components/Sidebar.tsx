import React, { useMemo, useState } from "react";
import {
  Check,
  Moon,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Radio,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Conversation } from "../types";
import { LiusianMark } from "./LiusianMark";

interface SidebarProps {
  conversations: Conversation[];
  activeId: string;
  isOpen: boolean;
  isDark: boolean;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onClearAll: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenPodcast: () => void;
  onClose: () => void;
}

function getGroupLabel(timestamp: number): string {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 6 * 86_400_000;

  if (timestamp >= startOfToday) return "Today";
  if (timestamp >= startOfYesterday) return "Yesterday";
  if (timestamp >= startOfWeek) return "Previous 7 days";
  return "Earlier";
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  isOpen,
  isDark,
  onSelect,
  onNewChat,
  onDelete,
  onTogglePin,
  onRename,
  onClearAll,
  onToggleTheme,
  onOpenSettings,
  onOpenPodcast,
  onClose,
}) => {
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = conversations.filter((c) => {
      if (!q) return true;
      if (c.title.toLowerCase().includes(q)) return true;
      return c.messages.some((m) => m.text.toLowerCase().includes(q));
    });

    const sorted = [...filtered].sort((a, b) => b.updatedAt - a.updatedAt);
    const groups: { label: string; items: Conversation[] }[] = [];

    const pinnedItems = sorted.filter((c) => c.pinned);
    if (pinnedItems.length > 0) {
      groups.push({ label: "Pinned", items: pinnedItems });
    }

    const unpinned = sorted.filter((c) => !c.pinned);
    const order = ["Today", "Yesterday", "Previous 7 days", "Earlier"];

    for (const label of order) {
      const items = unpinned.filter((c) => getGroupLabel(c.updatedAt) === label);
      if (items.length > 0) {
        groups.push({ label, items });
      }
    }
    return groups;
  }, [conversations, query]);

  const nonEmptyCount = conversations.filter((c) => c.messages.length > 0).length;

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRename(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/35 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Conversation history"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col w-[276px] shrink-0 bg-[#F2F2EF] dark:bg-[#161615] border-r border-zinc-200 dark:border-zinc-800/90 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:hidden"
        }`}
      >
        <div className="flex items-center justify-between h-[60px] px-4 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            className="flex items-center gap-2.5 text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg py-1 px-1"
          >
            <LiusianMark size={22} />
            <span className="font-display text-base font-bold tracking-tight">
              LIUSIAN
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4 hidden lg:block" />
            <X className="w-4 h-4 lg:hidden" />
          </button>
        </div>

        <div className="p-3 space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            className="w-full h-10 flex items-center justify-center gap-2 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <Plus className="w-4 h-4" />
            <span>New conversation</span>
          </button>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search threads..."
              aria-label="Search conversation threads"
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
          {grouped.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {query.trim()
                ? "No matching conversations."
                : "Your conversations will appear here."}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.label}>
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = item.id === activeId;
                    const isEditing = editingId === item.id;

                    return (
                      <li
                        key={item.id}
                        className="group relative flex items-center"
                      >
                        {isEditing ? (
                          <div className="w-full flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-teal-600">
                            <input
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitRename(item.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              aria-label="Rename conversation"
                              className="flex-1 min-w-0 bg-transparent text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(item.id)}
                              aria-label="Save title"
                              className="p-1 text-teal-700 dark:text-teal-400"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelect(item.id)}
                              className={`w-full min-h-[40px] flex items-center justify-between gap-2 pl-2.5 pr-20 py-2 rounded-lg text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                                isActive
                                  ? "bg-white dark:bg-zinc-800/90 text-zinc-900 dark:text-zinc-50 font-medium border border-zinc-200/90 dark:border-zinc-700/70"
                                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/40 hover:text-zinc-900 dark:hover:text-zinc-200 border border-transparent"
                              }`}
                            >
                              <span className="truncate">{item.title}</span>
                            </button>

                            <div className="absolute right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onTogglePin(item.id);
                                }}
                                aria-label={
                                  item.pinned
                                    ? `Unpin ${item.title}`
                                    : `Pin ${item.title}`
                                }
                                title={item.pinned ? "Unpin" : "Pin"}
                                className="inline-flex items-center justify-center w-6 h-6 rounded-md text-zinc-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70"
                              >
                                {item.pinned ? (
                                  <PinOff className="w-3 h-3" />
                                ) : (
                                  <Pin className="w-3 h-3" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(item.id);
                                  setEditingTitle(item.title);
                                }}
                                aria-label={`Rename ${item.title}`}
                                title="Rename"
                                className="inline-flex items-center justify-center w-6 h-6 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDelete(item.id);
                                }}
                                aria-label={`Delete ${item.title}`}
                                title="Delete"
                                className="inline-flex items-center justify-center w-6 h-6 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1 shrink-0">
          <button
            type="button"
            onClick={onOpenPodcast}
            className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <Radio className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <span>Audio Briefing Studio</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <SlidersHorizontal className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
            <span>Voice &amp; Instructions</span>
          </button>

          {nonEmptyCount > 0 && (
            <div className="flex items-center justify-between">
              {confirmClear ? (
                <div className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-zinc-200/60 dark:bg-zinc-800/70 text-xs">
                  <span className="text-zinc-700 dark:text-zinc-300">
                    Clear all threads?
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                      }}
                      className="px-2 py-1 rounded text-red-600 dark:text-red-400 font-medium hover:bg-red-500/10"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-1 rounded text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/50 dark:hover:bg-zinc-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Clear history</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full min-h-[38px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Sun className="w-4 h-4 text-zinc-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-500" />
              )}
              <span>{isDark ? "Light appearance" : "Dark appearance"}</span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};
