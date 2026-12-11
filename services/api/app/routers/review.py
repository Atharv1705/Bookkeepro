import os
import html
from datetime import date, datetime, timedelta
import logging
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session
from app.models import AdminDocument, User, UserRole, FilingDeadline
from app.db import get_db
from app.utils.emailer import send_email
from app import crud
from app.auth.security import get_current_user, require_admin, assert_admin_can_access
from app.schemas import SubmitReviewRequest, NotifyUserRequest, AdminDocResponseRequest

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/review", tags=["review"])

DASHBOARD_LINK = f"{os.getenv('FRONTEND_URL', 'https://aicpa.duckdns.org')}/dashboard"


# ─────────────────────────────────────────────
# Admin submits user documents for review
# ─────────────────────────────────────────────

@router.post("/submit")
async def submit_review(
    payload: SubmitReviewRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Notify the user their documents have been submitted for review. Admin only."""
    user = crud.get_user_by_id(db, payload.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, user)

    safe_name = html.escape(user.name or "Sir/Ma'am")
    email_sent = await send_email(
        to=user.email,
        subject="Documents Ready for Review",
        body=f"""
        <p>Dear {safe_name},</p>
        <p>Your documents have been successfully submitted and are pending review.</p>
        <p>
          <a href="{DASHBOARD_LINK}"
             style="color:#0077c8;font-weight:600;text-decoration:none;">
            👉 Go to Dashboard
          </a>
        </p>
        <p style="margin-top:20px;">Kind regards,<br><strong>Support Team</strong></p>
        """
    )

    logger.info(f"Admin {current_user.id} submitted review for user {payload.user_id}")
    return {"status": "submitted", "email_sent": email_sent}


# ─────────────────────────────────────────────
# Admin sends approval / rejection notification
# ─────────────────────────────────────────────

@router.post("/notify-user")
async def notify_user_review(
    payload: NotifyUserRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Send document review result (approved/rejected + timeline) to the user. Admin only."""
    user = crud.get_user_by_id(db, payload.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, user)

    approved_html = "".join(f"<li>{html.escape(str(item))}</li>" for item in payload.approved) or "<li>None</li>"
    rejected_html = "".join(f"<li>{html.escape(str(item))}</li>" for item in payload.rejected) or "<li>None</li>"
    safe_name = html.escape(user.name or "Sir/Ma'am")

    body = f"""
    <p>Dear {safe_name},</p>
    <p>Your uploaded documents have been reviewed.</p>

    <p><strong>Approved Documents</strong></p>
    <ul>{approved_html}</ul>

    <p><strong>Rejected Documents</strong></p>
    <ul>{rejected_html}</ul>

    <p><strong>Estimated Filing Timeline:</strong></p>
    <ul>
      <li>Personal Documents: {payload.personal_timeline} days</li>
      <li>Business Documents: {payload.business_timeline} days</li>
    </ul>

    <p>Kind regards,<br><strong>Support Team</strong></p>
    """

    await send_email(to=user.email, subject="Document Review Update", body=body)
    logger.info(f"Admin {current_user.id} sent review notification to user {payload.user_id}")

    # Save / reset filing deadlines if timelines were provided
    today = date.today()
    for doc_type, days in [("personal", payload.personal_timeline), ("business", payload.business_timeline)]:
        if days and days > 0:
            existing = db.query(FilingDeadline).filter(
                FilingDeadline.user_id == payload.user_id,
                FilingDeadline.doc_type == doc_type,
            ).first()
            if existing:
                # Reset the deadline and clear reminder flags
                existing.deadline_date = today + timedelta(days=days)
                existing.days_given = days
                existing.notified_7d = False
                existing.notified_1d = False
            else:
                db.add(FilingDeadline(
                    user_id=payload.user_id,
                    doc_type=doc_type,
                    deadline_date=today + timedelta(days=days),
                    days_given=days,
                ))
    db.commit()

    return {"status": "notified"}


# ─────────────────────────────────────────────
# User responds to an admin-uploaded return
# ─────────────────────────────────────────────

@router.post("/admin-doc-response")
async def admin_doc_response(
    payload: AdminDocResponseRequest,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """User approves or rejects an admin-uploaded document. Users only."""
    if current_user.role != UserRole.user:
        raise HTTPException(status_code=403, detail="Users only")

    doc = db.query(AdminDocument).filter_by(id=payload.doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Verify this doc belongs to the current user
    if doc.user_id != current_user.id:
        logger.warning(
            f"User {current_user.id} tried to respond to doc {payload.doc_id} "
            f"belonging to user {doc.user_id}"
        )
        raise HTTPException(status_code=403, detail="Not authorized")

    if doc.review_status != "sent_for_approval":
        raise HTTPException(
            status_code=400,
            detail="Document is not ready for client review. Status must be 'sent_for_approval'."
        )

    if payload.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Status must be 'approved' or 'rejected'")
        
    doc.review_status = payload.status
    doc.reviewed_at = datetime.utcnow()
    if payload.reason:
        doc.review_note = payload.reason
    db.commit()
    
    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="admin",
        doc_id=doc.id,
        owner_user_id=doc.user_id,
        actor_id=current_user.id,
        actor_role="user",
        action=payload.status,
        to_status=payload.status,
        comment=payload.reason,
        tax_year=doc.tax_year
    )
    db.add(event)
    db.commit()

    admin = db.query(User).filter_by(id=doc.uploaded_by).first() if doc.uploaded_by else None
    if not admin and current_user.assigned_admin_id:
        admin = db.query(User).filter_by(id=current_user.assigned_admin_id).first()
    admin_email = admin.email if admin else os.getenv("ADMIN_EMAIL")

    if admin_email:
        safe_email = html.escape(current_user.email or "")
        safe_label = html.escape(doc.doc_label or "")
        body = f"""
        <p>Dear Admin,</p>
        <p>User <b>{safe_email}</b> has <b>{payload.status.upper()}</b> the document:</p>
        <p><b>{safe_label}</b></p>
        """
        if payload.status == "rejected" and payload.reason:
            body += f"<p><strong>Reason:</strong></p><p>{html.escape(payload.reason)}</p>"

        body += "<p style='margin-top:20px;'>Admin Portal</p>"

        background.add_task(
            send_email,
            to=admin_email,
            subject=f"Admin Return Status {payload.status.capitalize()}",
            body=body,
        )

    logger.info(f"User {current_user.id} {payload.status} admin doc {payload.doc_id}")
    return {"status": "notified", "review_status": doc.review_status}
    
# ─────────────────────────────────────────────
# Update Status and History
# ─────────────────────────────────────────────

@router.get("/history/{doc_kind}/{doc_id}")
def get_document_review_history(
    doc_kind: str,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    from app.models import DocumentReviewEvent
    events = db.query(DocumentReviewEvent).filter_by(
        doc_kind=doc_kind,
        doc_id=doc_id
    ).order_by(DocumentReviewEvent.created_at.asc()).all()
    
    # If standard user, verify ownership
    if current_user.role == UserRole.user:
        if not events or events[0].owner_user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Unauthorized")
            
    return {
        "history": [
            {
                "id": e.id,
                "actor_role": e.actor_role,
                "action": e.action,
                "to_status": e.to_status,
                "note": e.comment,
                "created_at": e.created_at.isoformat() + "Z" if e.created_at else None
            } for e in events
        ]
    }

from pydantic import BaseModel
class StatusUpdateRequest(BaseModel):
    status: str
    note: str | None = None


_DOC_TRANSITIONS = {
    "personal": {
        "draft": {"pending", "approved", "rejected"},
        "uploaded": {"pending", "approved", "rejected"},
        "pending": {"pending", "approved", "rejected"},
        "rejected": {"pending", "approved", "rejected"},
        "approved": {"approved", "filed", "rejected", "pending"},
        "filed": {"filed"},
    },
    "business": {
        "draft": {"pending", "approved", "rejected"},
        "uploaded": {"pending", "approved", "rejected"},
        "pending": {"pending", "approved", "rejected"},
        "rejected": {"pending", "approved", "rejected"},
        "approved": {"approved", "filed", "rejected", "pending"},
        "filed": {"filed"},
    },
    "admin": {
        "pending": {"pending", "sent_for_approval"},
        "sent_for_approval": {"sent_for_approval", "pending", "approved", "rejected"},
        "rejected": {"rejected", "pending", "sent_for_approval"},
        "approved": {"approved", "filed", "sent_for_approval", "rejected"},
        "filed": {"filed"},
    },
}


def _close_satisfied_deadlines(db: Session, user_id: int) -> list[str]:
    """Delete FilingDeadline records once all active docs in that category are filed."""
    from app.models import PersonalDocument, BusinessDocument

    closed_types: list[str] = []
    for doc_type, model_cls in [("personal", PersonalDocument), ("business", BusinessDocument)]:
        has_filed = db.query(model_cls.id).filter(
            model_cls.user_id == user_id,
            model_cls.deleted_at == None,
            model_cls.review_status == "filed",
        ).first()
        has_open = db.query(model_cls.id).filter(
            model_cls.user_id == user_id,
            model_cls.deleted_at == None,
            model_cls.review_status != "filed",
        ).first()
        if has_filed and not has_open:
            deleted = db.query(FilingDeadline).filter(
                FilingDeadline.user_id == user_id,
                FilingDeadline.doc_type == doc_type,
            ).delete(synchronize_session=False)
            if deleted:
                closed_types.append(doc_type)
    return closed_types


@router.put("/status/{doc_kind}/{doc_id}")
def update_document_status(
    doc_kind: str,
    doc_id: int,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin),
):
    from app.models import PersonalDocument, BusinessDocument, DocumentReviewEvent
    model_map = {
        'admin': AdminDocument,
        'personal': PersonalDocument,
        'business': BusinessDocument
    }
    if doc_kind not in model_map:
        raise HTTPException(status_code=400, detail="Invalid doc_kind")

    ALLOWED_STATUSES = {"approved", "rejected", "pending", "sent_for_approval", "uploaded", "filed"}
    if payload.status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{payload.status}'. Must be one of: {', '.join(sorted(ALLOWED_STATUSES))}"
        )

    doc = db.query(model_map[doc_kind]).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    target_user = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, target_user)

    current_status = doc.review_status or "pending"
    if current_status == "filed" and payload.status != "filed":
        raise HTTPException(
            status_code=400,
            detail="Filed documents are locked and cannot change status."
        )

    valid_next = _DOC_TRANSITIONS[doc_kind].get(current_status, set())
    if payload.status not in valid_next:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status transition for {doc_kind} document: '{current_status}' -> '{payload.status}'."
        )

    prev_status = doc.review_status
    doc.review_status = payload.status
    if payload.note is not None:
        doc.review_note = payload.note
    if payload.status == 'approved':
        doc.reviewed_at = datetime.utcnow()

    if payload.status == "filed":
        _close_satisfied_deadlines(db, doc.user_id)

    db.commit()

    event = DocumentReviewEvent(
        doc_kind=doc_kind,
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

    return {"status": "ok", "review_status": doc.review_status}


@router.get("/user-history/{user_id}")
def get_user_dossier_history(
    user_id: int,
    limit: int = 80,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Unified timeline combining DocumentReviewEvent and scoped AuditLog for a client."""
    from sqlalchemy import or_
    from app.models import AuditLog, PersonalDocument, BusinessDocument, DocumentReviewEvent

    target_user = crud.get_user_by_id(db, user_id)
    assert_admin_can_access(current_user, target_user)

    events = (
        db.query(DocumentReviewEvent)
        .filter(DocumentReviewEvent.owner_user_id == user_id)
        .order_by(DocumentReviewEvent.created_at.desc())
        .limit(min(limit, 200))
        .all()
    )

    actor_ids = {e.actor_id for e in events if e.actor_id}
    p_ids = [e.doc_id for e in events if e.doc_kind == "personal"]
    b_ids = [e.doc_id for e in events if e.doc_kind == "business"]
    a_ids = [e.doc_id for e in events if e.doc_kind == "admin"]

    p_map = {d.id: d for d in db.query(PersonalDocument).filter(PersonalDocument.id.in_(p_ids)).all()} if p_ids else {}
    b_map = {d.id: d for d in db.query(BusinessDocument).filter(BusinessDocument.id.in_(b_ids)).all()} if b_ids else {}
    a_map = {d.id: d for d in db.query(AdminDocument).filter(AdminDocument.id.in_(a_ids)).all()} if a_ids else {}

    # Also include AuditLog entries performed BY or TARGETING this client or their docs
    all_p = [d.id for d in db.query(PersonalDocument.id).filter(PersonalDocument.user_id == user_id).all()]
    all_b = [d.id for d in db.query(BusinessDocument.id).filter(BusinessDocument.user_id == user_id).all()]
    all_a = [d.id for d in db.query(AdminDocument.id).filter(AdminDocument.user_id == user_id).all()]
    target_keys = (
        [f"user:{user_id}"]
        + [f"personal_doc:{i}" for i in all_p]
        + [f"business_doc:{i}" for i in all_b]
        + [f"admin_doc:{i}" for i in all_a]
    )

    audit_rows = (
        db.query(AuditLog)
        .filter(or_(AuditLog.user_id == user_id, AuditLog.target.in_(target_keys)))
        .order_by(AuditLog.created_at.desc())
        .limit(min(limit, 200))
        .all()
    )
    actor_ids.update(l.user_id for l in audit_rows if l.user_id)
    actors = {u.id: u for u in db.query(User).filter(User.id.in_(actor_ids)).all()} if actor_ids else {}

    timeline = []
    for e in events:
        actor = actors.get(e.actor_id)
        doc_obj = (p_map if e.doc_kind == "personal" else b_map if e.doc_kind == "business" else a_map).get(e.doc_id)
        doc_name = (
            getattr(doc_obj, "doc_label", None)
            or getattr(doc_obj, "doc_type", None)
            or getattr(doc_obj, "business_type", None)
            or f"{e.doc_kind} #{e.doc_id}"
        )
        timeline.append({
            "id": f"rev-{e.id}",
            "source": "review_event",
            "action": e.action,
            "doc_kind": e.doc_kind,
            "doc_name": doc_name,
            "from_status": e.from_status,
            "to_status": e.to_status,
            "detail": e.comment or (f"{doc_name}: {e.from_status + ' -> ' if e.from_status else ''}{e.to_status or ''}".strip()),
            "actor_role": e.actor_role,
            "actor_name": (actor.name or actor.email) if actor else ("System" if not e.actor_id else f"User #{e.actor_id}"),
            "tax_year": e.tax_year,
            "created_at": e.created_at.isoformat() + "Z" if e.created_at else None,
        })

    for l in audit_rows:
        actor = actors.get(l.user_id)
        role_val = actor.role.value if (actor and hasattr(actor.role, "value")) else (str(actor.role) if actor else "system")
        timeline.append({
            "id": f"aud-{l.id}",
            "source": "audit_log",
            "action": l.action,
            "target": l.target,
            "detail": l.detail or l.target,
            "actor_role": role_val,
            "actor_name": (actor.name or actor.email) if actor else "System",
            "ip_address": l.ip_address,
            "created_at": l.created_at.isoformat() + "Z" if l.created_at else None,
        })

    timeline.sort(key=lambda item: item.get("created_at") or "", reverse=True)
    return timeline[:limit]

# ─────────────────────────────────────────────
# Get filing deadlines for a user
# ─────────────────────────────────────────────

@router.get("/my-deadlines")
def get_my_filing_deadlines(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    from app.models import FilingDeadline
    closed = _close_satisfied_deadlines(db, current_user.id)
    if closed:
        db.commit()
    deadlines = db.query(FilingDeadline).filter(FilingDeadline.user_id == current_user.id).all()
    today = date.today()
    result = []
    for dl in deadlines:
        days_left = (dl.deadline_date - today).days
        result.append({
            "id": dl.id,
            "doc_type": dl.doc_type,
            "deadline_date": dl.deadline_date.isoformat(),
            "days_given": dl.days_given,
            "days_left": days_left,
            "is_overdue": days_left < 0,
        })
    return result


@router.get("/deadlines/{user_id}")
def get_filing_deadlines(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    is_admin = current_user.role in ("admin", "super_admin") or (
        hasattr(current_user.role, "value") and current_user.role.value in ("admin", "super_admin")
    )
    if is_admin:
        target_user = crud.get_user_by_id(db, user_id)
        assert_admin_can_access(current_user, target_user)
    elif current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to view these deadlines")

    from app.models import FilingDeadline
    closed = _close_satisfied_deadlines(db, user_id)
    if closed:
        db.commit()
    deadlines = db.query(FilingDeadline).filter(FilingDeadline.user_id == user_id).all()
    today = date.today()
    result = []
    for dl in deadlines:
        days_left = (dl.deadline_date - today).days
        result.append({
            "id": dl.id,
            "doc_type": dl.doc_type,
            "deadline_date": dl.deadline_date.isoformat(),
            "days_given": dl.days_given,
            "days_left": days_left,
            "is_overdue": days_left < 0,
        })
    return result


# ─────────────────────────────────────────────
# Gap #1: Admin sends a return to client for approval
# ─────────────────────────────────────────────

class SendReturnRequest(BaseModel if False else object):
    pass

from pydantic import BaseModel as _BM

class SendReturnPayload(_BM):
    doc_id: int
    note: str = ""


@router.post("/send-return-for-approval")
async def send_return_for_approval(
    payload: SendReturnPayload,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin marks an admin doc as 'sent_for_approval' and emails the client. Admin only."""
    doc = db.query(AdminDocument).filter_by(id=payload.doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    client = crud.get_user_by_id(db, doc.user_id)
    assert_admin_can_access(current_user, client)

    if doc.review_status == "filed":
        raise HTTPException(status_code=400, detail="Filed documents cannot be re-opened for approval.")

    prev_status = doc.review_status
    doc.review_status = "sent_for_approval"
    if payload.note:
        doc.review_note = payload.note
    db.commit()

    crud.log_action(
        db, "sent_return_for_approval",
        user_id=current_user.id,
        target=f"admin_doc:{doc.id}",
        detail=f"client:{doc.user_id}",
    )

    from app.models import DocumentReviewEvent
    event = DocumentReviewEvent(
        doc_kind="admin",
        doc_id=doc.id,
        owner_user_id=doc.user_id,
        actor_id=current_user.id,
        actor_role="admin",
        action="sent_for_approval",
        from_status=prev_status,
        to_status="sent_for_approval",
        comment=payload.note or None,
        tax_year=doc.tax_year,
    )
    db.add(event)
    db.commit()

    if client:
        safe_note = html.escape(payload.note) if payload.note else ""
        note_html = f"<p><em>{safe_note}</em></p>" if safe_note else ""
        safe_name = html.escape(client.name or "Client")
        safe_label = html.escape(doc.doc_label or "")
        background.add_task(
            send_email,
            to=client.email,
            subject="Action Required: Please Review Your Tax Return",
            body=f"""
            <p>Dear {safe_name},</p>
            <p>Your tax professional has prepared a document for your review:</p>
            <p><strong>{safe_label}</strong> (Tax Year {doc.tax_year or 'N/A'})</p>
            {note_html}
            <p>Please log in to your dashboard to review, approve, or request changes.</p>
            <p><a href='{DASHBOARD_LINK}' style='color:#2c7a5b;font-weight:600;font-size:15px;'>Review Now →</a></p>
            <p style='margin-top:20px;'>Kind regards,<br><strong>Support Team</strong></p>
            """,
        )

    return {"status": "sent", "doc_id": doc.id, "review_status": doc.review_status}


# ─────────────────────────────────────────────
# Gap #5: Mark a user's filing as fully filed/locked
# ─────────────────────────────────────────────

class MarkFiledPayload(_BM):
    user_id: int
    tax_year: int
    note: str = ""


@router.post("/mark-filed")
async def mark_filing_complete(
    payload: MarkFiledPayload,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    """Admin marks all approved docs for a user/year as 'filed'. Sends confirmation email."""
    client = crud.get_user_by_id(db, payload.user_id)
    if not client:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, client)

    from app.models import PersonalDocument, BusinessDocument, DocumentReviewEvent

    personal_docs = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == payload.user_id,
        PersonalDocument.tax_year == payload.tax_year,
        PersonalDocument.deleted_at == None,
        PersonalDocument.review_status == "approved",
    ).all()
    business_docs = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == payload.user_id,
        BusinessDocument.tax_year == payload.tax_year,
        BusinessDocument.deleted_at == None,
        BusinessDocument.review_status == "approved",
    ).all()
    admin_docs = db.query(AdminDocument).filter(
        AdminDocument.user_id == payload.user_id,
        AdminDocument.tax_year == payload.tax_year,
        AdminDocument.deleted_at == None,
        AdminDocument.review_status == "approved",
    ).all()

    for doc in personal_docs:
        doc.review_status = "filed"
        db.add(DocumentReviewEvent(
            doc_kind="personal", doc_id=doc.id, owner_user_id=doc.user_id,
            actor_id=current_user.id, actor_role="admin", action="filed",
            from_status="approved", to_status="filed",
            comment=payload.note or None, tax_year=doc.tax_year,
        ))
    for doc in business_docs:
        doc.review_status = "filed"
        db.add(DocumentReviewEvent(
            doc_kind="business", doc_id=doc.id, owner_user_id=doc.user_id,
            actor_id=current_user.id, actor_role="admin", action="filed",
            from_status="approved", to_status="filed",
            comment=payload.note or None, tax_year=doc.tax_year,
        ))
    for doc in admin_docs:
        doc.review_status = "filed"
        db.add(DocumentReviewEvent(
            doc_kind="admin", doc_id=doc.id, owner_user_id=doc.user_id,
            actor_id=current_user.id, actor_role="admin", action="filed",
            from_status="approved", to_status="filed",
            comment=payload.note or None, tax_year=doc.tax_year,
        ))

    # Clear open filing deadlines for categories that are now filed (or have filed docs & zero open docs)
    deadlines_closed = _close_satisfied_deadlines(db, payload.user_id)
    if personal_docs or admin_docs:
        deadlines_deleted = db.query(FilingDeadline).filter(
            FilingDeadline.user_id == payload.user_id,
            FilingDeadline.doc_type == "personal",
        ).delete(synchronize_session=False)
        if deadlines_deleted and "personal" not in deadlines_closed:
            deadlines_closed.append("personal")
    if business_docs or admin_docs:
        deadlines_deleted = db.query(FilingDeadline).filter(
            FilingDeadline.user_id == payload.user_id,
            FilingDeadline.doc_type == "business",
        ).delete(synchronize_session=False)
        if deadlines_deleted and "business" not in deadlines_closed:
            deadlines_closed.append("business")

    db.commit()

    crud.log_action(
        db, "filing_complete",
        user_id=current_user.id,
        target=f"user:{payload.user_id}",
        detail=f"tax_year:{payload.tax_year} personal:{len(personal_docs)} business:{len(business_docs)} admin:{len(admin_docs)}",
    )
    if client:
        safe_note = html.escape(payload.note) if payload.note else ""
        note_html = f"<p><em>{safe_note}</em></p>" if safe_note else ""
        safe_name = html.escape(client.name or "Client")
        background.add_task(
            send_email,
            to=client.email,
            subject=f"Your {payload.tax_year} Tax Return Has Been Filed",
            body=f"""
            <p>Dear {safe_name},</p>
            <p>Great news! Your <strong>{payload.tax_year}</strong> tax return has been successfully filed.</p>
            <p>Total documents filed: {len(personal_docs) + len(business_docs) + len(admin_docs)}</p>
            {note_html}
            <p>You can view the status in your dashboard at any time.</p>
            <p><a href='{DASHBOARD_LINK}' style='color:#2c7a5b;font-weight:600;'>Go to Dashboard →</a></p>
            <p style='margin-top:20px;'>Thank you.<br><strong>Support Team</strong></p>
            """,
        )

    return {
        "status": "filed",
        "user_id": payload.user_id,
        "tax_year": payload.tax_year,
        "personal_filed": len(personal_docs),
        "business_filed": len(business_docs),
        "admin_filed": len(admin_docs),
        "deadlines_closed": deadlines_closed,
    }
