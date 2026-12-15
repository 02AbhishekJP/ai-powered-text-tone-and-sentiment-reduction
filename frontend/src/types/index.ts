export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  csrf_token: string;
  expires_at?: string | null;
}

export interface MessageResponse {
  message: string;
}

export interface SubmissionText {
  id: string;
  text_number: number;
  content: string;
  word_count: number;
}

export interface SubmissionSummary {
  id: string;
  analysis: string;
  analysis_preview: string;
  analysis_word_count: number;
  total_input_words: number;
  text_count: number;
  created_at: string;
}

export interface SubmissionDetail {
  id: string;
  user_id: string;
  analysis: string;
  analysis_word_count: number;
  total_input_words: number;
  text_count: number;
  created_at: string;
  texts: SubmissionText[];
}

export interface SubmissionListResponse {
  items: SubmissionSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  sort: "newest" | "oldest";
  search: string | null;
}

export interface ErrorField {
  field: string;
  message: string;
  word_count?: number;
}

export interface ApiErrorPayload {
  detail: string;
  error_code?: string;
  errors?: ErrorField[];
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  database: string;
  ai_configured: boolean;
  timestamp: string;
}

export type ValidationStatus = "empty" | "below_min" | "valid" | "exceeded";

export interface WordValidationState {
  wordCount: number;
  status: ValidationStatus;
  message: string;
  isValid: boolean;
}

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}
