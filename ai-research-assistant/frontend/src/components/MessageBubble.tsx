import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { FileText, User, Sparkles } from "lucide-react";
import type { ChatMessage } from "@/types";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
}

export function MessageBubble({ message, isStreaming }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex gap-3 px-4 py-5 animate-fade-in",
        isUser ? "bg-transparent" : "bg-surface/40"
      )}
    >
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-surface-border text-base-50" : "bg-accent text-base-600"
        )}
      >
        {isUser ? <User size={16} /> : <Sparkles size={16} />}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "markdown-body text-[15px] text-base-50",
            isStreaming && !message.content && "text-base-100/40"
          )}
        >
          {message.content ? (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || "");
                  return match ? (
                    <SyntaxHighlighter
                      style={oneDark as Record<string, React.CSSProperties>}
                      language={match[1]}
                      PreTag="div"
                    >
                      {String(children).replace(/\n$/, "")}
                    </SyntaxHighlighter>
                  ) : (
                    <code className={className} {...props}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          ) : (
            isStreaming && "Thinking…"
          )}
          {isStreaming && message.content && <span className="typing-cursor" />}
        </div>

        {message.sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.sources.map((source, idx) => (
              <div
                key={`${source.document_id}-${idx}`}
                className="flex items-center gap-1.5 rounded-md border border-surface-border bg-surface px-2.5 py-1 text-xs text-base-100/70"
                title={source.chunk_text}
              >
                <FileText size={12} className="text-accent" />
                <span className="max-w-[160px] truncate">{source.file_name}</span>
                {source.page_number !== null && (
                  <span className="text-base-100/40">· p.{source.page_number}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
