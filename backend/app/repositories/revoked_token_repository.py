"""Database repository for revoked JWT tokens."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.revoked_token import RevokedToken


class RevokedTokenRepository:
    """Manages server-side JWT revocation entries for logout invalidation."""

    def is_revoked(self, db: Session, jti: str) -> bool:
        stmt = select(RevokedToken.jti).where(RevokedToken.jti == jti)
        return db.scalar(stmt) is not None

    def revoke(
        self,
        db: Session,
        jti: str,
        user_id: uuid.UUID,
        expires_at: datetime,
    ) -> None:
        if self.is_revoked(db, jti):
            return
        record = RevokedToken(
            jti=jti,
            user_id=user_id,
            expires_at=expires_at,
        )
        try:
            db.add(record)
            #Opportunistically prune expired revocation entries
            db.execute(
                delete(RevokedToken).where(
                    RevokedToken.expires_at < datetime.now(timezone.utc)
                )
            )
            db.commit()
        except Exception:
            db.rollback()
            raise


revoked_token_repository = RevokedTokenRepository()
