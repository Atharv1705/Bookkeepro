import os
import io
import html
import uuid
import zipfile
import mimetypes
import logging
from datetime import datetime
import filetype
from fastapi import APIRouter, BackgroundTasks, UploadFile, File, HTTPException, Depends, Form, Query, Response
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func
from jose import jwt, JWTError
from datetime import timedelta

from app.models import AdminDocument, PersonalDocument, BusinessDocument, User, UserRole, ChatSession, ChatMessage
from app.db import get_db, SessionLocal
import app.crud as crud
from app.auth.security import get_current_user, require_admin, assert_admin_can_access, SECRET_KEY, ALGORITHM
from app.utils.emailer import send_email
from app.utils.ai import extract_document_data, summarize_admin_document, extract_raw_text
from app.utils.vector_store import add_document_embedding, delete_document_embeddings, delete_user_embeddings
from app.schemas import UploadCompleteNotify, ReviewStatusUpdate, ExtractedDataUpdate
from app.limiter import limiter
from fastapi import Request

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/upload", tags=["upload"])

from pathlib import Path

FRONTEND_URL = os.getenv("FRONTEND_URL", "https://aicpa.duckdns.org")

# ─────────────────────────────────────────────
# Local File Storage (Contabo VPS Disk)
# ─────────────────────────────────────────────

BASE_DIR = Path(__file__).resolve().parents[4]
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def _get_recipient_admins(db: Session, client_user: User | None) -> list[User]:
    """Return assigned admin for a client when set, else fallback to admins."""
    if client_user and client_user.assigned_admin_id:
        assigned = (
            db.query(User)
            .filter(
                User.id == client_user.assigned_admin_id,
                User.role.in_([UserRole.admin, UserRole.super_admin]),
            )
            .first()
        )
        if assigned:
            return [assigned]
    return db.query(User).filter(User.role.in_([UserRole.admin, UserRole.super_admin])).all()


def _fallback_extracted_meta(status: str, label: str, description: str) -> dict:
    return {
        "_meta": {
            "status": status,
            "label": label,
            "description": description,
            "color": "gray",
        }
    }


def process_ai_extraction(table: str, doc_id: int, file_path: str, doc_type: str):
    import hashlib

    # Compute SHA-256 hash of the file for deduplication (Item 3)
    try:
        with open(file_path, "rb") as f:
            file_hash = hashlib.sha256(f.read()).hexdigest()
    except Exception as e:
        logger.warning(f"[AI] Could not hash file {file_path}: {e}. Proceeding without dedup.")
        file_hash = None

    db = SessionLocal()
    try:
        model_class = PersonalDocument if table == "personal" else BusinessDocument

        # Check if another doc with the same file hash already has extracted data
        if file_hash:
            cached = (
                db.query(model_class)
                .filter(
                    model_class.file_hash      == file_hash,
                    model_class.extracted_data != None,
                    model_class.id             != doc_id,
                    model_class.deleted_at     == None,
                )
                .first()
            )
            if cached:
                logger.info(
                    f"[AI] Cache hit for hash {file_hash[:12]}… — "
                    f"copying extracted_data from doc id={cached.id} (skipping API call)"
                )
                doc = db.query(model_class).filter_by(id=doc_id).first()
                if doc:
                    doc.extracted_data = cached.extracted_data
                    doc.file_hash      = file_hash
                    db.commit()
                    try:
                        raw_text = extract_raw_text(file_path)
                        if raw_text:
                            add_document_embedding(doc.id, table, doc.user_id, raw_text)
                    except Exception as ve:
                        logger.error(f"VectorStore Failed to embed {file_path}: {ve}")
                return

        # No cache — run full extraction
        extracted = extract_document_data(file_path, doc_type)
        if extracted is None:
            doc = db.query(model_class).filter_by(id=doc_id).first()
            if doc:
                if file_hash:
                    doc.file_hash = file_hash
                # Always write terminal metadata so frontend polling stops even if hashing failed
                doc.extracted_data = _fallback_extracted_meta(
                    "unsupported",
                    "Data Not Available",
                    "AI extraction is not supported for this file type or no text was found.",
                )
                db.commit()
            return

        doc = db.query(model_class).filter_by(id=doc_id).first()
        if doc:
            doc.extracted_data = extracted
            if file_hash:
                doc.file_hash = file_hash
            db.commit()
            try:
                raw_text = extract_raw_text(file_path)
                if raw_text:
                    add_document_embedding(doc.id, table, doc.user_id, raw_text)
            except Exception as ve:
                logger.error(f"VectorStore Failed to embed {file_path}: {ve}")

    except Exception as e:
        logger.error(f"Failed to update DB with AI extraction: {e}")
        try:
            model_class = PersonalDocument if table == "personal" else BusinessDocument
            doc = db.query(model_class).filter_by(id=doc_id).first()
            if doc and doc.extracted_data is None:
                doc.extracted_data = _fallback_extracted_meta(
                    "error",
                    "Extraction Failed",
                    "Automated extraction encountered an error. You can review the file directly.",
                )
                db.commit()
        except Exception:
            pass
    finally:
        db.close()

async def upload_to_storage(file: UploadFile) -> str:
    """Upload to local disk. Returns the filename (storage_key)."""
    await file.seek(0)
    contents = await file.read()

    # File size validation
    MAX_SIZE = 10 * 1024 * 1024  # 10 MB
    if len(contents) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Maximum size is 10MB.")

    ext = os.path.splitext(file.filename or "file")[1].lower()
    ALLOWED_EXTS = {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".doc", ".docx", ".xls", ".xlsx", ".zip"}
    if ext not in ALLOWED_EXTS:
        raise HTTPException(
            status_code=400,
            detail="File extension not allowed. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, ZIP.",
        )

    kind = filetype.guess(contents)
    sniffed_mime = kind.mime if kind else None

    SAFE_EXT_BY_MIME = {
        "application/pdf": {".pdf"},
        "image/jpeg": {".jpg", ".jpeg"},
        "image/png": {".png"},
        "image/webp": {".webp"},
        "application/msword": {".doc"},
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {".docx"},
        "application/vnd.ms-excel": {".xls"},
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {".xlsx"},
        "application/zip": {".zip"},
        "application/x-zip-compressed": {".zip"},
    }

    verified_mime = None
    if sniffed_mime in SAFE_EXT_BY_MIME and ext in SAFE_EXT_BY_MIME[sniffed_mime]:
        verified_mime = sniffed_mime
    elif ext in (".docx", ".xlsx"):
        # OOXML documents are ZIP containers — inspect internal XML entries rather than trusting client Content-Type
        try:
            with zipfile.ZipFile(io.BytesIO(contents)) as zf:
                names = set(zf.namelist())
                if ext == ".docx" and "[Content_Types].xml" in names and any(n.startswith("word/") for n in names):
                    verified_mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                elif ext == ".xlsx" and "[Content_Types].xml" in names and any(n.startswith("xl/") for n in names):
                    verified_mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        except zipfile.BadZipFile:
            verified_mime = None
    elif ext in (".doc", ".xls"):
        # Legacy Office OLE2 compound binary header
        if contents.startswith(b"\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1"):
            verified_mime = "application/msword" if ext == ".doc" else "application/vnd.ms-excel"

    if not verified_mime:
        raise HTTPException(
            status_code=400,
            detail="File type could not be verified from contents. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, ZIP.",
        )

    safe_ext = ext
    object_key = f"{uuid.uuid4().hex}{safe_ext}"
    file_path = UPLOAD_DIR / object_key

    try:
        with open(file_path, "wb") as f:
            f.write(contents)
        logger.info(f"Uploaded {object_key} locally")
        return object_key
    except Exception as e:
        logger.error(f"Local upload failed: {e}")
        raise HTTPException(status_code=500, detail="File upload failed")

def delete_from_storage(storage_key: str):
    """Delete from local disk."""
    try:
        if storage_key.startswith("uploads/"):
            storage_key = storage_key.split("uploads/")[1]
        file_path = UPLOAD_DIR / storage_key
        if file_path.exists():
            file_path.unlink()
            logger.info(f"Deleted {storage_key} locally")
    except Exception as e:
        logger.warning(f"Storage delete failed for {storage_key}: {e}")

PREVIEWABLE_INLINE_EXTS = {".pdf", ".jpg", ".jpeg", ".png", ".webp"}


def get_presigned_url(storage_key: str, inline: bool = False) -> str:
    """Return an authenticated URL containing a short-lived JWT for viewing/downloading the file."""
    if storage_key.startswith("uploads/"):
        storage_key = storage_key.split("uploads/")[1]

    expire = datetime.utcnow() + timedelta(minutes=5)
    payload = {
        "sub": storage_key,
        "type": "file_access",
        "inline": bool(inline),
        "exp": expire,
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    suffix = "&inline=true" if inline else ""
    return f"/api/upload/file/{storage_key}?token={token}{suffix}"


@router.get("/file/{storage_key}")
def stream_file(storage_key: str, token: str = Query(...), inline: bool = Query(False)):
    """Stream file securely using short-lived JWT token."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        token_key = payload.get("sub")
        if token_key != storage_key or payload.get("type") != "file_access":
            raise HTTPException(status_code=403, detail="Token mismatch or invalid type")
        token_inline = bool(payload.get("inline", False))
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    file_path = (UPLOAD_DIR / storage_key).resolve()

    # Path traversal protection
    if not str(file_path).startswith(str(UPLOAD_DIR.resolve()) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid file key")

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    ext = file_path.suffix.lower()
    want_inline = (inline or token_inline) and (ext in PREVIEWABLE_INLINE_EXTS)
    disposition = "inline" if want_inline else "attachment"
    guessed_type, _ = mimetypes.guess_type(str(file_path))

    headers = {
        "Content-Disposition": f'{disposition}; filename="{Path(storage_key).name}"',
        "X-Content-Type-Options": "nosniff",
    }
    return FileResponse(file_path, media_type=guessed_type, headers=headers)


# ─────────────────────────────────────────────
# Presigned URL — frontend "View" button
# ─────────────────────────────────────────────

@router.get("/view-url")
def get_view_url(
    key: str,
    inline: bool = Query(True),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return a presigned URL. Enforces ownership and admin client-assignment scoping."""
    if not key:
        raise HTTPException(status_code=400, detail="key is required")

    # Existence check — ensure the document actually exists in the DB first
    doc = (
        db.query(PersonalDocument).filter(PersonalDocument.storage_key == key, PersonalDocument.deleted_at == None).first() or
        db.query(BusinessDocument).filter(BusinessDocument.storage_key == key, BusinessDocument.deleted_at == None).first() or
        db.query(AdminDocument).filter(AdminDocument.storage_key == key, AdminDocument.deleted_at == None).first()
    )

    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if current_user.role in [UserRole.admin, UserRole.super_admin]:
        target_user = crud.get_user_by_id(db, doc.user_id)
        assert_admin_can_access(current_user, target_user)
    elif doc.user_id != current_user.id:
        logger.warning(
            f"User {current_user.id} attempted to access storage key {key} — not owned"
        )
        raise HTTPException(status_code=403, detail="Access denied")

    url = get_presigned_url(key, inline=inline)
    if not url:
        raise HTTPException(status_code=500, detail="Could not generate view URL")
    return {"url": url}


# ─────────────────────────────────────────────
# Admin Documents
# ─────────────────────────────────────────────

@router.post("/admin-documents")
async def upload_admin_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    doc_key: str = Form(...),
    doc_label: str = Form(...),
    user_id: int = Form(...),
    tax_year: int | None = Form(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    target_user = crud.get_user_by_id(db, user_id)
    assert_admin_can_access(current_user, target_user)

    logger.info(f"Admin {current_user.id} uploading document for user {user_id}")
    storage_key = await upload_to_storage(file)

    safe_doc_key = (doc_key or "").strip()[:100]
    safe_doc_label = (doc_label or "").strip()[:150]

    record = AdminDocument(
        doc_key=safe_doc_key,
        doc_label=safe_doc_label,
        filename=file.filename,
        storage_key=storage_key,
        content_type=file.content_type,
        uploaded_by=current_user.id,
        user_id=user_id,
        ai_summary="",
        tax_year=tax_year,
        review_status="pending"
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    # Append uploaded event
    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="admin",
        doc_id=record.id,
        owner_user_id=user_id,
        actor_id=current_user.id,
        actor_role="admin",
        action="uploaded",
        to_status="pending",
        tax_year=tax_year
    )
    db.add(event)
    db.commit()

    crud.log_action(db, "upload_admin_doc", user_id=current_user.id, target=f"admin_doc:{record.id}", detail=f"for user {user_id}")

    # AI extraction removed as per request


    # Background task 2: Notify client by email
    safe_name = html.escape(target_user.name or "Sir/Ma'am")
    safe_label = html.escape(safe_doc_label)
    background.add_task(
        send_email,
        to=target_user.email,
        subject="New Document Uploaded",
        body=f"""
        <p>Dear {safe_name},</p>
        <p>An admin has securely uploaded a new document (<strong>{safe_label}</strong>) to your account.</p>
        <p>You can view this document by logging into your portal.</p>
        <br><strong>Support Team</strong>
        """,
    )

    return {
        "id":          record.id,
        "doc_label":   record.doc_label,
        "filename":    record.filename,
        "storage_key": record.storage_key,
    }


@router.get("/admin-documents")
def list_admin_documents(
    response: Response,
    user_id: int | None = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    response.headers["Cache-Control"] = "no-store"
    bookmarked_doc_ids = set()

    if current_user.role in [UserRole.admin, UserRole.super_admin]:
        if not user_id:
            raise HTTPException(status_code=400, detail="user_id is required for admin")
        target_user = crud.get_user_by_id(db, user_id)
        assert_admin_can_access(current_user, target_user)
        docs = (
            db.query(AdminDocument)
            .filter(AdminDocument.user_id == user_id, AdminDocument.deleted_at == None)
            .order_by(AdminDocument.uploaded_at.desc())
            .all()
        )
        from app.models import AdminDocumentBookmark
        bookmarks = db.query(AdminDocumentBookmark).filter(
            AdminDocumentBookmark.admin_id == current_user.id,
            AdminDocumentBookmark.doc_kind == 'admin'
        ).all()
        bookmarked_doc_ids = {b.doc_id for b in bookmarks}

    elif current_user.role == UserRole.user:
        docs = (
            db.query(AdminDocument)
            .filter(AdminDocument.user_id == current_user.id, AdminDocument.deleted_at == None)
            .order_by(AdminDocument.uploaded_at.desc())
            .all()
        )
    else:
        raise HTTPException(status_code=403, detail="Unauthorized")

    return [
        {
            "id":          d.id,
            "doc_key":     d.doc_key,
            "doc_label":   d.doc_label,
            "filename":    d.filename,
            "storage_key": d.storage_key,
            "created_at":  d.uploaded_at.isoformat() + "Z" if d.uploaded_at else None,
            "ai_summary":  d.ai_summary,
            "tax_year":      d.tax_year,
            "review_status": d.review_status,
            "review_note":   d.review_note,
            "bookmarked":    d.id in bookmarked_doc_ids
        }
        for d in docs
    ]


@router.delete("/admin-documents/{doc_id}")
def delete_admin_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    doc = db.query(AdminDocument).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = db.query(User).filter(User.id == doc.user_id).first()
    assert_admin_can_access(current_user, target_user)

    if doc.review_status in ("approved", "filed"):
        raise HTTPException(
            status_code=400,
            detail="Cannot delete an approved or filed return. Document is locked."
        )

    logger.info(f"Admin {current_user.id} deleting admin document {doc_id}")
    storage_key = doc.storage_key
    doc.deleted_at = datetime.utcnow()
    db.commit()
    crud.log_action(db, "delete_admin_doc", user_id=current_user.id, target=f"admin_doc:{doc_id}")
    if storage_key:
        delete_from_storage(storage_key)
    return {"deleted": True}


# ─────────────────────────────────────────────
# Personal Documents
# ─────────────────────────────────────────────

@router.get("/personal-documents")
def list_personal_documents(
    tax_year: int | None = None,
    skip:     int        = Query(0,   ge=0),
    limit:    int        = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    q = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == current_user.id,
        PersonalDocument.deleted_at == None,
    )
    if tax_year:
        q = q.filter(PersonalDocument.tax_year == tax_year)
    docs = q.order_by(PersonalDocument.uploaded_at.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id":            d.id,
            "doc_type":      d.doc_type,
            "filename":      d.filename,
            "storage_key":   d.storage_key,
            "uploaded_at":   d.uploaded_at,
            "tax_year":      d.tax_year,
            "review_status": d.review_status,
            "review_note":   d.review_note,
        }
        for d in docs
    ]


@router.post("/personal-documents")
async def upload_personal_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    tax_year: int = Form(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if tax_year is None:
        tax_year = datetime.now().year

    if not current_user.engagement_acknowledged_at:
        raise HTTPException(status_code=403, detail="You must acknowledge the engagement letter before uploading.")

    logger.info(f"User {current_user.id} uploading personal document: {file.filename}")
    storage_key = await upload_to_storage(file)

    record = PersonalDocument(
        user_id=current_user.id,
        doc_type=doc_type,
        filename=file.filename,
        storage_key=storage_key,
        content_type=file.content_type,
        tax_year=tax_year,
        review_status="pending"
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # Check if there's an existing rejected/deleted doc to replace (B4 fix: allow re-upload)
        existing = db.query(PersonalDocument).filter(
            PersonalDocument.user_id == current_user.id,
            PersonalDocument.doc_type == doc_type,
            PersonalDocument.tax_year == tax_year,
        ).first()
        if existing and (existing.review_status == "rejected" or existing.deleted_at is not None):
            old_storage_key = existing.storage_key
            existing.filename = file.filename
            existing.storage_key = storage_key
            existing.content_type = file.content_type
            existing.review_status = "pending"
            existing.review_note = None
            existing.deleted_at = None
            existing.extracted_data = None
            existing.uploaded_at = func.now()
            db.commit()
            db.refresh(existing)
            record = existing
            if old_storage_key:
                delete_from_storage(old_storage_key)
        elif existing and existing.deleted_at is None:
            delete_from_storage(storage_key)
            raise HTTPException(
                status_code=409,
                detail="You have already uploaded this document for this tax year. Delete the existing one to replace it."
            )
        else:
            delete_from_storage(storage_key)
            raise HTTPException(status_code=409, detail="You have already uploaded this document for this tax year.")
    db.refresh(record)
    
    # Append uploaded event
    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="personal",
        doc_id=record.id,
        owner_user_id=current_user.id,
        actor_id=current_user.id,
        actor_role="user",
        action="uploaded",
        to_status="pending",
        tax_year=tax_year
    )
    db.add(event)
    db.commit()

    crud.log_action(db, "upload_personal", user_id=current_user.id, target=f"personal_doc:{record.id}", detail=file.filename)

    admins = _get_recipient_admins(db, current_user)
    safe_email = html.escape(current_user.email or "")
    safe_filename = html.escape(file.filename or "")
    safe_doc_type = html.escape(doc_type or "")
    for admin in admins:
        background.add_task(
            send_email,
            to=admin.email,
            subject="New Personal Document Uploaded",
            body=f"<p><strong>{safe_email}</strong> uploaded a personal document: <strong>{safe_filename}</strong> ({safe_doc_type}).</p>",
        )
    
    background.add_task(
        send_email,
        to=current_user.email,
        subject="Personal Document Upload Confirmation",
        body=f"<p>We have successfully received your personal document: <strong>{safe_filename}</strong> ({safe_doc_type}).</p>",
    )
    background.add_task(
        process_ai_extraction,
        "personal",
        record.id,
        str(UPLOAD_DIR / storage_key),
        doc_type
    )
    return {
        "id":          record.id,
        "filename":    record.filename,
        "doc_type":    record.doc_type,
        "storage_key": record.storage_key,
        "uploaded_at": record.uploaded_at,
        "tax_year":    record.tax_year,
    }


@router.delete("/personal-documents/{doc_id}")
def delete_personal_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    doc = (
        db.query(PersonalDocument)
        .filter(
            PersonalDocument.id == doc_id,
            PersonalDocument.user_id == current_user.id,
            PersonalDocument.deleted_at == None,
        )
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if doc.review_status in ("approved", "filed"):
        raise HTTPException(
            status_code=403,
            detail="Approved or filed documents are locked and cannot be deleted.",
        )

    logger.info(f"User {current_user.id} deleting personal document {doc_id} (soft delete)")
    # Soft delete (Option B): Keep file in storage, only mark as deleted in DB
    doc.deleted_at = datetime.utcnow()
    db.commit()
    crud.log_action(db, "delete_personal", user_id=current_user.id, target=f"personal_doc:{doc_id}")
    return {"deleted": True}


# ─────────────────────────────────────────────
# Business Documents
# ─────────────────────────────────────────────

@router.get("/business-documents")
def list_business_documents(
    tax_year: int | None = None,
    skip:     int        = Query(0,   ge=0),
    limit:    int        = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    q = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == current_user.id,
        BusinessDocument.deleted_at == None,
    )
    if tax_year:
        q = q.filter(BusinessDocument.tax_year == tax_year)
    docs = q.order_by(BusinessDocument.uploaded_at.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id":            d.id,
            "doc_type":      d.business_type,
            "business_type": d.business_type,
            "filename":      d.filename,
            "storage_key":   d.storage_key,
            "uploaded_at":   d.uploaded_at,
            "tax_year":      d.tax_year,
            "review_status": d.review_status,
            "review_note":   d.review_note,
        }
        for d in docs
    ]


@router.post("/business-documents")
async def upload_business_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    tax_year: int = Form(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if tax_year is None:
        tax_year = datetime.now().year

    if not current_user.engagement_acknowledged_at:
        raise HTTPException(status_code=403, detail="You must acknowledge the engagement letter before uploading.")

    logger.info(f"User {current_user.id} uploading business document: {file.filename}")
    storage_key = await upload_to_storage(file)

    record = BusinessDocument(
        user_id=current_user.id,
        business_type=doc_type,
        filename=file.filename,
        storage_key=storage_key,
        content_type=file.content_type,
        tax_year=tax_year,
        review_status="pending"
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        # Check if there's an existing rejected doc to replace (B4 fix: allow re-upload)
        existing = db.query(BusinessDocument).filter(
            BusinessDocument.user_id == current_user.id,
            BusinessDocument.business_type == doc_type,
            BusinessDocument.tax_year == tax_year,
        ).first()
        if existing and (existing.review_status == "rejected" or existing.deleted_at is not None):
            old_storage_key = existing.storage_key
            existing.filename = file.filename
            existing.storage_key = storage_key
            existing.content_type = file.content_type
            existing.review_status = "pending"
            existing.review_note = None
            existing.deleted_at = None
            existing.extracted_data = None
            existing.uploaded_at = func.now()
            db.commit()
            db.refresh(existing)
            record = existing
            if old_storage_key:
                delete_from_storage(old_storage_key)
        elif existing and existing.deleted_at is None:
            delete_from_storage(storage_key)
            raise HTTPException(
                status_code=409,
                detail="You have already uploaded this document for this tax year. Delete the existing one to replace it."
            )
        else:
            delete_from_storage(storage_key)
            raise HTTPException(status_code=409, detail="You have already uploaded this document for this tax year.")
    db.refresh(record)

    # Append uploaded event
    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="business",
        doc_id=record.id,
        owner_user_id=current_user.id,
        actor_id=current_user.id,
        actor_role="user",
        action="uploaded",
        to_status="pending",
        tax_year=tax_year
    )
    db.add(event)
    db.commit()

    crud.log_action(db, "upload_business", user_id=current_user.id, target=f"business_doc:{record.id}", detail=file.filename)

    admins = _get_recipient_admins(db, current_user)
    safe_email = html.escape(current_user.email or "")
    safe_filename = html.escape(file.filename or "")
    safe_doc_type = html.escape(doc_type or "")
    for admin in admins:
        background.add_task(
            send_email,
            to=admin.email,
            subject="New Business Document Uploaded",
            body=f"<p><strong>{safe_email}</strong> uploaded a business document: <strong>{safe_filename}</strong> ({safe_doc_type}).</p>",
        )
        
    background.add_task(
        send_email,
        to=current_user.email,
        subject="Business Document Upload Confirmation",
        body=f"<p>We have successfully received your business document: <strong>{safe_filename}</strong> ({safe_doc_type}).</p>",
    )
    background.add_task(
        process_ai_extraction,
        "business",
        record.id,
        str(UPLOAD_DIR / storage_key),
        doc_type
    )
    return {
        "id":            record.id,
        "filename":      record.filename,
        "business_type": record.business_type,
        "storage_key":   record.storage_key,
        "tax_year":      record.tax_year,
    }


@router.delete("/business-documents/{doc_id}")
def delete_business_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    doc = db.query(BusinessDocument).filter(
        BusinessDocument.id == doc_id,
        BusinessDocument.deleted_at == None,
    ).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if doc.review_status in ("approved", "filed"):
        raise HTTPException(
            status_code=403,
            detail="Approved or filed documents are locked and cannot be deleted.",
        )

    logger.info(f"User {current_user.id} deleting business document {doc_id} (soft delete)")
    # Soft delete (Option B): Keep file in storage, only mark as deleted in DB
    doc.deleted_at = datetime.utcnow()
    db.commit()
    crud.log_action(db, "delete_business", user_id=current_user.id, target=f"business_doc:{doc_id}")
    return {"deleted": True}


# ─────────────────────────────────────────────
# Review status — admin persists approve/reject decisions
# ─────────────────────────────────────────────

@router.patch("/personal-documents/{doc_id}/review-status")
async def set_personal_review_status(
    doc_id: int,
    payload: ReviewStatusUpdate,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin sets approve/reject/pending on a personal document."""
    doc = db.query(PersonalDocument).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, target_user)

    prev_status = doc.review_status
    doc.review_status = payload.status
    doc.review_note   = payload.note
    db.commit()

    crud.log_action(
        db, f"review_{payload.status}",
        user_id=current_user.id,
        target=f"personal_doc:{doc_id}",
        detail=f"owner:{doc.user_id}" + (f" note:{payload.note}" if payload.note else ""),
    )

    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="personal",
        doc_id=doc.id,
        owner_user_id=doc.user_id,
        actor_id=current_user.id,
        actor_role="admin",
        action="status_updated",
        from_status=prev_status,
        to_status=payload.status,
        comment=payload.note,
        tax_year=doc.tax_year
    )
    db.add(event)
    db.commit()

    # Email client on rejection (Gap #3 fix)
    if payload.status == "rejected" and prev_status != "rejected":
        owner = db.query(User).filter_by(id=doc.user_id).first()
        if owner:
            safe_note = html.escape(payload.note) if payload.note else ""
            note_html = f"<p><strong>Reason:</strong> {safe_note}</p>" if safe_note else ""
            safe_owner_name = html.escape(owner.name or "Client")
            safe_filename = html.escape(doc.filename or "")
            background.add_task(
                send_email,
                to=owner.email,
                subject="Action Required: Document Rejected",
                body=f"""
                <p>Dear {safe_owner_name},</p>
                <p>Your personal document <strong>{safe_filename}</strong> (Tax Year {doc.tax_year}) has been <strong style='color:#c0392b;'>rejected</strong> by our team.</p>
                {note_html}
                <p>Please log in to your dashboard, review the reason, and re-upload a corrected document.</p>
                <p><a href='{FRONTEND_URL}/upload-personal' style='color:#0077c8;font-weight:600;'>Re-upload Personal Documents →</a></p>
                <p style='margin-top:20px;'>Kind regards,<br><strong>Support Team</strong></p>
                """,
            )

    return {"id": doc_id, "review_status": payload.status}


@router.patch("/business-documents/{doc_id}/review-status")
async def set_business_review_status(
    doc_id: int,
    payload: ReviewStatusUpdate,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin sets approve/reject/pending on a business document."""
    doc = db.query(BusinessDocument).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, target_user)

    prev_status = doc.review_status
    doc.review_status = payload.status
    doc.review_note   = payload.note
    db.commit()

    crud.log_action(
        db, f"review_{payload.status}",
        user_id=current_user.id,
        target=f"business_doc:{doc_id}",
        detail=f"owner:{doc.user_id}" + (f" note:{payload.note}" if payload.note else ""),
    )

    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="business",
        doc_id=doc.id,
        owner_user_id=doc.user_id,
        actor_id=current_user.id,
        actor_role="admin",
        action="status_updated",
        from_status=prev_status,
        to_status=payload.status,
        comment=payload.note,
        tax_year=doc.tax_year
    )
    db.add(event)
    db.commit()

    # Email client on rejection (Gap #3 fix)
    if payload.status == "rejected" and prev_status != "rejected":
        owner = db.query(User).filter_by(id=doc.user_id).first()
        if owner:
            safe_note = html.escape(payload.note) if payload.note else ""
            note_html = f"<p><strong>Reason:</strong> {safe_note}</p>" if safe_note else ""
            safe_owner_name = html.escape(owner.name or "Client")
            safe_filename = html.escape(doc.filename or "")
            background.add_task(
                send_email,
                to=owner.email,
                subject="Action Required: Document Rejected",
                body=f"""
                <p>Dear {safe_owner_name},</p>
                <p>Your business document <strong>{safe_filename}</strong> (Tax Year {doc.tax_year}) has been <strong style='color:#c0392b;'>rejected</strong> by our team.</p>
                {note_html}
                <p>Please log in to your dashboard, review the reason, and re-upload a corrected document.</p>
                <p><a href='{FRONTEND_URL}/upload-business' style='color:#0077c8;font-weight:600;'>Re-upload Business Documents →</a></p>
                <p style='margin-top:20px;'>Kind regards,<br><strong>Support Team</strong></p>
                """,
            )

    return {"id": doc_id, "review_status": payload.status}


@router.patch("/personal-documents/{doc_id}/extracted-data")
def update_personal_extracted_data(
    doc_id: int,
    payload: ExtractedDataUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin updates the AI extracted data (JSON) for a personal document."""
    doc = db.query(PersonalDocument).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, target_user)
    
    doc.extracted_data = payload.extracted_data
    db.commit()

    crud.log_action(db, "update_extracted_data", user_id=current_user.id, target=f"personal_doc:{doc_id}")
    return {"id": doc_id, "extracted_data": doc.extracted_data}


@router.patch("/business-documents/{doc_id}/extracted-data")
def update_business_extracted_data(
    doc_id: int,
    payload: ExtractedDataUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin updates the AI extracted data (JSON) for a business document."""
    doc = db.query(BusinessDocument).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, target_user)
    
    doc.extracted_data = payload.extracted_data
    db.commit()

    crud.log_action(db, "update_extracted_data", user_id=current_user.id, target=f"business_doc:{doc_id}")
    return {"id": doc_id, "extracted_data": doc.extracted_data}


# ─────────────────────────────────────────────
# Admin — all documents for one user
# ─────────────────────────────────────────────

@router.get("/admin/users/{user_id}/documents")
def get_user_all_documents(
    response: Response,
    user_id: int,
    tax_year: int | None = Query(None),
    status: str | None = Query(None),
    bookmarked: bool | None = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    response.headers["Cache-Control"] = "no-store"
    user = crud.get_user_by_id(db, user_id)
    assert_admin_can_access(current_user, user)

    logger.info(f"Admin {current_user.id} retrieving all documents for user {user_id}")

    pq = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == user_id, PersonalDocument.deleted_at == None
    )
    bq = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == user_id, BusinessDocument.deleted_at == None
    )

    if tax_year:
        pq = pq.filter(PersonalDocument.tax_year == tax_year)
        bq = bq.filter(BusinessDocument.tax_year == tax_year)
    if status:
        pq = pq.filter(PersonalDocument.review_status == status)
        bq = bq.filter(BusinessDocument.review_status == status)

    from app.models import AdminDocumentBookmark
    bookmarks = db.query(AdminDocumentBookmark).filter(
        AdminDocumentBookmark.admin_id == current_user.id
    ).all()
    bookmarked_personal = {b.doc_id for b in bookmarks if b.doc_kind == 'personal'}
    bookmarked_business = {b.doc_id for b in bookmarks if b.doc_kind == 'business'}

    personal_docs = pq.order_by(PersonalDocument.uploaded_at.desc()).all()
    business_docs = bq.order_by(BusinessDocument.uploaded_at.desc()).all()

    documents = []
    for d in personal_docs:
        is_bm = d.id in bookmarked_personal
        if bookmarked and not is_bm: continue
        documents.append({
            "id":            d.id,
            "table":         "personal",
            "doc_type":      d.doc_type,
            "filename":      d.filename,
            "storage_key":   d.storage_key,
            "uploaded_at":   d.uploaded_at.isoformat() + "Z" if d.uploaded_at else None,
            "tax_year":      d.tax_year,
            "review_status": d.review_status,
            "review_note":   d.review_note,
            "extracted_data": d.extracted_data,
            "bookmarked":    is_bm,
        })
    for d in business_docs:
        is_bm = d.id in bookmarked_business
        if bookmarked and not is_bm: continue
        documents.append({
            "id":            d.id,
            "table":         "business",
            "doc_type":      d.business_type,
            "filename":      d.filename,
            "storage_key":   d.storage_key,
            "uploaded_at":   d.uploaded_at.isoformat() + "Z" if d.uploaded_at else None,
            "tax_year":      d.tax_year,
            "review_status": d.review_status,
            "review_note":   d.review_note,
            "extracted_data": d.extracted_data,
            "bookmarked":    is_bm,
        })

    return {
        "user": {
            "id":    user.id,
            "name":  user.name,
            "email": user.email,
            "role":  user.role.value if hasattr(user.role, "value") else str(user.role),
            "assigned_admin_id": user.assigned_admin_id,
            "assigned_admin_name": user.assigned_admin.name if user.assigned_admin else None,
            "assigned_admin_email": user.assigned_admin.email if user.assigned_admin else None,
            "engagement_acknowledged_at": (
                user.engagement_acknowledged_at.isoformat()
                if user.engagement_acknowledged_at else None
            ),
        },
        "documents": documents,
    }


# ─────────────────────────────────────────────
# Admin — delete a user and all documents
# ─────────────────────────────────────────────

@router.delete("/admin/users/{user_id}")
def delete_user_completely(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Regular admins can only delete user-role accounts
    # Super_admin can delete admin or user accounts (but not other super_admins)
    if current_user.role == UserRole.admin and user.role != UserRole.user:
        raise HTTPException(
            status_code=403,
            detail="Admins can only delete regular user accounts"
        )
    if current_user.role == UserRole.super_admin and user.role == UserRole.super_admin:
        raise HTTPException(
            status_code=403,
            detail="Super admin accounts cannot be deleted through the dashboard"
        )

    logger.info(f"Admin {current_user.id} deleting user {user_id}")

    keys_to_delete = []

    try:
        # If deleted user is an admin who uploaded documents for other clients, disassociate them rather than deleting client deliverables!
        db.query(AdminDocument).filter(
            AdminDocument.uploaded_by == user_id,
            AdminDocument.user_id != user_id
        ).update({AdminDocument.uploaded_by: None}, synchronize_session=False)

        # Admin documents belonging to this user
        for doc in db.query(AdminDocument).filter(AdminDocument.user_id == user_id).all():
            if doc.storage_key:
                keys_to_delete.append(doc.storage_key)
            db.delete(doc)

        for doc in db.query(PersonalDocument).filter(PersonalDocument.user_id == user_id).all():
            if doc.storage_key:
                keys_to_delete.append(doc.storage_key)
            db.delete(doc)

        for doc in db.query(BusinessDocument).filter(BusinessDocument.user_id == user_id).all():
            if doc.storage_key:
                keys_to_delete.append(doc.storage_key)
            db.delete(doc)

        # Clean up legacy uploaded_files rows to avoid FK constraint errors on db.delete(user)
        from app.models import UploadedFile, ChatSession, ChatMessage
        db.query(UploadedFile).filter(UploadedFile.owner_id == user_id).delete()

        # Fix B5: Delete user chat history to prevent FK constraint errors
        sessions = db.query(ChatSession).filter(ChatSession.user_id == user_id).all()
        for session in sessions:
            db.query(ChatMessage).filter(ChatMessage.session_id == session.id).delete()
        db.query(ChatSession).filter(ChatSession.user_id == user_id).delete()

        # Collect IDs for bookmarks cleanup
        p_doc_ids = [doc.id for doc in db.query(PersonalDocument).filter(PersonalDocument.user_id == user_id).all()]
        b_doc_ids = [doc.id for doc in db.query(BusinessDocument).filter(BusinessDocument.user_id == user_id).all()]
        a_doc_ids = [doc.id for doc in db.query(AdminDocument).filter(AdminDocument.user_id == user_id).all()]

        # Manual cleanup for other tables without reliable ON DELETE CASCADE in older SQLite schemas
        from app.models import FilingDeadline, DocumentReviewEvent, AdminDocumentBookmark
        db.query(FilingDeadline).filter(FilingDeadline.user_id == user_id).delete()
        db.query(DocumentReviewEvent).filter(DocumentReviewEvent.owner_user_id == user_id).delete()
        
        # Delete bookmarks created by this user
        db.query(AdminDocumentBookmark).filter(AdminDocumentBookmark.admin_id == user_id).delete()
        
        # Delete bookmarks pointing to this user's documents
        if p_doc_ids:
            db.query(AdminDocumentBookmark).filter(AdminDocumentBookmark.doc_kind == "personal", AdminDocumentBookmark.doc_id.in_(p_doc_ids)).delete(synchronize_session=False)
        if b_doc_ids:
            db.query(AdminDocumentBookmark).filter(AdminDocumentBookmark.doc_kind == "business", AdminDocumentBookmark.doc_id.in_(b_doc_ids)).delete(synchronize_session=False)
        if a_doc_ids:
            db.query(AdminDocumentBookmark).filter(AdminDocumentBookmark.doc_kind == "admin", AdminDocumentBookmark.doc_id.in_(a_doc_ids)).delete(synchronize_session=False)

        # Delete embeddings
        try:
            delete_user_embeddings(user_id)
            logger.info(f"Deleted embeddings for user {user_id}")
        except Exception as emb_err:
            logger.error(f"Failed to delete embeddings for user {user_id}: {emb_err}")

        # Log before deleting the user (audit_logs.user_id FK is SET NULL, so logs survive)
        crud.log_action(db, "delete_user", user_id=current_user.id, target=f"user:{user_id}", detail=f"{user.email}")

        db.delete(user)
        db.commit()

        # Delete physical files ONLY after successful DB commit
        for k in keys_to_delete:
            delete_from_storage(k)
    except Exception as e:
        db.rollback()
        logger.error(f"User deletion failed for {user_id}: {e}")
        raise HTTPException(status_code=500, detail="Deletion failed. No changes were made.")

    return {"deleted": True, "user_id": user_id}


# ─────────────────────────────────────────────
# Batch upload notification — call once after all files uploaded (#11)
# ─────────────────────────────────────────────

@router.post("/notify-upload-complete")
@limiter.limit("5/minute")
async def notify_upload_complete(
    request: Request,
    payload: UploadCompleteNotify,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Send one summary email after a user finishes uploading all documents.
    Call this once from the frontend after the upload session is complete.
    Replaces the old per-file email approach.
    """
    admin_email = os.getenv("ADMIN_EMAIL")
    count       = payload.file_count
    category    = payload.doc_category

    safe_user_name = html.escape(current_user.name or "Sir/Ma'am")
    safe_category = html.escape(category.lower())
    safe_user_email = html.escape(current_user.email or "")

    background.add_task(
        send_email,
        to=current_user.email,
        subject=f"{category} Documents Uploaded",
        body=f"""
        <p>Dear {safe_user_name},</p>
        <p>We received <strong>{count}</strong> {safe_category}
           document{"s" if count != 1 else ""} from you.</p>
        <p>Our team will review {"them" if count != 1 else "it"} and update you shortly.</p>
        <br><strong>Support Team</strong>
        """,
    )
    admins = _get_recipient_admins(db, current_user)
    for admin in admins:
        background.add_task(
            send_email,
            to=admin.email,
            subject=f"New {category} Upload",
            body=f"<p><strong>{safe_user_email}</strong> uploaded "
                 f"{count} {safe_category} document{'s' if count != 1 else ''}.</p>",
        )
    return {"status": "notified"}


from pydantic import BaseModel

class NotifyApprovalRequest(BaseModel):
    user_id: int

@router.post("/notify/personal")
async def notify_personal_approval(
    payload: NotifyApprovalRequest,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, user)

    safe_name = html.escape(user.name or "Sir/Ma'am")
    background.add_task(
        send_email,
        to=user.email,
        subject="Personal Documents Approved",
        body=f"""
        <p>Dear {safe_name},</p>
        <p>Your personal documents have been successfully reviewed and approved.</p>
        <br><strong>Support Team</strong>
        """,
    )
    return {"status": "email_sent"}

@router.post("/notify/business")
async def notify_business_approval(
    payload: NotifyApprovalRequest,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, user)

    safe_name = html.escape(user.name or "Sir/Ma'am")
    background.add_task(
        send_email,
        to=user.email,
        subject="Business Documents Approved",
        body=f"""
        <p>Dear {safe_name},</p>
        <p>Your business documents have been successfully reviewed and approved.</p>
        <br><strong>Support Team</strong>
        """,
    )
    return {"status": "email_sent"}

# ─────────────────────────────────────────────
# Required Document Templates
# ─────────────────────────────────────────────

from app.models import RequiredDocumentTemplate

@router.get("/templates")
def list_templates(
    category: str | None = None,
    tax_year: int | None = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    query = db.query(RequiredDocumentTemplate)
    if category:
        query = query.filter(RequiredDocumentTemplate.category == category)
    if tax_year:
        query = query.filter(RequiredDocumentTemplate.tax_year == tax_year)
    templates = query.order_by(RequiredDocumentTemplate.id.asc()).all()

    results = []
    for t in templates:
        # Resolve the raw storage key, self-healing old rows that stored a
        # pre-baked presigned URL in file_url instead of a bare filename.
        raw_key = t.storage_key
        if not raw_key and t.file_url:
            # Legacy row: extract the filename from a URL like
            # "/api/upload/file/abc123.pdf?token=..."
            try:
                raw_key = t.file_url.split("/api/upload/file/")[1].split("?")[0]
                # Persist the self-healed key so next read skips this path
                t.storage_key = raw_key
                db.commit()
            except (IndexError, AttributeError):
                raw_key = None

        results.append({
            "id": t.id,
            "name": t.name,
            # Fresh presigned URL generated on every read — never stale
            # Fallback to legacy file_url for static paths like /images/...
            "download": get_presigned_url(raw_key) if raw_key else t.file_url,
        })
    return results

@router.post("/admin/templates")
async def upload_template(
    file: UploadFile = File(None),
    category: str = Form(...),
    tax_year: int = Form(...),
    name: str = Form(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    # Only super admin can manage templates
    if current_user.role != UserRole.super_admin:
        raise HTTPException(status_code=403, detail="Only super admins can manage templates")

    raw_key = None
    if file and file.filename:
        raw_key = await upload_to_storage(file)  # raw filename, e.g. "abc123.pdf"

    record = RequiredDocumentTemplate(
        category=category,
        tax_year=tax_year,
        name=name,
        storage_key=raw_key,   # store raw key; fresh URLs generated on every read
        file_url=None,         # no longer used for new rows
    )

    try:
        db.add(record)
        db.commit()
        db.refresh(record)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="A template with this name already exists for the given year.")

    return {
        "id": record.id,
        "name": record.name,
        "download": get_presigned_url(record.storage_key) if record.storage_key else None,
    }

@router.delete("/admin/templates/{template_id}")
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    if current_user.role != UserRole.super_admin:
        raise HTTPException(status_code=403, detail="Only super admins can manage templates")

    record = db.query(RequiredDocumentTemplate).filter_by(id=template_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Template not found")

    # Delete the physical file — prefer storage_key, fall back to legacy file_url path
    key_to_delete = record.storage_key
    if not key_to_delete and record.file_url:
        try:
            key_to_delete = record.file_url.split("/api/upload/file/")[1].split("?")[0]
        except (IndexError, AttributeError):
            key_to_delete = None

    db.delete(record)
    db.commit()

    if key_to_delete:
        delete_from_storage(key_to_delete)
    return {"deleted": True}

from fastapi.responses import StreamingResponse
import csv
import io
import json

@router.get("/admin/users/{user_id}/export")
def export_user_documents_excel(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Export all documents for a user as separate Excel files in a ZIP archive."""
    import io
    import zipfile
    import json as _json
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment

    user = db.query(User).filter(User.id == user_id).first()
    assert_admin_can_access(current_user, user)

    personal_docs = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == user_id, PersonalDocument.deleted_at == None
    ).all()
    business_docs = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == user_id, BusinessDocument.deleted_at == None
    ).all()

    def sanitize_val(v):
        s = str(v)
        if s.startswith(('=', '+', '-', '@')):
            return "'" + s
        return s

    import re
    raw_name = user.name or user.email.split('@')[0]
    safe_user_name = re.sub(r'[^a-zA-Z0-9_\- ]', '_', raw_name).strip()

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "a", zipfile.ZIP_DEFLATED, False) as zip_file:
        for docs, prefix in [(personal_docs, "Personal"), (business_docs, "Business")]:
            for d in docs:
                wb = Workbook()
                ws = wb.active
                ws.title = "AI Summary"
                ws.append(["Field", "Value"])
                
                header_font = Font(bold=True, color="FFFFFF")
                header_fill = PatternFill(start_color="2C7A5B", end_color="2C7A5B", fill_type="solid")
                for cell in ws[1]:
                    cell.font = header_font
                    cell.fill = header_fill

                ws.append(["ID", f"{prefix[0]}-{d.id}"])
                doc_type_val = getattr(d, 'doc_type', getattr(d, 'business_type', 'Unknown'))
                ws.append(["Type", sanitize_val(doc_type_val)])
                ws.append(["Filename", sanitize_val(d.filename)])
                ws.append(["Tax Year", d.tax_year or ""])
                ws.append(["Status", sanitize_val(d.review_status or "")])

                if d.extracted_data:
                    ws.append([])
                    ws.append(["--- Extracted AI Data ---", ""])
                    try:
                        data = _json.loads(d.extracted_data) if isinstance(d.extracted_data, str) else d.extracted_data
                        if isinstance(data, dict):
                            for k, v in data.items():
                                val_str = str(v)
                                if isinstance(v, list):
                                    val_str = "; ".join(map(str, v))
                                elif isinstance(v, dict):
                                    val_str = _json.dumps(v)
                                ws.append([sanitize_val(str(k)), sanitize_val(val_str)])
                    except Exception:
                        ws.append(["Error parsing data", ""])

                ws.column_dimensions['A'].width = 30
                ws.column_dimensions['B'].width = 60

                excel_buffer = io.BytesIO()
                wb.save(excel_buffer)
                excel_buffer.seek(0)
                
                safe_filename = d.filename.replace("/", "_").replace("\\", "_")
                file_name = f"{safe_user_name}/{prefix}_{d.id}_{safe_filename}.xlsx"
                zip_file.writestr(file_name, excel_buffer.read())

    zip_buffer.seek(0)
    headers = {
        "Content-Disposition": f'attachment; filename="{safe_user_name}_excel_summaries.zip"',
        "Content-Type": "application/zip",
    }
    return StreamingResponse(zip_buffer, headers=headers)


@router.get("/admin/users/{user_id}/export-zip")
def export_user_documents_zip(
    user_id: int,
    tax_year: int | None = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    target_user = db.query(User).filter(User.id == user_id).first()
    assert_admin_can_access(current_user, target_user)

    pq = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == user_id, PersonalDocument.deleted_at == None
    )
    bq = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == user_id, BusinessDocument.deleted_at == None
    )
    aq = db.query(AdminDocument).filter(
        AdminDocument.user_id == user_id, AdminDocument.deleted_at == None
    )

    if tax_year:
        pq = pq.filter(PersonalDocument.tax_year == tax_year)
        bq = bq.filter(BusinessDocument.tax_year == tax_year)

    p_docs = pq.all()
    b_docs = bq.all()
    a_docs = aq.all()

    import zipfile
    import io
    import re

    raw_name = target_user.name or target_user.email.split('@')[0]
    safe_user_name = re.sub(r'[^a-zA-Z0-9_\- ]', '_', raw_name).strip()

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        for docs, prefix in [(p_docs, "Personal"), (b_docs, "Business"), (a_docs, "Admin")]:
            for doc in docs:
                if doc.storage_key:
                    s_key = doc.storage_key
                    if s_key.startswith("uploads/"):
                        s_key = s_key.split("uploads/")[1]
                    file_path = UPLOAD_DIR / s_key
                    if file_path.exists():
                        # Make sure filename is safe and unique
                        filename = doc.filename or "document"
                        zip_file.write(file_path, f"{safe_user_name}/{prefix}/{doc.id}_{filename}")

    zip_buffer.seek(0)

    filename = f"{safe_user_name}_documents_{tax_year if tax_year else 'all'}.zip"

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# ─────────────────────────────────────────────
# Bookmarks
# ─────────────────────────────────────────────

@router.get("/bookmarks")
def get_bookmarks(
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    from app.models import AdminDocumentBookmark, PersonalDocument, BusinessDocument, AdminDocument, User
    bookmarks = db.query(AdminDocumentBookmark).filter_by(
        admin_id=current_user.id
    ).all()
    
    docs = []
    for b in bookmarks:
        if b.doc_kind == 'personal':
            d = db.query(PersonalDocument).get(b.doc_id)
            if d and not d.deleted_at:
                u = db.query(User).get(d.user_id)
                docs.append({"id": d.id, "type": "personal", "doc_name": d.doc_type, "filename": d.filename, "uploaded_at": d.uploaded_at.isoformat() if d.uploaded_at else None, "user_name": u.name if u else "Unknown", "user_id": d.user_id, "storage_key": d.storage_key})
        elif b.doc_kind == 'business':
            d = db.query(BusinessDocument).get(b.doc_id)
            if d and not d.deleted_at:
                u = db.query(User).get(d.user_id)
                docs.append({"id": d.id, "type": "business", "doc_name": d.business_type, "filename": d.filename, "uploaded_at": d.uploaded_at.isoformat() if d.uploaded_at else None, "user_name": u.name if u else "Unknown", "user_id": d.user_id, "storage_key": d.storage_key})
        elif b.doc_kind == 'admin':
            d = db.query(AdminDocument).get(b.doc_id)
            if d and not d.deleted_at:
                u = db.query(User).get(d.user_id)
                docs.append({"id": d.id, "type": "admin", "doc_name": d.doc_label, "filename": d.filename, "uploaded_at": d.uploaded_at.isoformat() if d.uploaded_at else None, "user_name": u.name if u else "Unknown", "user_id": d.user_id, "storage_key": d.storage_key})
                
    return {"bookmarks": docs}

@router.put("/bookmarks/{doc_kind}/{doc_id}")
def add_bookmark(
    doc_kind: str,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    if doc_kind not in ['admin', 'personal', 'business']:
        raise HTTPException(status_code=400, detail="Invalid doc_kind")
        
    from app.models import AdminDocumentBookmark
    existing = db.query(AdminDocumentBookmark).filter_by(
        admin_id=current_user.id,
        doc_kind=doc_kind,
        doc_id=doc_id
    ).first()
    
    if not existing:
        bm = AdminDocumentBookmark(
            admin_id=current_user.id,
            doc_kind=doc_kind,
            doc_id=doc_id
        )
        db.add(bm)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(status_code=400, detail="Bookmark failed")
            
    return {"status": "ok", "bookmarked": True}


@router.delete("/bookmarks/{doc_kind}/{doc_id}")
def remove_bookmark(
    doc_kind: str,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    from app.models import AdminDocumentBookmark
    existing = db.query(AdminDocumentBookmark).filter_by(
        admin_id=current_user.id,
        doc_kind=doc_kind,
        doc_id=doc_id
    ).first()
    
    if existing:
        db.delete(existing)
        db.commit()
        
    return {"status": "ok", "bookmarked": False}

