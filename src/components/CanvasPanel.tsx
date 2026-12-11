import React, { useState } from "react";
import { Check, Code2, Copy, Download, Eye, X } from "lucide-react";
import type { CanvasArtifact } from "../types";

interface CanvasPanelProps {
  artifact: CanvasArtifact;
  onClose: () => void;
}

export const CanvasPanel: React.FC<CanvasPanelProps> = ({
  artifact,
  onClose,
}) => {
  const canRenderPreview =
    artifact.language === "html" || artifact.language === "svg";
  const [tab, setTab] = useState<"preview" | "code">(
    canRenderPreview ? "preview" : "code"
  );
  const [copied, setCopied] = useState(false);

  const previewHtml =
    artifact.language === "svg"
      ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fafaf9;">${artifact.code}</body></html>`
      : artifact.code;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownload = () => {
    const ext =
      artifact.language === "html"
        ? "html"
        : artifact.language === "svg"
          ? "svg"
          : artifact.rawLanguage || "txt";
    const mime =
      artifact.language === "html"
        ? "text/html;charset=utf-8"
        : artifact.language === "svg"
          ? "image/svg+xml;charset=utf-8"
          : "text/plain;charset=utf-8";
    const blob = new Blob([artifact.code], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `liusian-artifact.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      aria-label="Canvas artifact viewer"
      className="fixed inset-0 z-40 lg:static lg:z-auto w-full lg:w-[460px] xl:w-[540px] shrink-0 flex flex-col bg-white dark:bg-[#161615] border-l border-zinc-200 dark:border-zinc-800 h-full"
    >
      <div className="h-[60px] px-4 flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {artifact.title}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canRenderPreview && (
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 mr-1">
              <button
                type="button"
                onClick={() => setTab("preview")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  tab === "preview"
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("code")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  tab === "code"
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Code</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy artifact code"
            title="Copy code"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {copied ? (
              <Check className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download artifact"
            title="Download file"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close canvas"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-zinc-50 dark:bg-zinc-950">
        {tab === "preview" && canRenderPreview ? (
          <iframe
            title={artifact.title}
            srcDoc={previewHtml}
            sandbox="allow-scripts"
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <pre className="p-4 text-[13px] leading-relaxed font-mono text-zinc-800 dark:text-zinc-200 whitespace-pre overflow-x-auto">
            <code>{artifact.code}</code>
          </pre>
        )}
      </div>
    </aside>
  );
};
