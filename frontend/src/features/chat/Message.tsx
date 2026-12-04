import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Disclosure } from "../../components/ui/disclosure";
import { InlineError } from "../../components/ui/inline-error";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";
import type { Source } from "../../lib/api/schemas";
import type { ChatMessage } from "../../lib/session";

interface MessageProps {
  message: ChatMessage;
  failed?: string;
  onRetry?: () => void;
}

function inlineContent(text: string, sources: Source[], onCitation: (index: number) => void, keyPrefix: string): ReactNode[] {
  const pattern = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\[(\d+)\]/g;
  const output: ReactNode[] = [];
  let cursor = 0;
  let match = pattern.exec(text);
  while (match) {
    const token = match[0];
    const index = match.index;
    if (index > cursor) output.push(text.slice(cursor, index));
    if (match[1] !== undefined) {
      output.push(<code key={keyPrefix.concat(String(index))} className="rounded bg-bg-muted px-1 py-0.5 font-mono text-[0.9em]">{match[1]}</code>);
    } else if (match[2] !== undefined && match[3] !== undefined) {
      let safeUrl: string | null = null;
      try {
        const url = new URL(match[3]);
        if (url.protocol === "http:" || url.protocol === "https:") safeUrl = url.href;
      } catch {
        safeUrl = null;
      }
      output.push(safeUrl
        ? <a key={keyPrefix.concat(String(index))} href={safeUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">{match[2]}</a>
        : token);
    } else if (match[4] !== undefined) {
      const sourceIndex = Number(match[4]) - 1;
      if (sourceIndex >= 0 && sourceIndex < sources.length) {
        output.push(
          <button key={keyPrefix.concat(String(index))} type="button" onClick={() => { onCitation(sourceIndex); }} className="mx-0.5 align-super rounded border border-border px-1 text-caption text-accent hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]" aria-label={`Go to source ${String(sourceIndex + 1)}`}>
            [{String(sourceIndex + 1)}]
          </button>,
        );
      } else {
        output.push(token);
      }
    }
    cursor = index + token.length;
    match = pattern.exec(text);
  }
  if (cursor < text.length) output.push(text.slice(cursor));
  return output;
}

function MarkdownText({ content, sources, onCitation }: { content: string; sources: Source[]; onCitation: (index: number) => void }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }
    const listMatch = /^\s*(?:[-*]|\d+\.)\s+(.+)$/.exec(line);
    if (listMatch) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (index < lines.length) {
        const item = /^\s*(?:[-*]|\d+\.)\s+(.+)$/.exec(lines[index] ?? "");
        if (!item || /^\s*\d+\./.test(lines[index] ?? "") !== ordered) break;
        items.push(item[1] ?? "");
        index += 1;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={`list-${String(index)}`} className={ordered ? "list-decimal pl-6" : "list-disc pl-6"}>
          {items.map((item, itemIndex) => <li key={itemIndex}>{inlineContent(item, sources, onCitation, `li-${String(index)}-${String(itemIndex)}`)}</li>)}
        </List>,
      );
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && (lines[index] ?? "").trim() && !/^\s*(?:[-*]|\d+\.)\s+/.test(lines[index] ?? "")) {
      paragraph.push((lines[index] ?? "").trim());
      index += 1;
    }
    blocks.push(<p key={`p-${String(index)}`}>{inlineContent(paragraph.join(" "), sources, onCitation, `p-${String(index)}`)}</p>);
  }
  return <div className="grid gap-3 whitespace-pre-wrap break-words">{blocks}</div>;
}

export function Message({ message, failed, onRetry }: MessageProps) {
  const prefersReducedMotion = useReducedMotion() === true;
  const sources = message.sources ?? [];
  const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(message.createdAt));
  const [sourceOpen, setSourceOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<number | null>(null);

  const goToSource = (index: number): void => {
    setSourceOpen(true);
    window.setTimeout(() => {
      const row = document.getElementById(`source-${message.id}-${String(index)}`);
      const reducedMotion = typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
      setHighlighted(index);
      window.setTimeout(() => { setHighlighted(null); }, 1200);
    }, 80);
  };

  const isUser = message.role === "user";
  return (
    <motion.article
      initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.01 : 0.16, ease: [0.2, 0, 0, 1] }}
      className={`group grid gap-2 ${isUser ? "justify-items-end" : "justify-items-start"}`}
      data-message-id={message.id}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={`max-w-[68ch] rounded-card ${isUser ? "bg-bg-muted px-4 py-3" : "px-1 py-2"}`}>
            {isUser ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : (
              <MarkdownText content={message.content} sources={sources} onCitation={goToSource} />
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent>{timestamp}</TooltipContent>
      </Tooltip>
      {!isUser && sources.length > 0 ? (
        <div className="mt-1">
          <Disclosure label={`Sources (${String(sources.length)})`} open={sourceOpen} onOpenChange={setSourceOpen}>
            <ul className="grid gap-1 border-l border-border pl-3">
              {sources.map((source, index) => (
                <li key={`${source.document_id}-${String(source.chunk_index)}`} id={`source-${message.id}-${String(index)}`} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control px-2 py-2 text-small ${highlighted === index ? "source-highlight bg-bg-muted" : ""}`}>
                  <span className="min-w-0 flex-1 truncate" title={source.filename}>{source.filename}</span>
                  <span className="text-text-muted">Chunk {String(source.chunk_index + 1)}</span>
                  <span className="tabular-nums text-text-muted">{String(Math.round(Math.max(0, Math.min(1, source.score)) * 100))}%</span>
                </li>
              ))}
            </ul>
          </Disclosure>
        </div>
      ) : null}
      {failed ? (
        <div className="w-full max-w-[68ch]">
          <InlineError message={failed} onRetry={onRetry} />
        </div>
      ) : null}
    </motion.article>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 py-2 text-small text-text-muted" role="status" aria-label="Assistant is responding">
      <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
      <span className="sr-only">Assistant is responding</span>
    </div>
  );
}
