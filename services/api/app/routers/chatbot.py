import logging
import json
import uuid
from datetime import datetime, date, timezone
from fastapi import APIRouter, Depends, Request, Query
from fastapi.responses import StreamingResponse
from app.limiter import limiter
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
import os
import requests
from pydantic import BaseModel, field_validator
from fastapi import HTTPException
from app.models import (
    PersonalDocument,
    BusinessDocument,
    AdminDocument,
    User,
    UserRole,
    AuditLog,
    ChatSession,
    ChatMessage as DBChatMessage,
)
from app.db import get_db
from app.auth.security import get_current_user, require_admin, assert_admin_can_access

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chatbot", tags=["chatbot"])

CHAT_MODEL = os.getenv("CHAT_MODEL", "meta-llama/llama-3.3-70b-instruct")

# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# User: doc status (also includes extracted data so user can ask about fields)
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
@router.get("/doc-status")
def get_doc_status(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    personal = (
        db.query(PersonalDocument)
        .filter(PersonalDocument.user_id == current_user.id, PersonalDocument.deleted_at == None)
        .order_by(PersonalDocument.tax_year.desc(), PersonalDocument.uploaded_at.desc())
        .all()
    )
    business = (
        db.query(BusinessDocument)
        .filter(BusinessDocument.user_id == current_user.id, BusinessDocument.deleted_at == None)
        .order_by(BusinessDocument.tax_year.desc(), BusinessDocument.uploaded_at.desc())
        .all()
    )

    personal_list = [
        {"doc_type": d.doc_type, "status": d.review_status, "note": d.review_note,
         "tax_year": d.tax_year, "filename": d.filename,
         "extracted_summary": _summarize_extracted(d.extracted_data)}
        for d in personal
    ]
    business_list = [
        {"business_type": d.business_type, "status": d.review_status, "note": d.review_note,
         "tax_year": d.tax_year, "filename": d.filename,
         "extracted_summary": _summarize_extracted(d.extracted_data)}
        for d in business
    ]

    all_docs = personal_list + business_list
    summary = {
        "total":    len(all_docs),
        "pending":  sum(1 for d in all_docs if d["status"] == "pending"),
        "approved": sum(1 for d in all_docs if d["status"] == "approved"),
        "rejected": sum(1 for d in all_docs if d["status"] == "rejected"),
    }

    msg_lines = []
    if summary["total"] == 0:
        msg_lines.append("You have not uploaded any documents yet.")
    else:
        msg_lines.append(f"You have uploaded **{summary['total']}** documents in total.")
        if summary["pending"]:
            msg_lines.append(f"\n• **{summary['pending']}** pending review.")
        if summary["approved"]:
            msg_lines.append(f"\n• **{summary['approved']}** approved.")
        if summary["rejected"]:
            msg_lines.append(f"\n• **{summary['rejected']}** rejected. Please check the upload pages for notes.")

    return {"personal": personal_list, "business": business_list, "summary": summary,
            "message": "".join(msg_lines)}


def _summarize_extracted(extracted_data: dict | None) -> str:
    if not extracted_data:
        return ""
    skip = {"_meta", "status"}
    parts = []
    for k, v in extracted_data.items():
        if k in skip or v is None:
            continue
        if isinstance(v, list):
            parts.append(f"{k}: {', '.join(str(i) for i in v[:3])}")
        else:
            parts.append(f"{k}: {v}")
    return " | ".join(parts[:8])


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Admin: system overview stats
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
@router.get("/admin-status")
def get_admin_status(
    tax_year: int | None = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    if not isinstance(tax_year, int):
        tax_year = None

    today_start = datetime.combine(date.today(), datetime.min.time(), tzinfo=timezone.utc)
    
    is_standard_admin = current_user.role == UserRole.admin
    assigned_uids = None
    if is_standard_admin:
        assigned_uids = [
            u.id for u in db.query(User.id).filter(
                User.role == UserRole.user,
                User.assigned_admin_id == current_user.id
            ).all()
        ]
        total_users = len(assigned_uids)
        new_users_today = (
            db.query(User)
            .filter(User.id.in_(assigned_uids), User.created_at >= today_start)
            .count()
            if assigned_uids else 0
        )
    else:
        total_users     = db.query(User).count()
        new_users_today = db.query(User).filter(User.created_at >= today_start).count()
    
    pq = db.query(PersonalDocument).filter(PersonalDocument.review_status == "pending", PersonalDocument.deleted_at == None)
    if is_standard_admin:
        pq = pq.filter(PersonalDocument.user_id.in_(assigned_uids)) if assigned_uids else pq.filter(False)
    if tax_year:
        pq = pq.filter(PersonalDocument.tax_year == tax_year)
    pending_personal = pq.count()

    admin_accounts = db.query(User).filter(User.role.in_(["admin", "super_admin"])).count()

    bq = db.query(BusinessDocument).filter(BusinessDocument.review_status == "pending", BusinessDocument.deleted_at == None)
    if is_standard_admin:
        bq = bq.filter(BusinessDocument.user_id.in_(assigned_uids)) if assigned_uids else bq.filter(False)
    if tax_year:
        bq = bq.filter(BusinessDocument.tax_year == tax_year)
    pending_business = bq.count()
    
    admin_docs = db.query(AdminDocument).filter(AdminDocument.deleted_at == None)
    if is_standard_admin:
        admin_docs = admin_docs.filter(AdminDocument.user_id.in_(assigned_uids)) if assigned_uids else admin_docs.filter(False)
    if tax_year:
        admin_docs = admin_docs.filter(AdminDocument.tax_year == tax_year)
    pending_admin_returns = admin_docs.filter(AdminDocument.review_status == "pending").count()

    rpq = db.query(PersonalDocument).filter(PersonalDocument.deleted_at == None)
    rbq = db.query(BusinessDocument).filter(BusinessDocument.deleted_at == None)
    raq = db.query(AdminDocument).filter(AdminDocument.deleted_at == None)

    if is_standard_admin:
        if assigned_uids:
            rpq = rpq.filter(PersonalDocument.user_id.in_(assigned_uids))
            rbq = rbq.filter(BusinessDocument.user_id.in_(assigned_uids))
            raq = raq.filter(AdminDocument.user_id.in_(assigned_uids))
        else:
            rpq = rpq.filter(False)
            rbq = rbq.filter(False)
            raq = raq.filter(False)

    recent_personal = rpq.order_by(PersonalDocument.uploaded_at.desc()).limit(10).all()
    recent_business = rbq.order_by(BusinessDocument.uploaded_at.desc()).limit(10).all()
    recent_admin    = raq.order_by(AdminDocument.uploaded_at.desc()).limit(10).all()

    recent_uploads = sorted(
        [{"user_id": d.user_id, "doc": d.doc_type,       "type": "personal",
          "uploaded_at": d.uploaded_at, "status": d.review_status} for d in recent_personal] +
        [{"user_id": d.user_id, "doc": d.business_type,  "type": "business",
          "uploaded_at": d.uploaded_at, "status": d.review_status} for d in recent_business] +
        [{"user_id": d.user_id, "doc": d.doc_label,      "type": "admin_return",
          "uploaded_at": d.uploaded_at, "status": d.review_status} for d in recent_admin],
        key=lambda x: x["uploaded_at"].isoformat() if x["uploaded_at"] else "", reverse=True
    )[:15]

    user_map = {u.id: u for u in db.query(User).filter(User.id.in_([r["user_id"] for r in recent_uploads])).all()}
    for r in recent_uploads:
        u = user_map.get(r["user_id"])
        r["user_name"]   = u.name  if u else "Unknown"
        r["user_email"]  = u.email if u else "Unknown"
        r["uploaded_at"] = r["uploaded_at"].strftime("%Y-%m-%d %H:%M") if r["uploaded_at"] else "N/A"

    total_pending = pending_personal + pending_business + pending_admin_returns

    return {
        "total_users":      total_users,
        "new_users_today":  new_users_today,
        "pending_personal": pending_personal,
        "pending_business": pending_business,
        "pending_admin_returns": pending_admin_returns,
        "total_pending": total_pending,
        "admin_accounts":   admin_accounts,
        "recent_uploads":   recent_uploads
    }

@router.get("/daily-digest")
def get_daily_digest(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    from app.utils.doc_intelligence import build_daily_digest
    stats = get_admin_status(tax_year=None, db=db, current_user=current_user, _=None)
    digest_html = build_daily_digest(stats)
    return {"digest": digest_html, "generated_at": datetime.now().isoformat()}


@router.get("/admin-user-context")
def get_admin_user_context(
    query: str = Query(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    q = f"%{query}%"
    user = db.query(User).filter(or_(User.name.ilike(q), User.email.ilike(q))).first()
    if not user:
        return {"found": False, "message": f"No user found matching '{query}'."}
    assert_admin_can_access(current_user, user)

    personal = db.query(PersonalDocument).filter(
        PersonalDocument.user_id == user.id, PersonalDocument.deleted_at == None
    ).order_by(PersonalDocument.uploaded_at.desc()).all()
    business = db.query(BusinessDocument).filter(
        BusinessDocument.user_id == user.id, BusinessDocument.deleted_at == None
    ).order_by(BusinessDocument.uploaded_at.desc()).all()
    audit = db.query(AuditLog).filter(AuditLog.user_id == user.id).order_by(AuditLog.created_at.desc()).limit(20).all()

    return {
        "found": True,
        "user": {
            "id": user.id, "name": user.name, "email": user.email,
            "role": user.role.value if hasattr(user.role, "value") else str(user.role),
            "joined": user.created_at.strftime("%Y-%m-%d") if user.created_at else "N/A",
            "engagement_acknowledged": bool(user.engagement_acknowledged_at),
        },
        "documents": {
            "personal": [{"doc_type": d.doc_type, "status": d.review_status, "tax_year": d.tax_year,
                           "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else "N/A"} for d in personal],
            "business": [{"business_type": d.business_type, "status": d.review_status, "tax_year": d.tax_year,
                           "uploaded_at": d.uploaded_at.strftime("%Y-%m-%d %H:%M") if d.uploaded_at else "N/A"} for d in business],
        },
        "audit_log": [
            {"action": l.action, "detail": l.detail, "ip": l.ip_address,
             "at": l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "N/A"}
            for l in audit
        ],
    }


class BulkActionRequest(BaseModel):
    user_id: int
    action:  str
    confirm: bool

@router.post("/admin-bulk-action")
def admin_bulk_action(
    payload: BulkActionRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    _=Depends(require_admin),
):
    if not payload.confirm:
        return {"status": "pending_confirm",
                "message": "Action not executed. Set confirm=true to proceed."}

    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    assert_admin_can_access(current_user, user)

    action_parts = payload.action.split("_")
    if len(action_parts) != 2 or action_parts[0] not in ("approve", "reject") \
            or action_parts[1] not in ("personal", "business"):
        raise HTTPException(status_code=400, detail="Invalid action.")

    verb, doc_type = action_parts
    new_status = "approved" if verb == "approve" else "rejected"
    model_class = PersonalDocument if doc_type == "personal" else BusinessDocument

    docs = db.query(model_class).filter(
        model_class.user_id      == payload.user_id,
        model_class.review_status == "pending",
        model_class.deleted_at   == None,
    ).all()

    from app import crud
    from app.models import DocumentReviewEvent
    from datetime import datetime

    count = 0
    for doc in docs:
        doc.review_status = new_status
        if new_status == "approved":
            doc.reviewed_at = datetime.utcnow()
        event = DocumentReviewEvent(
            doc_kind=doc_type,
            doc_id=doc.id,
            owner_user_id=payload.user_id,
            actor_id=current_user.id,
            actor_role="admin",
            action=f"bulk_{new_status}",
            from_status="pending",
            to_status=new_status,
            tax_year=doc.tax_year,
        )
        db.add(event)
        count += 1

    crud.log_action(
        db, "bulk_review_docs",
        user_id=current_user.id,
        target=f"user:{payload.user_id}",
        detail=f"bulk_{new_status} {count} {doc_type} documents",
    )
    db.commit()
    logger.info(f"Admin {current_user.id} bulk {new_status} {count} {doc_type} docs for user {payload.user_id}")

    return {
        "status":  "executed",
        "action":  payload.action,
        "count":   count,
        "message": f"{count} {doc_type} document(s) marked as {new_status}.",
    }


# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Shared chat â€” streaming (new) + conversation memory via DB
# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
class ChatMessageInput(BaseModel):
    role: str
    content: str | None = None
    tool_calls: list | None = None
    tool_call_id: str | None = None
    name: str | None = None

    @field_validator("content")
    @classmethod
    def cap_content(cls, v: str | None) -> str | None:
        if v and len(v) > 4000:
            raise ValueError("Message must be 4000 characters or fewer")
        return v

class ChatRequest(BaseModel):
    message: str | None = None
    messages: list[ChatMessageInput] | None = None
    stream: bool = False
    session_id: str | None = None

def _build_admin_context(db: Session, current_user) -> str:
    status = get_admin_status(tax_year=None, db=db, current_user=current_user, _=None)
    ctx  = f"=== LIVE SYSTEM DATA (as of {datetime.now().strftime('%Y-%m-%d %H:%M')}) ===\n"
    ctx += f"Total registered users: {status['total_users']}\n"
    ctx += f"New users registered TODAY: {status['new_users_today']}\n"
    ctx += f"Pending personal docs: {status['pending_personal']}\n"
    ctx += f"Pending business docs: {status['pending_business']}\n"
    ctx += f"Total pending docs: {status['total_pending']}\n\n"
    if status["recent_uploads"]:
        ctx += "=== MOST RECENT UPLOADS ===\n"
        for r in status["recent_uploads"]:
            ctx += (f"- {r['user_name']} ({r['user_email']}) uploaded {r['type']} "
                    f"'{r['doc']}' on {r['uploaded_at']} [{r['status']}]\n")
    return ctx

@router.get("/history")
def get_chat_history(
    session_id: str | None = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if not session_id:
        return {"session_id": str(uuid.uuid4()), "messages": []}
        
    session = db.query(ChatSession).filter(
        ChatSession.session_id == session_id,
        ChatSession.user_id == current_user.id
    ).first()
    
    if not session:
        return {"session_id": session_id, "messages": []}
        
    msgs = []
    for m in session.messages:
        if m.role == "system":
            continue
        msg = {"role": m.role, "content": m.content}
        if m.tool_calls:
            msg["tool_calls"] = m.tool_calls
        if m.tool_call_id:
            msg["tool_call_id"] = m.tool_call_id
        if m.name:
            msg["name"] = m.name
        msgs.append(msg)
        
    return {"session_id": session_id, "messages": msgs}

@router.post("/ask")
@limiter.limit("10/minute")
def ask_chatbot(
    request: Request,
    req: ChatRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OpenRouter API key not configured")

    is_admin = current_user.role in ("admin", "super_admin")

    if is_admin:
        context = _build_admin_context(db, current_user)
        system_prompt = (
            "You are the BookKeepPro Admin Assistant with live access to system data.\n\n"
            "CAPABILITIES: Answer questions about uploads, user activity, pending docs, registration counts.\n"
            "WORKFLOW GUIDANCE: If asked how to do something in the app:\n"
            "- Send document for review: Go to Users Overview -> Click the User -> Upload under 'Filing Timeline' -> Click Submit Review.\n"
            "- Review user documents: Go to Users Overview -> Click the User -> Go to Personal/Business Docs -> Click Approve or Reject.\n"
            "BULK ACTIONS: When asked to approve/reject all docs for a user, respond with a structured "
            "JSON action block like: {\"bulk_action\": {\"user_id\": N, \"action\": \"approve_personal\", \"confirm\": false}}\n"
            "TOOLS: Use the lookup_user tool to fetch details about a specific user if their name or email is mentioned.\n"
            "RULES: Only answer BookKeepPro, accounting, or tax questions. Use live data. Be concise.\n\n"
            f"{context}"
        )
    else:
        doc_status = get_doc_status(db=db, current_user=current_user)
        summary = doc_status["summary"]
        context = f"Total: {summary['total']} | Pending: {summary['pending']} | Approved: {summary['approved']} | Rejected: {summary['rejected']}\n"

        if doc_status["personal"]:
            context += "\nPersonal Documents:\n"
            for d in doc_status["personal"]:
                note = f" â€” Note: {d['note']}" if d['note'] else ""
                extracted = f" | Data: {d['extracted_summary']}" if d['extracted_summary'] else ""
                context += f"  â€¢ {d['doc_type']} ({d['tax_year']}): {d['status']}{note}{extracted}\n"
        if doc_status["business"]:
            context += "\nBusiness Documents:\n"
            for d in doc_status["business"]:
                note = f" â€” Note: {d['note']}" if d['note'] else ""
                extracted = f" | Data: {d['extracted_summary']}" if d['extracted_summary'] else ""
                context += f"  â€¢ {d['business_type']} ({d['tax_year']}): {d['status']}{note}{extracted}\n"

        system_prompt = (
            "You are the BookKeepPro Assistant. Help users with the app and basic accounting/tax questions.\n\n"
            "UPLOAD GUIDANCE: If user wants to upload a document, tell them:\n"
            "- Personal docs â†’ go to /upload-personal\n"
            "- Business docs â†’ go to /upload-business\n"
            "- You can also say: 'Click here: [Upload Personal](/upload-personal)'\n\n"
            "EXTRACTED DATA: You have access to key fields extracted from the user's documents. "
            "Use this to answer specific questions like 'what is my PAN number' or 'what does my W-2 show'.\n\n"
            "RULES: Only answer BookKeepPro, accounting, or tax questions.\n\n"
            f"=== LIVE DATA for {current_user.name or current_user.email} ===\n{context}"
        )

    # DB Persistence setup
    session_id = req.session_id or str(uuid.uuid4())
    chat_session = db.query(ChatSession).filter(ChatSession.session_id == session_id).first()

    if chat_session and chat_session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Chat session does not belong to current user")

    if not chat_session:
        chat_session = ChatSession(session_id=session_id, user_id=current_user.id)
        db.add(chat_session)
        sys_msg = DBChatMessage(role="system", content=system_prompt)
        chat_session.messages.append(sys_msg)
        db.commit()

    # Determine incoming user messages
    incoming_messages = []
    if req.message:
        incoming_messages.append({"role": "user", "content": req.message})
    elif req.messages:
        # Backward compatibility for old frontend: just grab the last message
        last_msg = req.messages[-1]
        incoming_messages.append({"role": last_msg.role, "content": last_msg.content})
        
    for m in incoming_messages:
        db.add(DBChatMessage(
            session_id=chat_session.id,
            role=m["role"],
            content=m.get("content")
        ))
    db.commit()

    # Load full conversation history from DB for the LLM
    messages = []
    for m in chat_session.messages:
        msg = {"role": m.role, "content": m.content}
        if m.tool_calls:
            msg["tool_calls"] = m.tool_calls
        if m.tool_call_id:
            msg["tool_call_id"] = m.tool_call_id
        if m.name:
            msg["name"] = m.name
        messages.append(msg)

    def _get_payload(current_messages, stream=False):
        payload = {"model": CHAT_MODEL, "messages": current_messages, "stream": stream}
        if is_admin:
            payload["tools"] = [{
                "type": "function",
                "function": {
                    "name": "lookup_user",
                    "description": "Lookup a specific user's details, recent activity, and document uploads using their name or email.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "The name or email of the user to search for."
                            }
                        },
                        "required": ["query"],
                        "additionalProperties": False
                    }
                }
            }]
        return payload

    def _execute_tools(tool_calls, current_messages):
        for tc in tool_calls:
            if tc.get("function", {}).get("name") == "lookup_user":
                try:
                    args = json.loads(tc["function"]["arguments"])
                except:
                    args = {}
                result = get_admin_user_context(query=args.get("query", ""), db=db, current_user=current_user, _=None)
                
                tool_result_str = ""
                if result.get("found"):
                    u = result["user"]
                    docs = result["documents"]
                    audit = result["audit_log"]
                    tool_result_str = f"USER DETAIL: {u['name']} ({u['email']})\nRole: {u['role']} | Joined: {u['joined']}\n"
                    if docs["personal"]:
                        tool_result_str += "Personal: " + "; ".join(f"{d['doc_type']} ({d['tax_year']}) [{d['status']}]" for d in docs["personal"]) + "\n"
                    if docs["business"]:
                        tool_result_str += "Business: " + "; ".join(f"{d['business_type']} ({d['tax_year']}) [{d['status']}]" for d in docs["business"]) + "\n"
                    if audit:
                        tool_result_str += "Activity:\n" + "\n".join(f"[{a['at']}] {a['action']} - {a['detail'] or ''}" for a in audit[:5])
                else:
                    tool_result_str = "User not found."
                    
                tool_msg = {
                    "role": "tool",
                    "tool_call_id": tc["id"],
                    "name": tc["function"]["name"],
                    "content": tool_result_str
                }
                current_messages.append(tool_msg)
                
                db.add(DBChatMessage(
                    session_id=chat_session.id,
                    role="tool",
                    tool_call_id=tc["id"],
                    name=tc["function"]["name"],
                    content=tool_result_str
                ))
        db.commit()

    if req.stream:
        def _stream(current_messages):
            try:
                resp = requests.post(
                    url="https://openrouter.ai/api/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=_get_payload(current_messages, stream=True),
                    stream=True,
                    timeout=60,
                )
                resp.raise_for_status()
                tool_calls_buffer = {}
                is_tool_call = False

                for line in resp.iter_lines():
                    if line and line != b"data: [DONE]":
                        raw = line.decode("utf-8")
                        if raw.startswith("data: "):
                            raw = raw[6:]
                        try:
                            chunk = json.loads(raw)
                            delta = chunk["choices"][0].get("delta", {})
                            
                            if "tool_calls" in delta:
                                is_tool_call = True
                                for tc in delta["tool_calls"]:
                                    idx = tc["index"]
                                    if idx not in tool_calls_buffer:
                                        tool_calls_buffer[idx] = tc
                                    else:
                                        if "function" in tc and "arguments" in tc["function"]:
                                            if "arguments" not in tool_calls_buffer[idx]["function"]:
                                                tool_calls_buffer[idx]["function"]["arguments"] = ""
                                            tool_calls_buffer[idx]["function"]["arguments"] += tc["function"]["arguments"]
                                            
                            token = delta.get("content", "")
                            if token:
                                if not hasattr(_stream, "full_content"):
                                    _stream.full_content = ""
                                _stream.full_content += token
                                yield f"data: {json.dumps({'token': token})}\n\n"
                        except Exception:
                            pass
                            
                if is_tool_call:
                    tool_calls = list(tool_calls_buffer.values())
                    tool_msg = {
                        "role": "assistant",
                        "content": None,
                        "tool_calls": tool_calls
                    }
                    current_messages.append(tool_msg)
                    db.add(DBChatMessage(
                        session_id=chat_session.id,
                        role="assistant",
                        content=None,
                        tool_calls=tool_calls
                    ))
                    db.commit()
                    
                    _execute_tools(tool_calls, current_messages)
                    yield from _stream(current_messages)
                else:
                    if hasattr(_stream, "full_content") and _stream.full_content:
                        db.add(DBChatMessage(
                            session_id=chat_session.id,
                            role="assistant",
                            content=_stream.full_content
                        ))
                        db.commit()
                        _stream.full_content = ""
                    yield "data: [DONE]\n\n"
            except Exception as e:
                logger.error(f"Streaming error: {e}")
                yield f"data: {json.dumps({'error': str(e)})}\n\n"

        return StreamingResponse(_stream(messages), media_type="text/event-stream")

    def _non_stream(current_messages):
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=_get_payload(current_messages, stream=False),
            timeout=30,
        )
        response.raise_for_status()
        data = response.json()

        if "error" in data:
            raise HTTPException(status_code=502, detail="AI service overloaded. Please try again.")
        if "choices" not in data:
            raise HTTPException(status_code=502, detail="Unexpected AI response.")

        message = data["choices"][0]["message"]
        current_messages.append(message)
        
        db.add(DBChatMessage(
            session_id=chat_session.id,
            role=message["role"],
            content=message.get("content"),
            tool_calls=message.get("tool_calls")
        ))
        db.commit()
        
        if "tool_calls" in message:
            _execute_tools(message["tool_calls"], current_messages)
            return _non_stream(current_messages)
            
        return message

    try:
        return _non_stream(messages)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"OpenRouter API error: {e}")
        raise HTTPException(status_code=500, detail="Failed to connect to AI service")



