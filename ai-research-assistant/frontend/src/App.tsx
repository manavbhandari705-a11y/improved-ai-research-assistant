import { useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { Sidebar } from "@/components/Sidebar";
import { MessageBubble } from "@/components/MessageBubble";
import { ChatInput } from "@/components/ChatInput";
import { chatApi, documentsApi } from "@/lib/api";
import type { ChatMessage, ChatSession, DocumentItem, SourceCitation } from "@/types";
import { Sparkles, Upload } from "lucide-react";

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const welcomeFileRef = useRef<HTMLInputElement>(null);

  // Load sessions list on mount
  useEffect(() => {
    chatApi.listSessions().then((res) => setSessions(res.sessions)).catch(() => {});
  }, []);

  // Auto-scroll on new messages
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Load documents whenever the active session changes
  useEffect(() => {
    if (activeSessionId) {
      documentsApi
        .list(activeSessionId)
        .then((res) => setDocuments(res.documents))
        .catch(() => setDocuments([]));
    } else {
      setDocuments([]);
    }
  }, [activeSessionId]);

  const loadSession = async (sessionId: string) => {
    try {
      const res = await chatApi.getHistory(sessionId);
      setActiveSessionId(sessionId);
      setMessages(res.messages);
    } catch {
      // Session no longer exists — remove from sidebar
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    }
  };

  /**
   * Create a new empty session immediately so the user can start uploading
   * or chatting right away — no first message required.
   */
  const handleNewChat = async () => {
    try {
      const session = await chatApi.createSession("New Chat");
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setMessages([]);
      setInput("");
      setDocuments([]);
    } catch {
      // Fallback: just clear state
      setActiveSessionId(null);
      setMessages([]);
      setInput("");
      setDocuments([]);
    }
  };

  /** Upload from the welcome screen — creates a session first if needed. */
  const handleWelcomeUpload = async (files: FileList) => {
    let sessionId = activeSessionId;
    if (!sessionId) {
      try {
        const session = await chatApi.createSession("New Chat");
        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(session.id);
        sessionId = session.id;
      } catch {
        return;
      }
    }
    await uploadToSession(files, sessionId);
  };

  /** Upload files scoped to the active session. */
  const handleUploadFiles = async (files: FileList) => {
    let sessionId = activeSessionId;
    if (!sessionId) {
      try {
        const session = await chatApi.createSession("New Chat");
        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(session.id);
        sessionId = session.id;
      } catch {
        return;
      }
    }
    await uploadToSession(files, sessionId);
  };

  const uploadToSession = async (files: FileList, sessionId: string) => {
    setIsUploading(true);
    const fileArray = Array.from(files);
    for (const file of fileArray) {
      try {
        const result = await documentsApi.upload(file, sessionId);
        setDocuments((prev) => {
          const exists = prev.find((d) => d.id === result.document.id);
          return exists
            ? prev.map((d) => (d.id === result.document.id ? result.document : d))
            : [result.document, ...prev];
        });
      } catch (err) {
        console.error("Upload failed:", err);
      }
    }
    setIsUploading(false);
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await documentsApi.remove(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await chatApi.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
        setDocuments([]);
      }
    } catch (err) {
      console.error("Delete session failed:", err);
    }
  };

  const handleSend = async () => {
    const question = input.trim();
    if (!question || isStreaming) return;

    // Ensure we have a session before sending
    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
      try {
        const session = await chatApi.createSession(question.slice(0, 60));
        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(session.id);
        currentSessionId = session.id;
      } catch {
        return;
      }
    }

    setInput("");
    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: "user",
      content: question,
      created_at: new Date().toISOString(),
      sources: [],
    };
    const assistantMessageId = uuidv4();
    const assistantPlaceholder: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
      sources: [],
    };
    setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    await chatApi.streamMessage(
      currentSessionId,
      question,
      {
        onSession: (sessionId) => {
          // Session title may have been updated by the stream; refresh list
          chatApi.listSessions().then((res) => setSessions(res.sessions)).catch(() => {});
          setActiveSessionId(sessionId);
        },
        onSources: (sources: SourceCitation[]) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMessageId ? { ...m, sources } : m))
          );
        },
        onToken: (token) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId ? { ...m, content: m.content + token } : m
            )
          );
        },
        onDone: () => {
          setIsStreaming(false);
          chatApi.listSessions().then((res) => setSessions(res.sessions)).catch(() => {});
        },
        onError: (errorMsg) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId
                ? { ...m, content: `⚠️ ${errorMsg}` }
                : m
            )
          );
          setIsStreaming(false);
        },
      },
      controller.signal
    );

    setIsStreaming(false);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-base-500">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={loadSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        documents={documents}
        onUploadFiles={handleUploadFiles}
        onDeleteDocument={handleDeleteDocument}
        isUploading={isUploading}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-base-600">
                <Sparkles size={26} />
              </div>
              <h1 className="text-xl font-semibold text-base-50">AI Research Assistant</h1>
              <p className="max-w-sm text-sm text-base-100/50">
                Upload your documents, then ask questions. The AI answers only from your files.
              </p>

              {/* Quick-start upload on welcome screen */}
              <div className="mt-2 flex flex-col items-center gap-2">
                <input
                  ref={welcomeFileRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt"
                  className="hidden"
                  onChange={(e) => e.target.files && handleWelcomeUpload(e.target.files)}
                />
                <button
                  onClick={() => welcomeFileRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-base-600 shadow-md transition-all hover:bg-accent-dark hover:shadow-accent/30 active:scale-95"
                >
                  <Upload size={15} />
                  Upload files to get started
                </button>
                <p className="text-xs text-base-100/35">
                  PDF · DOCX · PPTX · XLSX · CSV · TXT
                </p>
                <p className="text-xs text-base-100/30 mt-1">
                  Or type below to start chatting directly ↓
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl">
              {messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  isStreaming={
                    isStreaming &&
                    message.role === "assistant" &&
                    message.id === messages[messages.length - 1].id
                  }
                />
              ))}
            </div>
          )}
        </div>

        <ChatInput
          value={input}
          onChange={setInput}
          onSend={handleSend}
          onStop={handleStop}
          isStreaming={isStreaming}
        />
      </main>
    </div>
  );
}
