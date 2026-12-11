from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    JSON,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship
from app.db import Base
import enum


# ─────────────────────────────────────────────
# Enums
# ─────────────────────────────────────────────

class UserRole(str, enum.Enum):
    user        = "user"
    admin       = "admin"
    super_admin = "super_admin"


# ─────────────────────────────────────────────
# Users
# ─────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String(150), nullable=True)
    email           = Column(String(200), unique=True, index=True, nullable=False)
    phone           = Column(String(50), default="")
    hashed_password = Column(String(300), nullable=False)
    role            = Column(Enum(UserRole), default=UserRole.user, nullable=False)
    is_verified     = Column(Integer, default=0, nullable=False)   # 0 = unverified, 1 = verified
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    engagement_acknowledged_at = Column(DateTime(timezone=True), nullable=True, default=None)
    assigned_admin_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    assigned_admin  = relationship("User", remote_side=[id], foreign_keys=[assigned_admin_id])


# ─────────────────────────────────────────────
# Documents — user-uploaded
# ─────────────────────────────────────────────

class PersonalDocument(Base):
    __tablename__ = "personal_documents"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doc_type     = Column(String(200), nullable=False)
    filename     = Column(String(512), nullable=False)
    storage_key  = Column(String(500), nullable=False)
    content_type = Column(String(100))
    uploaded_at  = Column(DateTime(timezone=True), server_default=func.now())
    deleted_at   = Column(DateTime(timezone=True), nullable=True, default=None)
    review_status = Column(String(20), default="draft", nullable=False)
    review_note   = Column(String(500), nullable=True)
    tax_year      = Column(Integer, default=lambda: __import__("datetime").datetime.now().year, nullable=False)
    extracted_data = Column(JSON, nullable=True)
    file_hash      = Column(String(64), nullable=True, index=True)  # SHA-256 for dedup

    user = relationship("User")

    __table_args__ = (
        Index("ix_personal_documents_user_id", "user_id"),
        UniqueConstraint(
            "user_id", "doc_type", "tax_year",
            name="uq_personal_doc_user_type_year"
        ),
    )


class BusinessDocument(Base):
    __tablename__ = "business_documents"

    id            = Column(Integer, primary_key=True, index=True)
    user_id       = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    business_type = Column(String(200), nullable=False)
    filename      = Column(String(512), nullable=False)
    storage_key   = Column(String(500), nullable=False)
    content_type  = Column(String(100))
    uploaded_at   = Column(DateTime(timezone=True), server_default=func.now())
    deleted_at    = Column(DateTime(timezone=True), nullable=True, default=None)
    review_status = Column(String(20), default="draft", nullable=False)
    review_note   = Column(String(500), nullable=True)
    tax_year      = Column(Integer, default=lambda: __import__("datetime").datetime.now().year, nullable=False)
    extracted_data = Column(JSON, nullable=True)
    file_hash      = Column(String(64), nullable=True, index=True)  # SHA-256 for dedup

    user = relationship("User")

    __table_args__ = (
        Index("ix_business_documents_user_id", "user_id"),
        UniqueConstraint(
            "user_id", "business_type", "tax_year",
            name="uq_business_doc_user_type_year"
        ),
    )


# ─────────────────────────────────────────────
# Documents — admin-uploaded (tax returns for client review)
# ─────────────────────────────────────────────

class AdminDocument(Base):
    __tablename__ = "admin_documents"

    id          = Column(Integer, primary_key=True, index=True)
    doc_key     = Column(String(100), nullable=False, index=True)   # machine-readable slug
    doc_label   = Column(String(150), nullable=False)               # display name
    filename    = Column(String(512), nullable=False)
    storage_key = Column(String(500), nullable=False)               # S3 object key
    content_type = Column(String(100))
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=False)   # admin user
    user_id     = Column(Integer, ForeignKey("users.id"), nullable=False)   # target client
    deleted_at  = Column(DateTime(timezone=True), nullable=True, default=None)
    # AI-generated plain-English summary — populated by background task after upload
    # None = still processing, non-null = ready to display
    ai_summary  = Column(Text, nullable=True)

    # Workflow additions
    tax_year      = Column(Integer, nullable=True)
    review_status = Column(String(20), default="pending", nullable=False)
    review_note   = Column(String(500), nullable=True)
    reviewed_at   = Column(DateTime(timezone=True), nullable=True)

    admin = relationship("User", foreign_keys=[uploaded_by])
    user  = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        Index("ix_admin_documents_user_id",     "user_id"),
        Index("ix_admin_documents_uploaded_by", "uploaded_by"),
    )


# ─────────────────────────────────────────────
# Legacy table — kept to avoid breaking existing DB
# Nothing writes here anymore; safe to drop after verifying
# uploaded_files has zero rows in production.
# ─────────────────────────────────────────────

class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id           = Column(Integer, primary_key=True, index=True)
    filename     = Column(String(512), nullable=False)
    drive_file_id = Column(String(200), nullable=False)   # legacy column name
    content_type = Column(String(100))
    doc_type     = Column(String(150))
    uploaded_at  = Column(DateTime(timezone=True), server_default=func.now())
    owner_id     = Column(Integer, ForeignKey("users.id"), nullable=False)

    owner = relationship("User")


# ─────────────────────────────────────────────
# Audit Log
# ─────────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action     = Column(String(100), nullable=False)   # e.g. "upload", "delete", "login", "approve"
    target     = Column(String(200), nullable=True)    # e.g. "personal_doc:42", "user:7"
    detail     = Column(String(500), nullable=True)    # extra context
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("ix_audit_logs_user_id", "user_id"),
        Index("ix_audit_logs_created_at", "created_at"),
    )
class RequiredDocumentTemplate(Base):
    __tablename__ = "required_document_templates"

    id          = Column(Integer, primary_key=True, index=True)
    category    = Column(String(50), nullable=False) # 'personal' or 'business'
    tax_year    = Column(Integer, nullable=False)
    name        = Column(String(200), nullable=False)
    # storage_key: raw filename on disk (e.g. "abc123.pdf"). Fresh presigned URLs
    # are generated on every read from this key. Replaces the old file_url pattern
    # that baked an expiring JWT into the stored value.
    storage_key = Column(String(500), nullable=True)
    # file_url kept for backward-compat; self-healed at read time if storage_key is missing
    file_url    = Column(String(500), nullable=True)
    created_at  = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        UniqueConstraint("category", "tax_year", "name", name="uq_template_cat_year_name"),
    )

# ─────────────────────────────────────────────
# Chat Models
# ─────────────────────────────────────────────

class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    session_id = Column(String(100), unique=True, index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.created_at")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id           = Column(Integer, primary_key=True, index=True)
    session_id   = Column(Integer, ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False)
    role         = Column(String(50), nullable=False) # 'user', 'assistant', 'system', 'tool'
    content      = Column(Text, nullable=True)
    tool_calls   = Column(JSON, nullable=True)
    tool_call_id = Column(String(200), nullable=True)
    name         = Column(String(200), nullable=True)
    created_at   = Column(DateTime(timezone=True), server_default=func.now())

    session = relationship("ChatSession", back_populates="messages")


# ─────────────────────────────────────────────
# Filing Deadlines — set by admin when sending review email
# ─────────────────────────────────────────────

class FilingDeadline(Base):
    __tablename__ = "filing_deadlines"

    id            = Column(Integer, primary_key=True, index=True)
    user_id       = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doc_type      = Column(String(20), nullable=False)    # "personal" or "business"
    deadline_date = Column(Date, nullable=False)
    days_given    = Column(Integer, nullable=False)
    notified_7d   = Column(Boolean, default=False, nullable=False)
    notified_1d   = Column(Boolean, default=False, nullable=False)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User")

    __table_args__ = (
        Index("ix_filing_deadlines_user_id", "user_id"),
        Index("ix_filing_deadlines_deadline_date", "deadline_date"),
    )

# ─────────────────────────────────────────────
# Workflow & Review System
# ─────────────────────────────────────────────

class DocumentReviewEvent(Base):
    __tablename__ = "document_review_events"

    id            = Column(Integer, primary_key=True, index=True)
    doc_kind      = Column(String(50), nullable=False)  # 'admin' | 'personal' | 'business'
    doc_id        = Column(Integer, nullable=False)
    owner_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    actor_id      = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_role    = Column(String(20), nullable=False)  # 'user' | 'admin' | 'super_admin'
    action        = Column(String(50), nullable=False)  # 'uploaded', 'returned_for_review', 'approved', 'rejected', 'resubmitted', 'admin_comment'
    from_status   = Column(String(20), nullable=True)
    to_status     = Column(String(20), nullable=True)
    tax_year      = Column(Integer, nullable=True)
    comment       = Column(Text, nullable=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    owner = relationship("User", foreign_keys=[owner_user_id])
    actor = relationship("User", foreign_keys=[actor_id])

    __table_args__ = (
        Index("ix_document_review_events_composite", "doc_kind", "doc_id", "created_at"),
        Index("ix_document_review_events_owner", "owner_user_id"),
    )

class AdminDocumentBookmark(Base):
    __tablename__ = "admin_document_bookmarks"

    id         = Column(Integer, primary_key=True, index=True)
    admin_id   = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doc_kind   = Column(String(50), nullable=False)
    doc_id     = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    admin = relationship("User")

    __table_args__ = (
        UniqueConstraint("admin_id", "doc_kind", "doc_id", name="uq_admin_bookmark"),
    )


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id         = Column(Integer, primary_key=True, index=True)
    jti        = Column(String(64), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class UserTokenRevocation(Base):
    __tablename__ = "user_token_revocations"

    user_id            = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    tokens_valid_after = Column(DateTime(timezone=True), nullable=False)
    updated_at         = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
