# Assumptions & Design Decisions

## Assignment Core Assumptions

> "Words are counted as whitespace-separated tokens, and all ten inputs are analyzed collectively regardless of their subject matter."
>
> "Only successfully completed analyses are stored in submission history, and the final combined AI output is limited to 100 words, including generated headings."

## Technical Design Notes

1. **Consistent Word Counting:** Both frontend (`text.trim().split(/\s+/)`) and backend (`len(text.split())`) count non-empty whitespace-separated tokens so client indicators and server validation match identically.
2. **Exact 10-Text & Word Range Enforcement:** Every submission requires exactly 10 texts, each 150–250 words (`1,500–2,500` combined words), enforced at three layers: interactive frontend controls, FastAPI/service validation (`422`), and PostgreSQL `CHECK` / `UNIQUE` constraints.
3. **Programmatic 100-Word Output Cap:** Regardless of what Gemini returns, the backend verifies the word count (`<= 100` including `Themes:`, `Tone:`, and `Takeaways:` labels). Over-length outputs trigger one bounded shortening request and, if still above 100 words, deterministic token-boundary truncation before persistence.
4. **Atomic Persistence:** If Gemini fails or any SQLAlchemy error occurs, no `submissions` or `submission_texts` rows are written, and the frontend preserves all 10 entered texts for immediate retry.
5. **Security & Session Revocation:** Passwords use `bcrypt`; JWTs are transported strictly in `HttpOnly` cookies paired with double-submit CSRF tokens (`X-CSRF-Token`). Logout records the JWT ID (`jti`) in `revoked_tokens` so logged-out tokens cannot be replayed before expiry.
6. **Configurable Free-Tier Gemini Model:** `GEMINI_MODEL` defaults to `gemini-3.1-flash-lite` via the official `google-genai` SDK and can be changed in `.env` without code edits.
