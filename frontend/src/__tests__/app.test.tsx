// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "../App";
import { authApi, submissionsApi } from "../services/api";
import { ECOMMERCE_SAMPLE_FEEDBACK } from "../utils/sampleData";
import { SubmissionDetail } from "../types";

vi.mock("../services/api", async () => {
  const actual = await vi.importActual<typeof import("../services/api")>("../services/api");
  return {
    ...actual,
    authApi: {
      register: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      me: vi.fn(),
    },
    submissionsApi: {
      create: vi.fn(),
      list: vi.fn(),
      getById: vi.fn(),
    },
  };
});

const MOCK_USER = {
  id: "user-111",
  email: "tester@company.com",
  created_at: "2026-12-16T10:00:00Z",
};

const MOCK_DETAIL: SubmissionDetail = {
  id: "sub-999",
  user_id: "user-111",
  analysis:
    "Themes: Shipping delays and packaging durability contrast with strong product hardware. Tone: Constructively critical yet appreciative. Takeaways: Reinforce fragile packaging, automate delay notifications, and accelerate refund processing.",
  analysis_word_count: 29,
  total_input_words: 1850,
  text_count: 10,
  created_at: "2026-12-16T10:15:00Z",
  texts: ECOMMERCE_SAMPLE_FEEDBACK.map((item, idx) => ({
    id: `txt-${idx + 1}`,
    text_number: idx + 1,
    content: item.content,
    word_count: item.content.trim().split(/\s+/).length,
  })),
};

describe("TextAnalyzer AI Frontend End-to-End UI Workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, "", "/");
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    Element.prototype.scrollIntoView = vi.fn();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("redirects unauthenticated user to /login, validates auth, and supports password toggle", async () => {
    vi.mocked(authApi.me).mockRejectedValueOnce(new Error("Unauthorized"));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to your workspace/i })).toBeTruthy();
    });

    const pwInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(pwInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(pwInput.type).toBe("text");

    // Switch to Register and check weak password + mismatch validation
    fireEvent.click(screen.getByRole("link", { name: /register/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /create your account/i })).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "invalid-email" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "weak" },
    });
    fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
      target: { value: "different" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(screen.getByText(/please enter a valid email address/i)).toBeTruthy();
    expect(screen.getByText(/password requirement not met/i)).toBeTruthy();
    expect(screen.getByText(/passwords do not match/i)).toBeTruthy();
  });

  it("renders empty and retryable error states on History page", async () => {
    vi.mocked(authApi.me).mockResolvedValueOnce({
      message: "OK",
      user: MOCK_USER,
      csrf_token: "csrf-123",
    });
    vi.mocked(submissionsApi.list)
      .mockRejectedValueOnce(new Error("Temporary server error"))
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 1,
        page_size: 8,
        total_pages: 1,
        sort: "newest",
        search: null,
      });

    window.history.pushState({}, "", "/history");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/failed to load submission history/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /^retry$/i }));

    await waitFor(() => {
      expect(screen.getByText(/no analysis history yet/i)).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: /create new analysis/i })).toBeTruthy();
  });

  it("validates 10 text inputs, preserves text on AI error, completes analysis, renders result, history, and logs out", async () => {
    vi.mocked(authApi.me).mockRejectedValueOnce(new Error("Unauthorized"));
    vi.mocked(authApi.login).mockResolvedValueOnce({
      message: "Signed in successfully.",
      user: MOCK_USER,
      csrf_token: "csrf-123",
    });
    vi.mocked(submissionsApi.list).mockResolvedValue({
      items: [
        {
          id: MOCK_DETAIL.id,
          analysis: MOCK_DETAIL.analysis,
          analysis_preview: MOCK_DETAIL.analysis,
          analysis_word_count: MOCK_DETAIL.analysis_word_count,
          total_input_words: MOCK_DETAIL.total_input_words,
          text_count: 10,
          created_at: MOCK_DETAIL.created_at,
        },
      ],
      total: 1,
      page: 1,
      page_size: 8,
      total_pages: 1,
      sort: "newest",
      search: null,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to your workspace/i })).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: MOCK_USER.email },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "StrongPassword@2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    // Redirected to Dashboard with 10 text inputs
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /new text analysis/i })).toBeTruthy();
    });

    for (let i = 1; i <= 10; i++) {
      expect(screen.getByLabelText(`Text ${String(i).padStart(2, "0")}`)).toBeTruthy();
    }

    // Generate button starts disabled
    const generateButtons = screen.getAllByRole("button", { name: /generate ai analysis/i });
    expect((generateButtons[0] as HTMLButtonElement).disabled).toBe(true);

    // Boundary validation on Text 01: 149 -> 150 -> 251
    const text01 = screen.getByLabelText("Text 01") as HTMLTextAreaElement;
    fireEvent.change(text01, {
      target: { value: Array.from({ length: 149 }, (_, i) => `w${i}`).join(" ") },
    });
    expect(screen.getByText(/1 more word required/i)).toBeTruthy();

    fireEvent.change(text01, {
      target: { value: Array.from({ length: 150 }, (_, i) => `w${i}`).join(" ") },
    });
    expect(screen.getByText(/valid input — 150 words/i)).toBeTruthy();

    fireEvent.change(text01, {
      target: { value: Array.from({ length: 251 }, (_, i) => `w${i}`).join(" ") },
    });
    expect(screen.getByText(/word limit exceeded by 1 word/i)).toBeTruthy();

    // Load Sample Data -> enables Generate button and sets 100% progress
    fireEvent.click(screen.getByRole("button", { name: /load sample data/i }));
    expect(screen.getByText("100%")).toBeTruthy();
    expect((generateButtons[0] as HTMLButtonElement).disabled).toBe(false);

    // Clear All confirmation dialog cancels cleanly
    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    expect(screen.getByText(/clear all entered texts\?/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /keep editing/i }));
    expect(text01.value.length).toBeGreaterThan(100);

    // AI generation failure preserves texts and allows retry
    vi.mocked(submissionsApi.create).mockRejectedValueOnce(new Error("Upstream AI timeout"));
    fireEvent.click(generateButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/unable to complete ai analysis/i)).toBeTruthy();
    });
    expect(text01.value.length).toBeGreaterThan(100);

    // Retry succeeds -> navigates to Result page
    vi.mocked(submissionsApi.create).mockResolvedValueOnce(MOCK_DETAIL);
    fireEvent.click(screen.getByRole("button", { name: /retry analysis/i }));

    await waitFor(() => {
      expect(screen.getByText(/analysis completed/i)).toBeTruthy();
    });

    expect(screen.getByText(/common themes/i)).toBeTruthy();
    expect(screen.getByText(/overall tone/i)).toBeTruthy();
    expect(screen.getByText(/key takeaways/i)).toBeTruthy();
    expect(screen.getByText(/original submitted texts \(10\)/i)).toBeTruthy();

    // Copy Analysis button feedback
    fireEvent.click(screen.getByRole("button", { name: /copy analysis/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /copied!/i })).toBeTruthy();
    });

    // Navigate to History page
    fireEvent.click(screen.getByRole("button", { name: /view submission history/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /analysis history/i })).toBeTruthy();
    });
    expect(screen.getByText(/29 analysis words/i)).toBeTruthy();

    // Logout clears state and returns to /login
    vi.mocked(authApi.logout).mockResolvedValueOnce({ message: "Logged out successfully." });
    fireEvent.click(screen.getByRole("button", { name: /^logout$/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to your workspace/i })).toBeTruthy();
    });
  });

  it("imports a 10-comment JSON file onto the dashboard and enables analysis generation", async () => {
    vi.mocked(authApi.me).mockResolvedValueOnce({
      message: "OK",
      user: MOCK_USER,
      csrf_token: "csrf-123",
    });
    vi.mocked(submissionsApi.list).mockResolvedValueOnce({
      items: [],
      total: 0,
      page: 1,
      page_size: 1,
      total_pages: 1,
      sort: "newest",
      search: null,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /new text analysis/i })).toBeTruthy();
    });

    const payload = JSON.stringify({
      comments: ECOMMERCE_SAMPLE_FEEDBACK.map((item, idx) => ({
        id: idx + 1,
        comment: item.content,
      })),
    });
    const jsonFile = new File([payload], "comments.json", { type: "application/json" });
    Object.defineProperty(jsonFile, "text", {
      value: async () => payload,
    });

    const fileInput = screen.getByLabelText(/import json comment file/i) as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [jsonFile] } });

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeTruthy();
    });

    const generateButtons = screen.getAllByRole("button", { name: /generate ai analysis/i });
    expect((generateButtons[0] as HTMLButtonElement).disabled).toBe(false);
  });
});
