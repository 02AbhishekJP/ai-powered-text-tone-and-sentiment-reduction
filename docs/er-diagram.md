# Entity-Relationship Diagram

The diagram below illustrates the normalized relational database schema for **TextAnalyzer AI**, including the three primary domain tables (`users`, `submissions`, `submission_texts`) and the auxiliary session-revocation table (`revoked_tokens`).

```mermaid
erDiagram
    users ||--o{ submissions : "owns many"
    submissions ||--|{ submission_texts : "contains 10"
    users ||--o{ revoked_tokens : "revokes on logout"

    users {
        uuid id PK
        varchar email UK "NOT NULL"
        varchar password_hash "NOT NULL"
        timestamptz created_at "NOT NULL"
    }

    submissions {
        uuid id PK
        uuid user_id FK "NOT NULL, CASCADE"
        text analysis "NOT NULL"
        integer analysis_word_count "NOT NULL, CHECK 1..100"
        timestamptz created_at "NOT NULL"
    }

    submission_texts {
        uuid id PK
        uuid submission_id FK "NOT NULL, CASCADE"
        integer text_number "NOT NULL, CHECK 1..10, UQ w/ submission_id"
        text content "NOT NULL"
        integer word_count "NOT NULL, CHECK 150..250"
    }

    revoked_tokens {
        varchar jti PK
        uuid user_id FK "NOT NULL, CASCADE"
        timestamptz expires_at "NOT NULL"
        timestamptz revoked_at "NOT NULL"
    }
```
