# Database Schema Documentation

TextAnalyzer AI uses a normalized relational PostgreSQL schema managed via Alembic migrations (`backend/alembic/versions/0001_initial_schema.py`).

## Primary Tables

### 1. `users`
Stores authenticated platform accounts.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique user identifier (UUID v4) |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` (`ix_users_email`) | Normalized lowercase email address |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Salted bcrypt password hash |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | UTC account creation timestamp |

### 2. `submissions`
Stores each completed 10-text analysis batch and its combined <=100-word AI output.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique submission identifier |
| `user_id` | `UUID` | `NOT NULL`, `FOREIGN KEY -> users(id) ON DELETE CASCADE` | Owning user ID |
| `analysis` | `TEXT` | `NOT NULL` | Combined AI-generated analysis |
| `analysis_word_count` | `INTEGER` | `NOT NULL`, `CHECK (analysis_word_count >= 1 AND analysis_word_count <= 100)` | Verified word count of `analysis` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | UTC submission timestamp |

**Indexes:**
- `ix_submissions_user_id` on `(user_id)`
- `ix_submissions_created_at` on `(created_at)`
- `ix_submissions_user_id_created_at` on `(user_id, created_at)` for fast user-scoped history pagination and sorting

### 3. `submission_texts`
Stores the 10 validated input texts linked to each submission.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique text record identifier |
| `submission_id` | `UUID` | `NOT NULL`, `FOREIGN KEY -> submissions(id) ON DELETE CASCADE` | Parent submission ID |
| `text_number` | `INTEGER` | `NOT NULL`, `CHECK (text_number >= 1 AND text_number <= 10)` | Position from `1` to `10` |
| `content` | `TEXT` | `NOT NULL` | Trimmed submitted text content |
| `word_count` | `INTEGER` | `NOT NULL`, `CHECK (word_count >= 150 AND word_count <= 250)` | Verified word count |

**Constraints & Indexes:**
- `uq_submission_texts_submission_id_text_number`: `UNIQUE (submission_id, text_number)`
- `ix_submission_texts_submission_id` on `(submission_id)`

## Auxiliary Security Table

### 4. `revoked_tokens`
Stores invalidated JWT IDs (`jti`) on user logout until their expiration timestamp so logged-out tokens cannot be replayed.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `jti` | `VARCHAR(64)` | `PRIMARY KEY` | Unique JWT ID claim |
| `user_id` | `UUID` | `NOT NULL`, `FOREIGN KEY -> users(id) ON DELETE CASCADE` | Token owner ID |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Original JWT expiration time |
| `revoked_at` | `TIMESTAMPTZ` | `NOT NULL` | Timestamp of logout revocation |

**Indexes:**
- `ix_revoked_tokens_user_id` on `(user_id)`
- `ix_revoked_tokens_expires_at` on `(expires_at)`

## Atomicity & Integrity Guarantees

- Every submission creates 1 `submissions` row and 10 `submission_texts` rows within a single database transaction (`SubmissionRepository.create_atomic`).
- If any database error occurs, the transaction rolls back completely so partial submissions never exist in storage.
- Cascading `ON DELETE CASCADE` foreign keys maintain referential integrity automatically.
