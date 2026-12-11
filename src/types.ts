export type ThinkingMode = "LOW" | "MEDIUM" | "HIGH";

export type PersonaMode = "general" | "analyst" | "engineer" | "editor";

export type TtsVoice = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export interface MessageAttachment {
  id: string;
  kind: "image" | "pdf" | "text";
  name: string;
  mimeType: string;
  size: number;
  data?: string; // base64 for image/pdf
  textContent?: string; // decoded text for text/code/csv files
  previewUrl?: string; // data URL for image preview
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  createdAt: number;
  attachments?: MessageAttachment[];
  sources?: GroundingSource[];
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  persona: PersonaMode;
  thinkingMode: ThinkingMode;
  useSearch: boolean;
  useUrlContext?: boolean;
  customInstruction?: string;
  messages: ChatMessage[];
}

export interface SavedPrompt {
  id: string;
  title: string;
  content: string;
}

export interface CanvasArtifact {
  title: string;
  language: "html" | "svg" | "code";
  rawLanguage: string;
  code: string;
}
