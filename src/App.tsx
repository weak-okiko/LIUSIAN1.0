import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Command,
  Download,
  FileJson,
  Menu,
  PanelLeftOpen,
  Radio,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CanvasPanel } from "./components/CanvasPanel";
import { CommandPalette } from "./components/CommandPalette";
import { Composer } from "./components/Composer";
import { LiusianMark } from "./components/LiusianMark";
import { MessageItem } from "./components/MessageItem";
import { PodcastModal } from "./components/PodcastModal";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { WelcomeView } from "./components/WelcomeView";
import type {
  CanvasArtifact,
  ChatMessage,
  Conversation,
  GroundingSource,
  MessageAttachment,
  PersonaMode,
  SavedPrompt,
  ThinkingMode,
  TtsVoice,
} from "./types";

const STORAGE_KEY = "liusian_conversations_v1";
const THEME_KEY = "liusian_theme_v1";
const VOICE_KEY = "liusian_voice_v1";
const GLOBAL_INST_KEY = "liusian_global_instruction_v1";
const PROMPTS_KEY = "liusian_prompts_v1";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_BYTES = 512 * 1024;

const DEFAULT_PROMPTS: SavedPrompt[] = [
  {
    id: "p-arch",
    title: "Architecture & trade-off review",
    content:
      "Review the following design or proposal. Highlight structural risks, scaling bottlenecks, simpler alternatives, and concrete next steps:\n\n",
  },
  {
    id: "p-exec",
    title: "Concise executive summary",
    content:
      "Distill this into: 1) Core thesis in 2 sentences, 2) Three supporting facts, 3) Key risks or unknowns:\n\n",
  },
  {
    id: "p-debug",
    title: "Root-cause debugging",
    content:
      "Diagnose this issue methodically. State the most likely root cause, explain why it occurs, and provide a minimal verified fix:\n\n",
  },
  {
    id: "p-canvas",
    title: "Interactive HTML widget",
    content:
      "Build a self-contained single-file interactive prototype inside a ```html code block with clean typography and responsive layout for:\n\n",
  },
];

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyConversation(): Conversation {
  const now = Date.now();
  return {
    id: createId(),
    title: "New conversation",
    createdAt: now,
    updatedAt: now,
    pinned: false,
    persona: "general",
    thinkingMode: "MEDIUM",
    useSearch: false,
    useUrlContext: false,
    customInstruction: "",
    messages: [],
  };
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createEmptyConversation()];
    const parsed = JSON.parse(raw) as Conversation[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createEmptyConversation()];
    }
    return parsed;
  } catch {
    return [createEmptyConversation()];
  }
}

function loadTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  } catch {
    return false;
  }
}

function loadSavedPrompts(): SavedPrompt[] {
  try {
    const raw = localStorage.getItem(PROMPTS_KEY);
    if (!raw) return DEFAULT_PROMPTS;
    const parsed = JSON.parse(raw) as SavedPrompt[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PROMPTS;
  } catch {
    return DEFAULT_PROMPTS;
  }
}

function fileToBase64(file: File): Promise<{ data: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const commaIndex = result.indexOf(",");
      const data = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      resolve({ data, previewUrl: result });
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

function isTextLikeFile(file: File): boolean {
  if (file.type.startsWith("text/")) return true;
  if (
    file.type === "application/json" ||
    file.type === "application/xml" ||
    file.type === "application/javascript"
  ) {
    return true;
  }
  return /\.(txt|md|csv|json|ts|tsx|js|jsx|py|html|htm|css|sql|xml|yaml|yml|sh|rs|go|java)$/i.test(
    file.name
  );
}

const THINKING_OPTIONS: { value: ThinkingMode; label: string }[] = [
  { value: "LOW", label: "Fast" },
  { value: "MEDIUM", label: "Balanced" },
  { value: "HIGH", label: "Deep" },
];

export default function App() {
  const [conversations, setConversations] =
    useState<Conversation[]>(loadConversations);
  const [activeId, setActiveId] = useState<string>(
    () => conversations[0]?.id || ""
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [isDark, setIsDark] = useState<boolean>(loadTheme);

  const [ttsVoice, setTtsVoice] = useState<TtsVoice>(() => {
    try {
      const v = localStorage.getItem(VOICE_KEY) as TtsVoice | null;
      return v || "Kore";
    } catch {
      return "Kore";
    }
  });
  const [globalInstruction, setGlobalInstruction] = useState<string>(() => {
    try {
      return localStorage.getItem(GLOBAL_INST_KEY) || "";
    } catch {
      return "";
    }
  });
  const [savedPrompts, setSavedPrompts] =
    useState<SavedPrompt[]>(loadSavedPrompts);

  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [streamingConvId, setStreamingConvId] = useState<string | null>(null);

  const [canvasArtifact, setCanvasArtifact] = useState<CanvasArtifact | null>(
    null
  );
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [podcastOpen, setPodcastOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    "preferences" | "prompts" | null
  >(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeId) ||
      conversations[0] ||
      createEmptyConversation()
    );
  }, [conversations, activeId]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_KEY, ttsVoice);
    } catch {
      // Ignore
    }
  }, [ttsVoice]);

  useEffect(() => {
    try {
      localStorage.setItem(GLOBAL_INST_KEY, globalInstruction);
    } catch {
      // Ignore
    }
  }, [globalInstruction]);

  useEffect(() => {
    try {
      localStorage.setItem(PROMPTS_KEY, JSON.stringify(savedPrompts));
    } catch {
      // Ignore
    }
  }, [savedPrompts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      try {
        const compact = conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({
            ...m,
            attachments: m.attachments?.map((a) => ({
              ...a,
              data: undefined,
              previewUrl: undefined,
            })),
          })),
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // Ignore
      }
    }
  }, [conversations]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      scrollToBottom("auto");
    }
  }, [activeConversation.messages, scrollToBottom]);

  const updateConversation = useCallback(
    (id: string, updater: (conv: Conversation) => Conversation) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? updater(c) : c))
      );
    },
    []
  );

  const handleNewChat = useCallback(() => {
    if (streamingConvId) return;
    const existingEmpty = conversations.find((c) => c.messages.length === 0);
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
    } else {
      const next = createEmptyConversation();
      setConversations((prev) => [next, ...prev]);
      setActiveId(next.id);
    }
    setDraft("");
    setAttachments([]);
    setNotice(null);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, [conversations, streamingConvId]);

  const handleSelectConversation = useCallback((id: string) => {
    setActiveId(id);
    setNotice(null);
    shouldAutoScrollRef.current = true;
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, []);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (streamingConvId === id) {
        abortRef.current?.abort();
        setStreamingConvId(null);
      }
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyConversation();
          setActiveId(fresh.id);
          return [fresh];
        }
        if (id === activeId) {
          setActiveId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeId, streamingConvId]
  );

  const handleTogglePin = useCallback(
    (id: string) => {
      updateConversation(id, (c) => ({ ...c, pinned: !c.pinned }));
    },
    [updateConversation]
  );

  const handleRenameConversation = useCallback(
    (id: string, title: string) => {
      updateConversation(id, (c) => ({ ...c, title }));
    },
    [updateConversation]
  );

  const handleClearAll = useCallback(() => {
    abortRef.current?.abort();
    setStreamingConvId(null);
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveId(fresh.id);
    setDraft("");
    setAttachments([]);
    setNotice(null);
    setCanvasArtifact(null);
  }, []);

  const handleAddAttachments = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const added: MessageAttachment[] = [];
    let skippedMessage: string | null = null;

    for (const file of fileArray) {
      if (file.type.startsWith("image/")) {
        if (file.size > MAX_IMAGE_BYTES) {
          skippedMessage = `"${file.name}" exceeds the 5 MB image limit.`;
          continue;
        }
        try {
          const { data, previewUrl } = await fileToBase64(file);
          added.push({
            id: createId(),
            kind: "image",
            name: file.name,
            mimeType: file.type,
            size: file.size,
            data,
            previewUrl,
          });
        } catch {
          skippedMessage = `Could not read "${file.name}".`;
        }
      } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        if (file.size > MAX_PDF_BYTES) {
          skippedMessage = `"${file.name}" exceeds the 8 MB PDF limit.`;
          continue;
        }
        try {
          const { data } = await fileToBase64(file);
          added.push({
            id: createId(),
            kind: "pdf",
            name: file.name,
            mimeType: "application/pdf",
            size: file.size,
            data,
          });
        } catch {
          skippedMessage = `Could not read "${file.name}".`;
        }
      } else if (isTextLikeFile(file)) {
        if (file.size > MAX_TEXT_BYTES) {
          skippedMessage = `"${file.name}" exceeds the 512 KB text file limit.`;
          continue;
        }
        try {
          const textContent = await file.text();
          added.push({
            id: createId(),
            kind: "text",
            name: file.name,
            mimeType: file.type || "text/plain",
            size: file.size,
            textContent,
          });
        } catch {
          skippedMessage = `Could not read "${file.name}".`;
        }
      } else {
        skippedMessage = `Unsupported file type for "${file.name}". Use images, PDFs, code/text, or audio.`;
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 5));
    }
    setNotice(skippedMessage);
  }, []);

  const fetchAutoTitle = useCallback(
    async (convId: string, firstPrompt: string) => {
      try {
        const res = await fetch("/api/title", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: firstPrompt }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { title?: string };
        if (json.title && json.title.trim().length > 0) {
          updateConversation(convId, (c) => ({
            ...c,
            title: json.title!.trim(),
          }));
        }
      } catch {
        // Keep fallback title
      }
    },
    [updateConversation]
  );

  const streamResponse = useCallback(
    async (
      convId: string,
      historyMessages: ChatMessage[],
      assistantMessageId: string,
      thinkingMode: ThinkingMode,
      useSearch: boolean,
      useUrlContext: boolean,
      persona: PersonaMode,
      threadCustomInstruction: string | undefined,
      isFirstTurn: boolean,
      firstUserText: string
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingConvId(convId);
      shouldAutoScrollRef.current = true;

      const combinedCustomInstruction = [
        globalInstruction.trim(),
        (threadCustomInstruction || "").trim(),
      ]
        .filter(Boolean)
        .join("\n\n");

      try {
        const payloadMessages = historyMessages.map((m) => ({
          role: m.role,
          text: m.text,
          attachments: m.attachments?.map((a) => ({
            kind: a.kind,
            mimeType: a.mimeType,
            name: a.name,
            data: a.data,
            textContent: a.textContent,
          })),
        }));

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: payloadMessages,
            thinkingLevel: thinkingMode,
            useSearch,
            useUrlContext,
            persona,
            customInstruction: combinedCustomInstruction,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errMsg = `Request failed (${response.status}).`;
          try {
            const data = (await response.json()) as { error?: string };
            if (data.error) errMsg = data.error;
          } catch {
            // Use fallback message
          }
          throw new Error(errMsg);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("Streaming is unavailable in this browser.");
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const rawEvent of events) {
            const line = rawEvent
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;

            const jsonStr = line.slice(6);
            let parsed: {
              type: string;
              text?: string;
              sources?: GroundingSource[];
              message?: string;
            };
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (parsed.type === "chunk" && parsed.text) {
              const chunkText = parsed.text;
              updateConversation(convId, (conv) => ({
                ...conv,
                updatedAt: Date.now(),
                messages: conv.messages.map((m) =>
                  m.id === assistantMessageId
                    ? { ...m, text: m.text + chunkText }
                    : m
                ),
              }));
            } else if (parsed.type === "sources" && parsed.sources) {
              const sources = parsed.sources;
              updateConversation(convId, (conv) => ({
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === assistantMessageId ? { ...m, sources } : m
                ),
              }));
            } else if (parsed.type === "error") {
              throw new Error(
                parsed.message || "Failed to generate a response."
              );
            }
          }
        }

        if (isFirstTurn && firstUserText.trim().length > 0) {
          void fetchAutoTitle(convId, firstUserText);
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "An unexpected network error occurred.";
        updateConversation(convId, (conv) => ({
          ...conv,
          updatedAt: Date.now(),
          messages: conv.messages.map((m) =>
            m.id === assistantMessageId
              ? {
                  ...m,
                  text: m.text ? `${m.text}\n\n${message}` : message,
                  isError: !m.text,
                }
              : m
          ),
        }));
      } finally {
        setStreamingConvId(null);
        abortRef.current = null;
      }
    },
    [fetchAutoTitle, globalInstruction, updateConversation]
  );

  const sendMessage = useCallback(
    async (
      customPrompt?: string,
      overridePersona?: PersonaMode,
      overrideSearch?: boolean
    ) => {
      if (streamingConvId) return;

      const text = (customPrompt !== undefined ? customPrompt : draft).trim();
      const activeAttachments =
        customPrompt !== undefined ? [] : attachments;

      if (!text && activeAttachments.length === 0) return;

      const conv = activeConversation;
      const persona = overridePersona ?? conv.persona;
      const useSearch =
        overrideSearch !== undefined ? overrideSearch : conv.useSearch;
      const useUrlContext = Boolean(conv.useUrlContext);
      const isFirstTurn = conv.messages.length === 0;

      const userMessage: ChatMessage = {
        id: createId(),
        role: "user",
        text,
        createdAt: Date.now(),
        attachments: activeAttachments.length > 0 ? activeAttachments : undefined,
      };

      const assistantMessage: ChatMessage = {
        id: createId(),
        role: "model",
        text: "",
        createdAt: Date.now(),
      };

      const fallbackTitle =
        text.slice(0, 42) + (text.length > 42 ? "..." : "") ||
        activeAttachments[0]?.name ||
        "Attachment analysis";

      const nextHistory = [...conv.messages, userMessage];

      updateConversation(conv.id, (c) => ({
        ...c,
        title: isFirstTurn ? fallbackTitle : c.title,
        persona,
        useSearch,
        updatedAt: Date.now(),
        messages: [...nextHistory, assistantMessage],
      }));

      if (customPrompt === undefined) {
        setDraft("");
        setAttachments([]);
      }
      setNotice(null);

      await streamResponse(
        conv.id,
        nextHistory,
        assistantMessage.id,
        conv.thinkingMode,
        useSearch,
        useUrlContext,
        persona,
        conv.customInstruction,
        isFirstTurn,
        text
      );
    },
    [
      activeConversation,
      attachments,
      draft,
      streamResponse,
      streamingConvId,
      updateConversation,
    ]
  );

  const handleEditUserMessage = useCallback(
    async (messageId: string, newText: string) => {
      if (streamingConvId) return;
      const conv = activeConversation;
      const idx = conv.messages.findIndex((m) => m.id === messageId);
      if (idx < 0) return;

      const editedMessage: ChatMessage = {
        ...conv.messages[idx],
        text: newText,
        createdAt: Date.now(),
      };
      const truncatedHistory = [...conv.messages.slice(0, idx), editedMessage];
      const freshAssistant: ChatMessage = {
        id: createId(),
        role: "model",
        text: "",
        createdAt: Date.now(),
      };

      updateConversation(conv.id, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...truncatedHistory, freshAssistant],
      }));

      await streamResponse(
        conv.id,
        truncatedHistory,
        freshAssistant.id,
        conv.thinkingMode,
        conv.useSearch,
        Boolean(conv.useUrlContext),
        conv.persona,
        conv.customInstruction,
        false,
        ""
      );
    },
    [activeConversation, streamResponse, streamingConvId, updateConversation]
  );

  const handleRegenerate = useCallback(async () => {
    if (streamingConvId) return;
    const conv = activeConversation;
    if (conv.messages.length < 2) return;

    const lastMsg = conv.messages[conv.messages.length - 1];
    if (lastMsg.role !== "model") return;

    const historyWithoutLast = conv.messages.slice(0, -1);
    const freshAssistant: ChatMessage = {
      id: createId(),
      role: "model",
      text: "",
      createdAt: Date.now(),
    };

    updateConversation(conv.id, (c) => ({
      ...c,
      updatedAt: Date.now(),
      messages: [...historyWithoutLast, freshAssistant],
    }));

    await streamResponse(
      conv.id,
      historyWithoutLast,
      freshAssistant.id,
      conv.thinkingMode,
      conv.useSearch,
      Boolean(conv.useUrlContext),
      conv.persona,
      conv.customInstruction,
      false,
      ""
    );
  }, [activeConversation, streamResponse, streamingConvId, updateConversation]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setStreamingConvId(null);
  }, []);

  const handleExportMarkdown = useCallback(() => {
    const conv = activeConversation;
    if (conv.messages.length === 0) return;

    const lines = [
      `# ${conv.title}`,
      "",
      ...conv.messages.flatMap((m) => [
        `## ${m.role === "user" ? "User" : "LIUSIAN"}`,
        "",
        m.text,
        ...(m.sources && m.sources.length > 0
          ? [
              "",
              "**Sources:**",
              ...m.sources.map((s) => `- [${s.title}](${s.uri})`),
            ]
          : []),
        "",
      ]),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const slug = conv.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    anchor.download = `${slug || "liusian-chat"}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    setActionsMenuOpen(false);
  }, [activeConversation]);

  const handleExportJson = useCallback(() => {
    const conv = activeConversation;
    if (conv.messages.length === 0) return;

    const clean = {
      ...conv,
      messages: conv.messages.map((m) => ({
        role: m.role,
        text: m.text,
        createdAt: m.createdAt,
        sources: m.sources,
      })),
    };

    const blob = new Blob([JSON.stringify(clean, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const slug = conv.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    anchor.download = `${slug || "liusian-chat"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setActionsMenuOpen(false);
  }, [activeConversation]);

  const podcastInitialText = useMemo(() => {
    if (activeConversation.messages.length === 0) return "";
    return activeConversation.messages
      .filter((m) => !m.isError && m.text.trim().length > 0)
      .slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "LIUSIAN"}: ${m.text}`)
      .join("\n\n");
  }, [activeConversation.messages]);

  const isStreamingActive = streamingConvId === activeConversation.id;

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#F7F7F5] dark:bg-[#111110] text-zinc-900 dark:text-zinc-100">
      <Sidebar
        conversations={conversations}
        activeId={activeConversation.id}
        isOpen={sidebarOpen}
        isDark={isDark}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConversation}
        onTogglePin={handleTogglePin}
        onRename={handleRenameConversation}
        onClearAll={handleClearAll}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenSettings={() => setSettingsTab("preferences")}
        onOpenPodcast={() => setPodcastOpen(true)}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar Contract: Zone 1 (Context/Brand) — Zone 2 (Mode Segmented Control) — Zone 3 (1 Primary Action Menu) */}
        <header className="h-[60px] px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-[#F7F7F5]/90 dark:bg-[#111110]/90 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <PanelLeftOpen className="w-4 h-4 hidden lg:block" />
                <Menu className="w-4 h-4 lg:hidden" />
              </button>
            )}

            {!sidebarOpen && (
              <button
                type="button"
                onClick={handleNewChat}
                className="hidden sm:inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0"
              >
                <LiusianMark size={20} />
                <span>LIUSIAN</span>
              </button>
            )}

            {!sidebarOpen && activeConversation.messages.length > 0 && (
              <span
                className="hidden sm:inline text-zinc-300 dark:text-zinc-700"
                aria-hidden="true"
              >
                /
              </span>
            )}

            <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-[160px] sm:max-w-[300px]">
              {activeConversation.messages.length > 0
                ? activeConversation.title
                : sidebarOpen
                  ? "New conversation"
                  : ""}
            </h2>
          </div>

          <div
            role="group"
            aria-label="Reasoning depth"
            className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/80 shrink-0"
          >
            {THINKING_OPTIONS.map((opt) => {
              const active = activeConversation.thinkingMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    updateConversation(activeConversation.id, (c) => ({
                      ...c,
                      thinkingMode: opt.value,
                    }))
                  }
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    active
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div ref={menuRef} className="relative flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActionsMenuOpen((v) => !v)}
              aria-expanded={actionsMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <span>Workspace</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {actionsMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-56 rounded-xl bg-white dark:bg-[#181817] border border-zinc-200 dark:border-zinc-800 shadow-lg p-1.5 z-30 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    setPodcastOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Radio className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>Audio Briefing Studio</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    setSettingsTab("preferences");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Voice &amp; Instructions</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    setCommandPaletteOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2.5">
                    <Command className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Command palette</span>
                  </span>
                  <kbd className="font-mono text-[10px] text-zinc-400">⌘K</kbd>
                </button>

                {activeConversation.messages.length > 0 && (
                  <>
                    <div className="my-1 border-t border-zinc-200/80 dark:border-zinc-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportMarkdown}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Download className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Export Markdown (.md)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportJson}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <FileJson className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Export JSON (.json)</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </header>

        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto flex flex-col"
        >
          {activeConversation.messages.length === 0 ? (
            <WelcomeView
              onSelectStarter={(prompt, persona, useSearch) =>
                void sendMessage(prompt, persona, useSearch)
              }
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenPodcast={() => setPodcastOpen(true)}
            />
          ) : (
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8 flex-1">
              {activeConversation.messages.map((msg, index) => {
                const isLast = index === activeConversation.messages.length - 1;
                return (
                  <MessageItem
                    key={msg.id}
                    message={msg}
                    ttsVoice={ttsVoice}
                    isStreaming={
                      isStreamingActive && isLast && msg.role === "model"
                    }
                    isLastAssistant={isLast && msg.role === "model"}
                    onRegenerate={handleRegenerate}
                    onEditUserMessage={handleEditUserMessage}
                    onOpenCanvas={(artifact) => setCanvasArtifact(artifact)}
                  />
                );
              })}
            </div>
          )}
        </main>

        {notice && (
          <div className="px-4 sm:px-6 pb-1 shrink-0">
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 rounded hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <Composer
          value={draft}
          attachments={attachments}
          useSearch={activeConversation.useSearch}
          useUrlContext={Boolean(activeConversation.useUrlContext)}
          persona={activeConversation.persona}
          isStreaming={isStreamingActive}
          onChange={setDraft}
          onAddAttachments={handleAddAttachments}
          onRemoveAttachment={(id) =>
            setAttachments((prev) => prev.filter((a) => a.id !== id))
          }
          onToggleSearch={() =>
            updateConversation(activeConversation.id, (c) => ({
              ...c,
              useSearch: !c.useSearch,
            }))
          }
          onToggleUrlContext={() =>
            updateConversation(activeConversation.id, (c) => ({
              ...c,
              useUrlContext: !c.useUrlContext,
            }))
          }
          onChangePersona={(persona) =>
            updateConversation(activeConversation.id, (c) => ({
              ...c,
              persona,
            }))
          }
          onOpenPrompts={() => setSettingsTab("prompts")}
          onSend={() => void sendMessage()}
          onStop={handleStop}
          onNotice={setNotice}
        />
      </div>

      {canvasArtifact && (
        <CanvasPanel
          artifact={canvasArtifact}
          onClose={() => setCanvasArtifact(null)}
        />
      )}

      {commandPaletteOpen && (
        <CommandPalette
          conversations={conversations}
          isDark={isDark}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenSettings={() => setSettingsTab("preferences")}
          onOpenPrompts={() => setSettingsTab("prompts")}
          onOpenPodcast={() => setPodcastOpen(true)}
          onClose={() => setCommandPaletteOpen(false)}
        />
      )}

      {podcastOpen && (
        <PodcastModal
          initialText={podcastInitialText}
          onClose={() => setPodcastOpen(false)}
        />
      )}

      {settingsTab && (
        <SettingsModal
          initialTab={settingsTab}
          ttsVoice={ttsVoice}
          globalInstruction={globalInstruction}
          threadInstruction={activeConversation.customInstruction || ""}
          savedPrompts={savedPrompts}
          onChangeVoice={setTtsVoice}
          onSaveInstructions={(globalText, threadText) => {
            setGlobalInstruction(globalText);
            updateConversation(activeConversation.id, (c) => ({
              ...c,
              customInstruction: threadText,
            }));
          }}
          onAddPrompt={(title, content) =>
            setSavedPrompts((prev) => [
              { id: createId(), title, content },
              ...prev,
            ])
          }
          onDeletePrompt={(id) =>
            setSavedPrompts((prev) => prev.filter((p) => p.id !== id))
          }
          onInsertPrompt={(content) => setDraft(content)}
          onClose={() => setSettingsTab(null)}
        />
      )}
    </div>
  );
}
