import type {
  ChatMessage,
  ChatSession,
  DocumentItem,
  SourceCitation,
  UploadResult,
} from "@/types";

const API_BASE = "/api/v1";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed with status ${res.status}`);
  }
  return res.json();
}

export const documentsApi = {
  /** Upload a file, optionally scoped to a chat session. */
  async upload(file: File, sessionId?: string | null): Promise<UploadResult> {
    const formData = new FormData();
    formData.append("file", file);
    const url = sessionId
      ? `${API_BASE}/documents/upload?session_id=${encodeURIComponent(sessionId)}`
      : `${API_BASE}/documents/upload`;
    const res = await fetch(url, { method: "POST", body: formData });
    return handleResponse<UploadResult>(res);
  },

  /** List documents, optionally filtered by session. */
  async list(sessionId?: string | null): Promise<{ documents: DocumentItem[]; total: number }> {
    const url = sessionId
      ? `${API_BASE}/documents?session_id=${encodeURIComponent(sessionId)}`
      : `${API_BASE}/documents`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  async remove(documentId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/documents/${documentId}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 204) {
      const body = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(body.detail || "Failed to delete document.");
    }
  },
};

export interface StreamHandlers {
  onSession?: (sessionId: string) => void;
  onSources?: (sources: SourceCitation[]) => void;
  onToken?: (token: string) => void;
  onDone?: (messageId: string) => void;
  onError?: (error: string) => void;
}

export const chatApi = {
  /** Create an empty chat session immediately (no message needed). */
  async createSession(title = "New Chat"): Promise<ChatSession> {
    const res = await fetch(`${API_BASE}/chat/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    return handleResponse<ChatSession>(res);
  },

  async listSessions(): Promise<{ sessions: ChatSession[] }> {
    const res = await fetch(`${API_BASE}/chat/sessions`);
    return handleResponse(res);
  },

  async getHistory(
    sessionId: string
  ): Promise<{ session: ChatSession; messages: ChatMessage[] }> {
    const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`);
    return handleResponse(res);
  },

  async deleteSession(sessionId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 204) {
      const body = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(body.detail || "Failed to delete session.");
    }
  },
  async streamMessage(
    sessionId: string | null,
    message: string,
    handlers: StreamHandlers,
    signal?: AbortSignal
  ): Promise<void> {
    const res = await fetch(`${API_BASE}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, message }),
      signal,
    });

    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => ({ detail: res.statusText }));
      handlers.onError?.(body.detail || "Failed to reach the assistant.");
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";

      for (const rawEvent of events) {
        const lines = rawEvent.split("\n");
        const eventLine = lines.find((l) => l.startsWith("event: "));
        const dataLine = lines.find((l) => l.startsWith("data: "));
        if (!eventLine || !dataLine) continue;

        const eventName = eventLine.replace("event: ", "").trim();
        const data = dataLine.replace("data: ", "").trim();

        try {
          const parsed = JSON.parse(data);
          switch (eventName) {
            case "session":
              handlers.onSession?.(parsed.session_id);
              break;
            case "sources":
              handlers.onSources?.(parsed as SourceCitation[]);
              break;
            case "token":
              handlers.onToken?.(parsed.token);
              break;
            case "done":
              handlers.onDone?.(parsed.message_id);
              break;
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  },
};
