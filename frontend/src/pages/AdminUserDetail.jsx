import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Folder,
  History,
  Lock,
  Minus,
  Plus,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ExpandableSummaryBlock from '../components/ExpandableSummaryBlock';
import ConfirmModal from '../components/ConfirmModal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import StatusChip from '../components/StatusChip';
import { useConfirmModal } from '../hooks/useConfirmModal';
import { useDocumentViewer } from '../hooks/useDocumentViewer';
import { getDefaultTaxYear, getSupportedTaxYears } from '../utils/taxYear';

const MAX_AI_POLL_ATTEMPTS = 12;

export default function AdminUserDetail() {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get('user_id');
  const navigate = useNavigate();
  const { authFetch, user: currentUser } = useAuth();
  const { showToast } = useToast();
  const { modalProps, openConfirm } = useConfirmModal();
  const { previewDoc, viewDoc, closePreview } = useDocumentViewer(authFetch, showToast);

  const [userDetail, setUserDetail] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [showAiSummary, setShowAiSummary] = useState({});
  const [activeTab, setActiveTab] = useState('personal');
  const [taxYear, setTaxYear] = useState('');
  const [docSort, setDocSort] = useState('newest');
  const [loading, setLoading] = useState(true);

  const [personalTimeline, setPersonalTimeline] = useState(0);
  const [businessTimeline, setBusinessTimeline] = useState(0);
  const [rejectPanel, setRejectPanel] = useState(null);
  const [sendApprovalPanel, setSendApprovalPanel] = useState(null);
  const [sendingApproval, setSendingApproval] = useState(false);
  const [markFiledLoading, setMarkFiledLoading] = useState(false);
  const [auditLog, setAuditLog] = useState([]);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [deadlines, setDeadlines] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const adminDocInputRef = useRef(null);
  const pollAttemptsRef = useRef(0);

  useEffect(() => {
    if (currentUser?.role === 'super_admin') {
      authFetch('/api/auth/admin/staff')
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => setStaffList(data))
        .catch((err) => console.error('Failed to load staff list', err));
    }
  }, [authFetch, currentUser]);

  const handleAssignAdmin = async (newAdminId) => {
    try {
      const res = await authFetch(`/api/auth/admin/users/${userId}/assign-admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: newAdminId ? parseInt(newAdminId, 10) : null }),
      });
      if (res.ok) {
        const data = await res.json();
        showToast(data.message || 'Admin assignment updated', 'success');
        setUserDetail((prev) => ({
          ...prev,
          assigned_admin_id: data.assigned_admin_id,
          assigned_admin_name: data.assigned_admin_name,
          assigned_admin_email: data.assigned_admin_email,
        }));
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to assign admin', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while assigning admin', 'error');
    }
  };

  const fetchUserDetails = useCallback(async () => {
    setLoading(true);
    try {
      const url = taxYear
        ? `/api/upload/admin/users/${userId}/documents?tax_year=${taxYear}`
        : `/api/upload/admin/users/${userId}/documents`;
      const res = await authFetch(url);

      if (!res.ok) {
        if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          showToast(
            errData.detail || 'Access denied. You are not assigned to handle this user.',
            'error',
          );
          navigate('/admin-dashboard');
        }
        return;
      }

      const payload = await res.json();
      setUserDetail(payload.user);

      const userDocs = (payload.documents || []).map((d) => ({ ...d, type: d.table }));

      const adminDocsRes = await authFetch(`/api/upload/admin-documents?user_id=${userId}`);
      let adminDocs = [];
      if (adminDocsRes.ok) {
        adminDocs = await adminDocsRes.json();
        adminDocs = adminDocs.map((d) => ({ ...d, type: 'admin', uploaded_at: d.created_at }));
      }

      setDocuments([...userDocs, ...adminDocs]);

      try {
        const dlRes = await authFetch(`/api/review/deadlines/${userId}`);
        if (dlRes.ok) setDeadlines(await dlRes.json());
      } catch {
        /* ignore deadline fetch errors */
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [authFetch, navigate, showToast, taxYear, userId]);

  useEffect(() => {
    if (!userId) {
      navigate('/admin-dashboard');
      return;
    }
    pollAttemptsRef.current = 0;
    setAuditLoaded(false);
    fetchUserDetails();
  }, [userId, taxYear, navigate, fetchUserDetails]);

  const loadAuditLog = useCallback(async () => {
    try {
      const res = await authFetch(`/api/review/user-history/${userId}?limit=60`);
      if (res.ok) {
        setAuditLog(await res.json());
        setAuditLoaded(true);
      } else {
        showToast('Could not load client activity log', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error loading activity log', 'error');
    }
  }, [authFetch, showToast, userId]);

  useEffect(() => {
    if (activeTab === 'audit' && !auditLoaded) {
      loadAuditLog();
    }
  }, [activeTab, auditLoaded, loadAuditLog]);

  useEffect(() => {
    const hasPending = documents.some(
      (d) =>
        (d.type === 'personal' || d.type === 'business') &&
        (d.extracted_data === null || d.extracted_data === undefined),
    );
    if (!hasPending) {
      pollAttemptsRef.current = 0;
      return undefined;
    }
    if (pollAttemptsRef.current >= MAX_AI_POLL_ATTEMPTS) {
      return undefined;
    }
    const timer = setTimeout(() => {
      pollAttemptsRef.current += 1;
      fetchUserDetails();
    }, 5000);
    return () => clearTimeout(timer);
  }, [documents, fetchUserDetails]);

  const deleteUser = () => {
    openConfirm({
      title: 'Delete User',
      message:
        'WARNING: This will permanently delete this user, all their documents, and their audit history. Are you sure?',
      isDestructive: true,
      confirmText: 'Delete User',
      onConfirm: async () => {
        try {
          const res = await authFetch(`/api/upload/admin/users/${userId}`, { method: 'DELETE' });
          if (res.ok) {
            navigate('/admin-dashboard');
          } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || 'Failed to delete user', 'error');
          }
        } catch (err) {
          console.error('Error deleting user', err);
          showToast('Network error deleting user', 'error');
        }
      },
    });
  };

  const handleChangeRole = (newRole) => {
    openConfirm({
      title: 'Change Role',
      message: `Change user role to ${newRole}?`,
      isDestructive: false,
      confirmText: 'Confirm',
      onConfirm: async () => {
        try {
          const res = await authFetch(`/api/auth/admin/users/${userId}/role`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: newRole }),
          });
          if (res.ok) {
            showToast('Role updated successfully', 'success');
            fetchUserDetails();
            setAuditLoaded(false);
          } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || 'Failed to change role', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Network error', 'error');
        }
      },
    });
  };

  const handleDocApprove = async (docId, type, isApproved, note = '') => {
    try {
      const status = isApproved ? 'approved' : 'rejected';
      const ep =
        type === 'personal'
          ? `/api/upload/personal-documents/${docId}/review-status`
          : `/api/upload/business-documents/${docId}/review-status`;
      const res = await authFetch(ep, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note }),
      });
      if (res.ok) {
        setRejectPanel(null);
        fetchUserDetails();
      } else {
        showToast('Failed to save review status', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Approval error', 'error');
    }
  };

  const deleteAdminDoc = (docId) => {
    openConfirm({
      title: 'Delete Document',
      message: 'Delete this admin document?',
      isDestructive: true,
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          const res = await authFetch(`/api/upload/admin-documents/${docId}`, { method: 'DELETE' });
          if (res.ok) {
            showToast('Document deleted', 'success');
            fetchUserDetails();
            setAuditLoaded(false);
          } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || 'Failed to delete document', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Network error deleting document', 'error');
        }
      },
    });
  };

  const sendReturnForApproval = async (docId, note = '') => {
    setSendingApproval(true);
    try {
      const res = await authFetch('/api/review/send-return-for-approval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doc_id: docId, note }),
      });
      if (res.ok) {
        setSendApprovalPanel(null);
        showToast('Document sent to client for approval', 'success');
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === docId
              ? { ...d, review_status: 'sent_for_approval', review_note: note || d.review_note }
              : d,
          ),
        );
        fetchUserDetails();
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.detail || 'Failed to send', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error', 'error');
    } finally {
      setSendingApproval(false);
    }
  };

  const markFiled = () => {
    const yearForFiling = taxYear || getDefaultTaxYear();
    openConfirm({
      title: 'Mark as Filed',
      message: `Mark all approved docs for ${yearForFiling} as FILED?\nThis will clear open filing deadlines and send a confirmation email to the client.`,
      isDestructive: false,
      confirmText: 'Mark as Filed',
      onConfirm: async () => {
        setMarkFiledLoading(true);
        try {
          const res = await authFetch('/api/review/mark-filed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: parseInt(userId, 10),
              tax_year: parseInt(yearForFiling, 10),
            }),
          });
          if (res.ok) {
            const data = await res.json();
            showToast(
              `Filed: ${data.personal_filed} personal + ${data.business_filed} business docs`,
              'success',
            );
            fetchUserDetails();
            setAuditLoaded(false);
          } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || 'Mark filed failed', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Network error', 'error');
        } finally {
          setMarkFiledLoading(false);
        }
      },
    });
  };

  const uploadAdminDoc = async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('user_id', userId);
    const label = file.name.replace(/\.[^.]+$/, '');
    fd.append('doc_key', `admin_${Date.now()}`);
    fd.append('doc_label', label);
    fd.append('tax_year', taxYear || getDefaultTaxYear());
    try {
      const res = await authFetch('/api/upload/admin-documents', { method: 'POST', body: fd });
      if (res.ok) {
        showToast('Admin document uploaded', 'success');
        fetchUserDetails();
        setAuditLoaded(false);
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.detail || 'Failed to upload admin document', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Upload failed', 'error');
    }
  };

  const downloadDoc = async (storageKey, originalFilename) => {
    try {
      const res = await authFetch(`/api/upload/view-url?key=${encodeURIComponent(storageKey)}&inline=false`);
      if (res.ok) {
        const data = await res.json();
        const fileRes = await fetch(data.url);
        const blob = await fileRes.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = originalFilename || storageKey.split('/').pop() || 'document';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } else {
        showToast('Could not generate download link', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error downloading document', 'error');
    }
  };

  const handleUpdateExtractedData = async (docId, type, newData) => {
    try {
      const res = await authFetch(`/api/upload/${type}-documents/${docId}/extracted-data`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extracted_data: newData }),
      });
      if (res.ok) {
        showToast('AI Summary updated successfully', 'success');
        fetchUserDetails();
      } else {
        showToast('Failed to update AI Summary', 'error');
        throw new Error('Failed to update');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while updating', 'error');
      throw err;
    }
  };

  const sendEmail = async (type) => {
    const docsToReview = documents.filter((d) => d.type === type);
    const approved = docsToReview
      .filter((d) => d.review_status === 'approved')
      .map((d) => d.filename || d.doc_type);
    const rejected = docsToReview
      .filter((d) => d.review_status === 'rejected')
      .map((d) => d.filename || d.doc_type);

    try {
      const res = await authFetch('/api/review/notify-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          type,
          approved,
          rejected,
          personal_timeline: type === 'personal' ? personalTimeline : 0,
          business_timeline: type === 'business' ? businessTimeline : 0,
        }),
      });
      if (res.ok) {
        showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} approval email sent`, 'success');
      } else {
        showToast('Failed to send email', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error sending email', 'error');
    }
  };

  const submitAllDocs = () => {
    openConfirm({
      title: 'Submit for Review',
      message: 'Submit all documents for review?\nAn email will be sent to the user.',
      isDestructive: false,
      confirmText: 'Submit',
      onConfirm: async () => {
        try {
          const res = await authFetch('/api/review/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId }),
          });
          if (res.ok) {
            showToast('Documents submitted — email sent to user.', 'success');
          } else {
            showToast('Failed to submit', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Error submitting documents', 'error');
        }
      },
    });
  };

  const exportAllToZip = async () => {
    try {
      showToast('Preparing ZIP export... This may take a moment.', 'info');
      const url = taxYear
        ? `/api/upload/admin/users/${userId}/export-zip?tax_year=${taxYear}`
        : `/api/upload/admin/users/${userId}/export-zip`;
      const res = await authFetch(url);
      if (res.ok) {
        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        const safeName = (
          userDetail?.name ||
          userDetail?.email?.split('@')[0] ||
          `user_${userId}`
        )
          .replace(/[^a-zA-Z0-9_\- ]/g, '_')
          .trim();
        a.download = `${safeName}_documents_${taxYear || 'all'}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(downloadUrl);
        showToast('ZIP export ready!', 'success');
      } else {
        showToast('Failed to export ZIP file', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error exporting ZIP file', 'error');
    }
  };

  const toggleBookmark = async (docKind, docId, isCurrentlyBookmarked) => {
    try {
      const method = isCurrentlyBookmarked ? 'DELETE' : 'PUT';
      const res = await authFetch(`/api/upload/bookmarks/${docKind}/${docId}`, { method });
      if (res.ok) {
        showToast(isCurrentlyBookmarked ? 'Bookmark removed' : 'Document bookmarked', 'success');
        fetchUserDetails();
      } else {
        showToast('Failed to update bookmark', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error updating bookmark', 'error');
    }
  };

  if (loading && !userDetail) {
    return (
      <div className="rounded-xl bg-white border border-slate-200/90 p-10 text-center text-sm text-slate-500">
        Loading client dossier details...
      </div>
    );
  }

  if (!userDetail) {
    return (
      <div className="rounded-xl bg-white border border-slate-200/90 p-10 text-center text-sm text-slate-500">
        Client dossier not found.
      </div>
    );
  }

  const yearOptions = getSupportedTaxYears();

  const sortDocs = (docsArray) =>
    [...docsArray].sort((a, b) => {
      const nameA = a.doc_type || a.doc_label || a.filename || '';
      const nameB = b.doc_type || b.doc_label || b.filename || '';
      if (docSort === 'asc') return nameA.localeCompare(nameB);
      if (docSort === 'desc') return nameB.localeCompare(nameA);
      if (docSort === 'newest') return new Date(b.uploaded_at || 0) - new Date(a.uploaded_at || 0);
      if (docSort === 'oldest') return new Date(a.uploaded_at || 0) - new Date(b.uploaded_at || 0);
      return 0;
    });

  const personalDocs = sortDocs(documents.filter((d) => d.type === 'personal'));
  const businessDocs = sortDocs(documents.filter((d) => d.type === 'business'));
  const returnDocs = sortDocs(documents.filter((d) => d.type === 'admin'));

  const renderDocReviewList = (list, type) => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200/90 overflow-hidden">
        {list.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs sm:text-sm text-slate-500">
            No {type} documents uploaded{taxYear ? ` for ${taxYear}` : ''}.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {list.map((doc) => (
              <div key={doc.id} className="p-5 hover:bg-slate-50/60 transition-colors space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#0B1320] break-words">
                      {doc.filename || doc.doc_type}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>
                        {new Date(doc.uploaded_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      {doc.tax_year && (
                        <span className="font-mono font-semibold text-[#0D7A63]">
                          TY {doc.tax_year}
                        </span>
                      )}
                    </div>
                    {doc.notes && (
                      <p className="mt-1 text-xs font-medium text-amber-800">{doc.notes}</p>
                    )}
                    {doc.review_status && (
                      <div className="mt-2">
                        <StatusChip status={doc.review_status} note={doc.review_note} />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        viewDoc(doc.storage_key, {
                          filename: doc.filename || doc.doc_type,
                          subtitle: doc.doc_type,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDoc(doc.storage_key, doc.filename)}
                      className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(doc.type || 'admin', doc.id, doc.bookmarked)}
                      className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                      title={doc.bookmarked ? 'Remove Bookmark' : 'Bookmark'}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          doc.bookmarked ? 'fill-[#C59B4E] text-[#C59B4E]' : 'text-slate-400'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDocApprove(doc.id, doc.type, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectPanel({ docId: doc.id, type: doc.type, note: '' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setShowAiSummary((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#112238] hover:bg-[#1B3352] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C59B4E]" />
                      {showAiSummary[doc.id] ? 'Hide AI' : 'AI Summary'}
                    </button>
                  </div>
                </div>

                {rejectPanel?.docId === doc.id && rejectPanel?.type === doc.type && (
                  <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-2.5">
                    <p className="text-xs font-semibold text-red-700">
                      Reason for Rejection (optional)
                    </p>
                    <textarea
                      rows={3}
                      placeholder="Explain why this document is being rejected..."
                      value={rejectPanel.note}
                      onChange={(e) =>
                        setRejectPanel((prev) => ({ ...prev, note: e.target.value }))
                      }
                      className="w-full p-2.5 rounded-lg border border-red-200 bg-white text-xs text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectPanel(null)}
                        className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDocApprove(doc.id, doc.type, false, rejectPanel.note)
                        }
                        className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Rejection
                      </button>
                    </div>
                  </div>
                )}

                {showAiSummary[doc.id] && (
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/90 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#112238]">
                      <Sparkles className="w-3.5 h-3.5 text-[#C59B4E]" />
                      <span>
                        {doc.extracted_data === null
                          ? pollAttemptsRef.current >= MAX_AI_POLL_ATTEMPTS
                            ? 'AI Summary — Timed out (review document directly)'
                            : 'AI Summary — Processing…'
                          : 'AI Summary'}
                      </span>
                    </div>
                    {doc.extracted_data && Object.keys(doc.extracted_data).length > 0 && (
                      <ExpandableSummaryBlock
                        extractedData={doc.extracted_data}
                        onSave={(newData) => handleUpdateExtractedData(doc.id, doc.type, newData)}
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right Sidebar: Filing Timeline */}
      <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/90 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[#0D7A63]" />
          <h3 className="font-serif text-base font-semibold text-[#0B1320]">Filing Timeline</h3>
        </div>

        {deadlines
          .filter((d) => d.doc_type === type)
          .map((d) => (
            <div
              key={`${type}-dl`}
              className={`rounded-lg border p-3 text-xs ${
                d.is_overdue
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : d.days_left <= 1
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-emerald-50 border-emerald-200 text-[#0D7A63]'
              }`}
            >
              <p className="font-semibold">
                {d.is_overdue
                  ? `OVERDUE by ${Math.abs(d.days_left)} day${Math.abs(d.days_left) !== 1 ? 's' : ''}`
                  : `${d.days_left} day${d.days_left !== 1 ? 's' : ''} remaining`}
              </p>
              <p className="mt-0.5 text-slate-600">
                Deadline:{' '}
                {new Date(d.deadline_date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
            </div>
          ))}

        <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              type === 'personal'
                ? setPersonalTimeline(Math.max(0, personalTimeline - 1))
                : setBusinessTimeline(Math.max(0, businessTimeline - 1))
            }
            className="w-8 h-8 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className="text-center">
            <p className="font-mono text-xl font-bold text-[#0B1320]">
              {type === 'personal' ? personalTimeline : businessTimeline}
            </p>
            <p className="text-[11px] text-slate-500">days</p>
          </div>
          <button
            type="button"
            onClick={() =>
              type === 'personal'
                ? setPersonalTimeline(personalTimeline + 1)
                : setBusinessTimeline(businessTimeline + 1)
            }
            className="w-8 h-8 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => sendEmail(type)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Send {type === 'personal' ? 'Personal' : 'Business'} Approval Email
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <ConfirmModal {...modalProps} />
      <DocumentPreviewModal doc={previewDoc} onClose={closePreview} />

      <div>
        <Link
          to="/admin-dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1320]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Client Management
        </Link>
      </div>

      {/* Client Dossier Header Card */}
      <section className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#112238] text-[#C59B4E] font-mono text-base font-bold flex items-center justify-center shrink-0">
              {(userDetail.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B1320] truncate">
                {userDetail.name || 'Unnamed Client'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 truncate">{userDetail.email}</p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {currentUser?.role === 'super_admin' && currentUser.id !== userDetail.id ? (
                  <select
                    value={userDetail.role}
                    onChange={(e) => handleChangeRole(e.target.value)}
                    className="h-7 px-2.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] cursor-pointer"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                    {userDetail.role === 'super_admin' && (
                      <option value="super_admin" disabled>
                        super_admin
                      </option>
                    )}
                  </select>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-semibold text-[#0B1320]">
                    {userDetail.role}
                  </span>
                )}

                {userDetail.role === 'user' &&
                  (currentUser?.role === 'super_admin' ? (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">Assigned CPA:</span>
                      <select
                        value={userDetail.assigned_admin_id || ''}
                        onChange={(e) => handleAssignAdmin(e.target.value)}
                        className="h-7 px-2.5 rounded-full border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#0B1320] cursor-pointer"
                      >
                        <option value="">-- Unassigned --</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name || s.email} ({s.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-xs font-medium text-[#0D7A63]">
                      <UserCheck className="w-3.5 h-3.5" />
                      {userDetail.assigned_admin_id === currentUser?.id
                        ? 'Assigned to You'
                        : userDetail.assigned_admin_name
                          ? `Assigned to: ${userDetail.assigned_admin_name}`
                          : 'Unassigned'}
                    </span>
                  ))}

                {!userDetail.engagement_acknowledged_at && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                    <Clock className="w-3 h-3" />
                    Engagement not acknowledged
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={submitAllDocs}
              className="px-3.5 py-2 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
            >
              Trigger Submit Review
            </button>
            <select
              value={docSort}
              onChange={(e) => setDocSort(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="asc">Name (A-Z)</option>
              <option value="desc">Name (Z-A)</option>
            </select>
            <select
              value={taxYear}
              onChange={(e) => setTaxYear(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white font-mono text-xs font-medium text-slate-700 cursor-pointer"
            >
              <option value="">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  TY {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportAllToZip}
              title="Download All Docs (ZIP)"
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer inline-flex items-center gap-1 text-xs font-medium"
            >
              <Archive className="w-3.5 h-3.5" />
              ZIP
            </button>
            <button
              type="button"
              onClick={deleteUser}
              className="h-8 px-3 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
            >
              Delete User
            </button>
          </div>
        </div>

        {/* Summary Chips */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#0D7A63]" />
            <strong className="font-mono text-[#0B1320]">{personalDocs.length}</strong> personal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-[#112238]" />
            <strong className="font-mono text-[#0B1320]">{businessDocs.length}</strong> business
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#C59B4E]" />
            <strong className="font-mono text-[#0B1320]">{returnDocs.length}</strong> returns
          </span>
          <span className="inline-flex items-center gap-1.5 pl-3 border-l border-slate-200">
            <Folder className="w-3.5 h-3.5 text-slate-400" />
            <strong className="font-mono text-[#0B1320]">
              {personalDocs.length + businessDocs.length + returnDocs.length}
            </strong>{' '}
            total
          </span>
        </div>
      </section>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1 border border-slate-200">
        {[
          { key: 'personal', label: `Personal Docs (${personalDocs.length})`, icon: FileText },
          { key: 'business', label: `Business Docs (${businessDocs.length})`, icon: Briefcase },
          { key: 'returns', label: `Returns for Review (${returnDocs.length})`, icon: Send },
          { key: 'audit', label: 'Audit Trail', icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active ? 'bg-white text-[#0B1320] shadow-xs' : 'text-slate-600 hover:text-[#0B1320]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'personal' && renderDocReviewList(personalDocs, 'personal')}
      {activeTab === 'business' && renderDocReviewList(businessDocs, 'business')}

      {/* Tab: Returns */}
      {activeTab === 'returns' && (
        <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                Admin Returns &amp; Deliverables
              </h2>
              <p className="text-xs text-slate-500">
                Upload finalized tax returns and dispatch to the client for e-approval.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="file"
                hidden
                ref={adminDocInputRef}
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                onChange={(e) => {
                  if (e.target.files[0]) uploadAdminDoc(e.target.files[0]);
                }}
              />
              <button
                type="button"
                onClick={() => adminDocInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Return
              </button>
              <button
                type="button"
                onClick={markFiled}
                disabled={markFiledLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#112238] hover:bg-[#1B3352] text-white text-xs font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1BC59E]" />
                {markFiledLoading ? 'Filing...' : 'Mark as Filed'}
              </button>
            </div>
          </div>

          {returnDocs.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs sm:text-sm text-slate-500">
              No returns or final documents uploaded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Document</th>
                    <th className="py-3 px-4">Tax Year</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {returnDocs.map((doc) => (
                    <React.Fragment key={doc.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#0B1320]">
                            {doc.doc_label || doc.filename}
                          </p>
                          <p className="font-mono text-xs text-slate-500">{doc.filename}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                          {doc.tax_year || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {new Date(doc.uploaded_at).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusChip status={doc.review_status} note={doc.review_note} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                viewDoc(doc.storage_key, {
                                  filename: doc.filename || doc.doc_label,
                                  subtitle: doc.doc_label,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadDoc(doc.storage_key, doc.filename)}
                              className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleBookmark(doc.type || 'admin', doc.id, doc.bookmarked)
                              }
                              className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  doc.bookmarked ? 'fill-[#C59B4E] text-[#C59B4E]' : 'text-slate-400'
                                }`}
                              />
                            </button>
                            {doc.review_status === 'sent_for_approval' ? (
                              <button
                                type="button"
                                onClick={() => setSendApprovalPanel({ docId: doc.id, note: '' })}
                                disabled={sendingApproval}
                                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] cursor-pointer"
                              >
                                Resend
                              </button>
                            ) : (
                              doc.review_status !== 'filed' &&
                              doc.review_status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => setSendApprovalPanel({ docId: doc.id, note: '' })}
                                  disabled={sendingApproval}
                                  className="px-2.5 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Send for Approval
                                </button>
                              )
                            )}
                            {doc.review_status === 'approved' || doc.review_status === 'filed' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 text-xs text-slate-500">
                                <Lock className="w-3 h-3" />
                                Locked
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => deleteAdminDoc(doc.id)}
                                className="p-1.5 rounded-md border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {sendApprovalPanel?.docId === doc.id && (
                        <tr key={`send-${doc.id}`}>
                          <td colSpan={5} className="p-0">
                            <div className="p-4 bg-emerald-50/70 border-y border-emerald-200 space-y-2.5">
                              <p className="text-xs font-semibold text-[#0D7A63]">
                                {doc.review_status === 'sent_for_approval'
                                  ? 'Resend this document to client for review'
                                  : 'Send this document to client for review'}
                              </p>
                              <textarea
                                rows={2}
                                placeholder="Optional note to client (e.g. 'Please review page 3')..."
                                value={sendApprovalPanel.note}
                                onChange={(e) =>
                                  setSendApprovalPanel((prev) => ({
                                    ...prev,
                                    note: e.target.value,
                                  }))
                                }
                                className="w-full p-2.5 rounded-lg border border-emerald-200 bg-white text-xs text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSendApprovalPanel(null)}
                                  className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={sendingApproval}
                                  onClick={() =>
                                    sendReturnForApproval(doc.id, sendApprovalPanel.note)
                                  }
                                  className="px-3 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold cursor-pointer"
                                >
                                  {sendingApproval
                                    ? 'Sending...'
                                    : doc.review_status === 'sent_for_approval'
                                      ? 'Resend & Email Client'
                                      : 'Confirm & Email Client'}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab: Audit */}
      {activeTab === 'audit' && (
        <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="font-serif text-base font-semibold text-[#0B1320]">
              Dossier Audit &amp; Review Trail
            </h2>
            <span className="text-xs text-slate-500">
              Client uploads, CPA reviews, and system audit events
            </span>
          </div>
          {auditLog.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-slate-500">
              No audit logs found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-5">Source / IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {auditLog.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                        {log.created_at ? new Date(log.created_at).toLocaleString() : 'N/A'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-[#0B1320]">{log.actor_name || 'System'}</span>{' '}
                        {log.actor_role && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] uppercase text-slate-600">
                            {log.actor_role}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 font-mono text-[11px] font-semibold text-[#0B1320]">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{log.detail}</td>
                      <td className="py-3 px-5 font-mono text-slate-500">
                        {log.ip_address || log.source || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
