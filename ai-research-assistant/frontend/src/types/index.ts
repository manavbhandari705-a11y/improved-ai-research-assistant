export interface SourceCitation {
  file_name: string;
  page_number: number | null;
  chunk_text: string;
  document_id: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  sources: SourceCitation[];
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  session_id: string | null;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  status: "pending" | "processing" | "completed" | "failed";
  chunk_count: number;
  page_count: number;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface UploadResult {
  document: DocumentItem;
  duplicate: boolean;
  message: string;
}
