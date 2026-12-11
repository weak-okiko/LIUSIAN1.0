import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, PanelRightOpen } from "lucide-react";
import type { CanvasArtifact } from "../types";

interface MarkdownRendererProps {
  content: string;
  onOpenCanvas?: (artifact: CanvasArtifact) => void;
}

const CodeBlock: React.FC<{
  language?: string;
  value: string;
  onOpenCanvas?: (artifact: CanvasArtifact) => void;
}> = ({ language, value, onOpenCanvas }) => {
  const [copied, setCopied] = useState(false);

  const normalized = (language || "").toLowerCase();
  const isHtml = normalized === "html" || normalized === "htm";
  const isSvg = normalized === "svg" || (normalized === "xml" && value.trim().startsWith("<svg"));
  const canOpenCanvas =
    Boolean(onOpenCanvas) &&
    (isHtml || isSvg || value.split("\n").length >= 8);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard access denied
    }
  };

  const handleCanvas = () => {
    if (!onOpenCanvas) return;
    onOpenCanvas({
      title: isHtml
        ? "HTML Preview"
        : isSvg
          ? "SVG Graphic"
          : `${normalized || "Code"} Snippet`,
      language: isHtml ? "html" : isSvg ? "svg" : "code",
      rawLanguage: normalized || "text",
      code: value,
    });
  };

  return (
    <div className="my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/90 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-400">
        <span className="font-mono lowercase tracking-tight">
          {language || "code"}
        </span>
        <div className="flex items-center gap-1">
          {canOpenCanvas && (
            <button
              type="button"
              onClick={handleCanvas}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-700/10 dark:hover:bg-teal-400/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <PanelRightOpen className="w-3.5 h-3.5" />
              <span>{isHtml || isSvg ? "Preview" : "Canvas"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="Copy code"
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
        </div>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono text-zinc-800 dark:text-zinc-200">
        <code>{value}</code>
      </pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  onOpenCanvas,
}) => {
  return (
    <div className="text-[15px] leading-[1.68] text-zinc-800 dark:text-zinc-200 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mt-6 mb-3 first:mt-0 text-balance">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mt-5 mb-2.5 first:mt-0 text-balance">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 mt-4 mb-2 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-3.5 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-4 pl-5 list-disc space-y-1.5 marker:text-zinc-400 dark:marker:text-zinc-500">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-4 pl-5 list-decimal space-y-1.5 marker:text-zinc-500 dark:marker:text-zinc-400 marker:font-mono marker:text-xs">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-4 px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-zinc-700 dark:text-zinc-300">
              {children}
            </blockquote>
          ),
          hr: () => (
            <hr className="my-5 border-zinc-200 dark:border-zinc-800" />
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 dark:text-teal-400 underline decoration-teal-700/30 dark:decoration-teal-400/30 underline-offset-2 hover:decoration-teal-700 dark:hover:decoration-teal-400 transition-colors"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left border-collapse text-sm tabular-nums">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-zinc-100/80 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 text-xs font-semibold tracking-tight">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-t border-zinc-200/80 dark:border-zinc-800/80 text-zinc-700 dark:text-zinc-300">
              {children}
            </td>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || "");
            const rawText = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || rawText.includes("\n");

            if (isBlock) {
              return (
                <CodeBlock
                  language={match?.[1]}
                  value={rawText}
                  onOpenCanvas={onOpenCanvas}
                />
              );
            }

            return (
              <code
                {...props}
                className="px-1.5 py-0.5 rounded-md font-mono text-[13px] bg-zinc-100 dark:bg-zinc-800/90 text-zinc-800 dark:text-zinc-200 border border-zinc-200/70 dark:border-zinc-700/60"
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
