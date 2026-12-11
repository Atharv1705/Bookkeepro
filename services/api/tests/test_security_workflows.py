import os
import sys
import types
import html
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-unit-tests-only")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{tempfile.gettempdir()}/bookkeep_test_suite.db")

# Stub heavy vector store before importing upload router
_stub_vs = types.ModuleType("app.utils.vector_store")
_stub_vs.add_document_embedding = lambda *a, **kw: None
_stub_vs.delete_document_embeddings = lambda *a, **kw: None
_stub_vs.delete_user_embeddings = lambda *a, **kw: None
sys.modules.setdefault("app.utils.vector_store", _stub_vs)

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi import HTTPException
from starlette.requests import Request as StarletteRequest

from app.db import Base
from app.models import (
    AdminDocument,
    BusinessDocument,
    ChatSession,
    DocumentReviewEvent,
    FilingDeadline,
    PersonalDocument,
    User,
    UserRole,
)
from app.auth.security import (
    ALGORITHM,
    create_access_token,
    create_password_reset_token,
    get_audit_logs,
    get_current_user,
    logout_user,
    reset_password,
)
from app.routers.chatbot import ChatRequest, ask_chatbot
from app.routers.review import (
    MarkFiledPayload,
    StatusUpdateRequest,
    get_my_filing_deadlines,
    get_user_dossier_history,
    mark_filing_complete,
    update_document_status,
)
from app.routers.upload import (
    delete_business_document,
    delete_personal_document,
    get_view_url,
    stream_file,
    upload_to_storage,
)
from app.schemas import ResetPasswordRequest
import app.crud as crud


def run_sync(coro):
    """Drive single-threaded non-blocking coroutines without creating an OS event-loop socketpair."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


class DummyUploadFile:
    def __init__(self, content: bytes, filename: str, content_type: str):
        self._content = content
        self.filename = filename
        self.content_type = content_type

    async def seek(self, offset: int) -> None:
        return None

    async def read(self) -> bytes:
        return self._content


def make_dummy_request():
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/",
        "headers": [],
        "client": ("127.0.0.1", 12345),
        "scheme": "http",
        "server": ("testserver", 80),
        "query_string": b"",
    }
    return StarletteRequest(scope)


class DummyBackground:
    def __init__(self):
        self.tasks = []

    def add_task(self, fn, *args, **kwargs):
        self.tasks.append((fn, args, kwargs))


class SecurityAndWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.Session = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

    def setUp(self):
        Base.metadata.create_all(bind=self.engine)
        self.db = self.Session()
        for tbl in reversed(Base.metadata.sorted_tables):
            self.db.execute(tbl.delete())
        self.db.commit()

        # Fast test users without 5x bcrypt work factor per test
        self.super_admin = User(
            name="Super", email="super@test.com", phone="", hashed_password="h", role=UserRole.super_admin, is_verified=1
        )
        self.admin_a = User(
            name="Admin A", email="admin_a@test.com", phone="", hashed_password="h", role=UserRole.admin, is_verified=1
        )
        self.admin_b = User(
            name="Admin B", email="admin_b@test.com", phone="", hashed_password="h", role=UserRole.admin, is_verified=1
        )
        self.client_a = User(
            name="<script>Client A</script>", email="client_a@test.com", phone="", hashed_password="h", role=UserRole.user, is_verified=1
        )
        self.client_b = User(
            name="Client B", email="client_b@test.com", phone="", hashed_password="h", role=UserRole.user, is_verified=1
        )
        self.db.add_all([self.super_admin, self.admin_a, self.admin_b, self.client_a, self.client_b])
        self.db.flush()
        self.client_a.assigned_admin_id = self.admin_a.id
        self.client_b.assigned_admin_id = self.admin_b.id
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_algorithm_uses_jwt_algorithm_env(self):
        self.assertEqual(ALGORITHM, os.environ["JWT_ALGORITHM"])

    def test_single_use_reset_token_and_logout_revocation(self):
        token = create_access_token(self.client_a.email, "user")
        user = get_current_user(token=token, db=self.db)
        self.assertEqual(user.id, self.client_a.id)

        logout_user(make_dummy_request(), token=token, db=self.db, current_user=self.client_a)
        with self.assertRaises(HTTPException) as ctx:
            get_current_user(token=token, db=self.db)
        self.assertEqual(ctx.exception.status_code, 401)

        reset_tok = create_password_reset_token(self.client_a.email)
        reset_password(ResetPasswordRequest(token=reset_tok, new_password="NewPassword123!"), db=self.db)
        with self.assertRaises(HTTPException) as ctx2:
            reset_password(ResetPasswordRequest(token=reset_tok, new_password="AnotherPass123!"), db=self.db)
        self.assertEqual(ctx2.exception.status_code, 400)

    def test_admin_scoping_on_view_url_and_audit_logs(self):
        doc_a = PersonalDocument(
            user_id=self.client_a.id,
            doc_type="W-2",
            filename="w2.pdf",
            storage_key="fake_w2_a.pdf",
            content_type="application/pdf",
            review_status="approved",
            tax_year=2025,
        )
        self.db.add(doc_a)
        self.db.commit()

        # Admin B cannot open Client A's document view URL or audit logs
        with self.assertRaises(HTTPException) as ctx_view:
            get_view_url(key="fake_w2_a.pdf", current_user=self.admin_b, db=self.db)
        self.assertEqual(ctx_view.exception.status_code, 403)

        with self.assertRaises(HTTPException) as ctx_audit:
            get_audit_logs(user_id=self.client_a.id, db=self.db, current_user=self.admin_b)
        self.assertEqual(ctx_audit.exception.status_code, 403)

        # Admin A CAN open both
        url_data = get_view_url(key="fake_w2_a.pdf", inline=True, current_user=self.admin_a, db=self.db)
        self.assertIn("inline=true", url_data["url"])

    def test_delete_locked_approved_and_filed_docs_blocked(self):
        p_approved = PersonalDocument(
            user_id=self.client_a.id,
            doc_type="1099",
            filename="1099.pdf",
            storage_key="locked_p.pdf",
            review_status="approved",
            tax_year=2025,
        )
        b_filed = BusinessDocument(
            user_id=self.client_a.id,
            business_type="P&L",
            filename="pnl.pdf",
            storage_key="locked_b.pdf",
            review_status="filed",
            tax_year=2025,
        )
        self.db.add_all([p_approved, b_filed])
        self.db.commit()

        with self.assertRaises(HTTPException) as ctx_p:
            delete_personal_document(p_approved.id, db=self.db, current_user=self.client_a)
        self.assertEqual(ctx_p.exception.status_code, 403)

        with self.assertRaises(HTTPException) as ctx_b:
            delete_business_document(b_filed.id, db=self.db, current_user=self.client_a)
        self.assertEqual(ctx_b.exception.status_code, 403)

    def test_status_transitions_deadlines_and_history(self):
        p_doc = PersonalDocument(
            user_id=self.client_a.id,
            doc_type="W-2",
            filename="w2_a.pdf",
            storage_key="w2_a.pdf",
            review_status="approved",
            tax_year=2025,
        )
        a_doc = AdminDocument(
            doc_key="return_2025",
            doc_label="2025 Return",
            filename="return.pdf",
            storage_key="ret.pdf",
            uploaded_by=self.admin_a.id,
            user_id=self.client_a.id,
            review_status="pending",
            tax_year=2025,
        )
        dl = FilingDeadline(
            user_id=self.client_a.id,
            doc_type="personal",
            deadline_date=date.today() + timedelta(days=3),
            days_given=7,
        )
        self.db.add_all([p_doc, a_doc, dl])
        self.db.commit()

        # Cannot mark an admin document still in 'pending' directly as 'filed'
        with self.assertRaises(HTTPException) as ctx_trans:
            update_document_status(
                "admin",
                a_doc.id,
                StatusUpdateRequest(status="filed"),
                db=self.db,
                current_user=self.admin_a,
            )
        self.assertEqual(ctx_trans.exception.status_code, 400)

        # Marking filing complete transitions approved personal docs to filed and clears deadline
        bg = DummyBackground()
        res = run_sync(
            mark_filing_complete(
                MarkFiledPayload(user_id=self.client_a.id, tax_year=2025, note="<Done>"),
                background=bg,
                db=self.db,
                current_user=self.admin_a,
            )
        )
        self.assertEqual(res["personal_filed"], 1)
        self.assertEqual(get_my_filing_deadlines(db=self.db, current_user=self.client_a), [])

        # Confirm email body escaped client name and note
        self.assertTrue(len(bg.tasks) == 1)
        email_body = bg.tasks[0][2]["body"]
        self.assertIn("&lt;script&gt;Client A&lt;/script&gt;", email_body)
        self.assertIn("&lt;Done&gt;", email_body)

        # Cannot transition a filed document backwards
        with self.assertRaises(HTTPException) as ctx_locked:
            update_document_status(
                "personal",
                p_doc.id,
                StatusUpdateRequest(status="pending"),
                db=self.db,
                current_user=self.admin_a,
            )
        self.assertEqual(ctx_locked.exception.status_code, 400)

        # Unified dossier history includes admin review event
        history = get_user_dossier_history(self.client_a.id, db=self.db, current_user=self.admin_a)
        self.assertTrue(any(item["action"] == "filed" and item["actor_name"] == "Admin A" for item in history))

    def test_upload_magic_validation_rejects_spoofed_docx(self):
        fake_file = DummyUploadFile(
            content=b"<html>bad spoof</html>",
            filename="fake.docx",
            content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
        with self.assertRaises(HTTPException) as ctx:
            run_sync(upload_to_storage(fake_file))
        self.assertEqual(ctx.exception.status_code, 400)

    def test_chatbot_session_ownership_enforced(self):
        sess = ChatSession(user_id=self.client_a.id, session_id="sess-client-a")
        self.db.add(sess)
        self.db.commit()

        os.environ["OPENROUTER_API_KEY"] = "dummy-key-not-called"
        with self.assertRaises(HTTPException) as ctx:
            ask_chatbot(
                request=make_dummy_request(),
                req=ChatRequest(session_id="sess-client-a", message="hi"),
                current_user=self.client_b,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
