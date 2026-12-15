"""Database repository for User operations."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


class UserRepository:
    """Encapsulates all database queries for users."""

    def get_by_id(self, db: Session, user_id: uuid.UUID) -> User | None:
        stmt = select(User).where(User.id == user_id)
        return db.scalar(stmt)

    def get_by_email(self, db: Session, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        return db.scalar(stmt)

    def create(self, db: Session, email: str, password_hash: str) -> User:
        user = User(email=email, password_hash=password_hash)
        try:
            db.add(user)
            db.commit()
            db.refresh(user)
            return user
        except Exception:
            db.rollback()
            raise


user_repository = UserRepository()
