import { useRef } from "react";
import {
  MessageSquarePlus,
  MessagesSquare,
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  FileStack,
} from "lucide-react";
import type { ChatSession, DocumentItem } from "@/types";
import { cn } from "@/lib/utils";

interface SidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  documents: DocumentItem[];
  onUploadFiles: (files: FileList) => void;
  onDeleteDocument: (id: string) => void;
  isUploading: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusIcon({ status }: { status: DocumentItem["status"] }) {
  switch (status) {
    case "completed":
      return <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />;
    case "failed":
      return <XCircle size={13} className="shrink-0 text-red-400" />;
    default:
      return <Loader2 size={13} className="shrink-0 animate-spin text-accent" />;
  }
}

export function Sidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  documents,
  onUploadFiles,
  onDeleteDocument,
  isUploading,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      // reset so the same file can be re-selected after deletion
      e.target.value = "";
    }
  };

  return (
    <aside className="flex h-full w-72 flex-col border-r border-surface-border bg-base-600">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-base-600 font-bold">
          R
        </div>
        <span className="text-sm font-semibold text-base-50">Research Assistant</span>
      </div>

      {/* New Chat */}
      <div className="px-3 pb-2">
        <button
          onClick={onNewChat}
          className="flex w-full items-center gap-2 rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-base-100 transition-colors hover:bg-surface-hover"
        >
          <MessageSquarePlus size={16} />
          New Chat
        </button>
      </div>

      {/* Chat Sessions */}
      <div className="flex-1 overflow-y-auto px-3">
        <p className="px-1 pb-2 text-xs font-medium uppercase tracking-wide text-base-100/40">
          Recent
        </p>
        <div className="flex flex-col gap-1">
          {sessions.length === 0 && (
            <p className="px-1 py-2 text-xs text-base-100/40">No conversations yet.</p>
          )}
          {sessions.map((session) => (
            <div key={session.id} className="group relative flex items-center">
              <button
                onClick={() => onSelectSession(session.id)}
                className={cn(
                  "flex flex-1 items-center gap-2 truncate rounded-lg px-3 py-2 text-left text-sm text-base-100/80 transition-colors hover:bg-surface-hover pr-7",
                  activeSessionId === session.id && "bg-surface-hover text-base-50"
                )}
              >
                <MessagesSquare size={14} className="shrink-0 opacity-60" />
                <span className="truncate">{session.title}</span>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDeleteSession(session.id); }}
                title="Delete chat"
                className="absolute right-1 rounded p-1 text-base-100/20 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Files Section (session-scoped) ── */}
      <div className="border-t border-surface-border">
        {/* Files header with upload button */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-base-100/40">
            <FileStack size={13} />
            <span>Files</span>
            {documents.length > 0 && (
              <span className="ml-1 rounded-full bg-surface px-1.5 py-0.5 text-[10px] text-base-100/60">
                {documents.length}
              </span>
            )}
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            title="Upload files to this chat"
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-colors",
              !isUploading
                ? "bg-accent text-base-600 hover:bg-accent-dark"
                : "cursor-not-allowed opacity-40 bg-surface text-base-100"
            )}
          >
            {isUploading ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Upload size={12} />
            )}
            {isUploading ? "Uploading…" : "Upload"}
          </button>
        </div>

        {/* Files list */}
        <div className="max-h-52 overflow-y-auto px-3 pb-3">
          {!activeSessionId ? (
            <p className="px-1 py-2 text-xs text-base-100/30 italic">
              Select or start a chat to see its files.
            </p>
          ) : documents.length === 0 ? (
            <p className="px-1 py-2 text-xs text-base-100/30 italic">
              No files uploaded to this chat yet.
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover"
                >
                  <FileText size={13} className="shrink-0 text-base-100/40" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-base-50" title={doc.filename}>
                      {doc.filename}
                    </p>
                    <p className="text-[10px] text-base-100/35">
                      {formatBytes(doc.file_size_bytes)}
                      {doc.chunk_count > 0 && ` · ${doc.chunk_count} chunks`}
                    </p>
                  </div>
                  <StatusIcon status={doc.status} />
                  <button
                    onClick={() => onDeleteDocument(doc.id)}
                    title="Remove file"
                    className="shrink-0 rounded p-0.5 text-base-100/30 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-surface-border px-4 py-3">
        <p className="text-xs text-base-100/40">Powered by Llama 3 · LangGraph</p>
      </div>
    </aside>
  );
}
