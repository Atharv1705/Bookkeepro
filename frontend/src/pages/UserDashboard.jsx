import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderLock,
  MessageSquare,
  Scale,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChatbot } from '../context/ChatbotContext';
import { useToast } from '../context/ToastContext';
import CountUp from '../components/CountUp';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import StatusChip from '../components/StatusChip';
import { useDocumentViewer } from '../hooks/useDocumentViewer';
import { getDefaultTaxYear } from '../utils/taxYear';

export default function UserDashboard() {
  const { user, authFetch } = useAuth();
  const { openChatbot } = useChatbot();
  const { showToast } = useToast();
  const { previewDoc, viewDoc, closePreview } = useDocumentViewer(authFetch, showToast);
  const [engagementChecked, setEngagementChecked] = useState(false);
  const [engagementDisabled, setEngagementDisabled] = useState(false);
  const [adminDocs, setAdminDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docLoading, setDocLoading] = useState(false);
  const [engagementLink, setEngagementLink] = useState(null);
  const [deadlines, setDeadlines] = useState([]);
  const [rejectPanel, setRejectPanel] = useState(null);

  const defaultTaxYear = getDefaultTaxYear();

  const checkEngagement = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.engagement_acknowledged_at) {
          setEngagementChecked(true);
          setEngagementDisabled(true);
        }
      }

      const tplRes = await authFetch(
        `/api/upload/templates?category=engagement&tax_year=${defaultTaxYear}`,
      );
      if (tplRes.ok) {
        const tpls = await tplRes.json();
        if (tpls && tpls.length > 0) {
          setEngagementLink(tpls[0].download);
        } else {
          setEngagementLink('/Engagement_Letter_Template.pdf');
        }
      } else {
        setEngagementLink('/Engagement_Letter_Template.pdf');
      }
    } catch (err) {
      console.error(err);
      setEngagementLink('/Engagement_Letter_Template.pdf');
    }
  }, [authFetch, defaultTaxYear]);

  const loadAdminDocs = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await authFetch('/api/upload/admin-documents');
      if (res.ok) {
        setAdminDocs(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDocs(false);
    }
  }, [authFetch]);

  const loadDeadlines = useCallback(async () => {
    try {
      const res = await authFetch('/api/review/my-deadlines');
      if (res.ok) {
        const data = await res.json();
        setDeadlines(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load deadlines:', err);
    }
  }, [authFetch]);

  useEffect(() => {
    checkEngagement();
    loadAdminDocs();
    loadDeadlines();
  }, [checkEngagement, loadAdminDocs, loadDeadlines]);

  useEffect(() => {
    const hasPending = adminDocs.some((d) => d.ai_summary === null);
    if (!hasPending) return undefined;
    const timer = setInterval(loadAdminDocs, 15000);
    return () => clearInterval(timer);
  }, [adminDocs, loadAdminDocs]);

  const handleEngagementChange = async (e) => {
    const isChecked = e.target.checked;
    if (!isChecked) {
      setEngagementChecked(true);
      return;
    }
    try {
      setEngagementChecked(true);
      const res = await authFetch('/api/auth/acknowledge-engagement', { method: 'POST' });
      if (res.ok) {
        showToast('Engagement Letter acknowledged successfully', 'success');
        setEngagementDisabled(true);
      } else {
        setEngagementChecked(false);
      }
    } catch (err) {
      console.error(err);
      setEngagementChecked(false);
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

  const respondDoc = async (docId, approved, reason = '') => {
    if (docLoading) return;
    setDocLoading(true);
    try {
      const res = await authFetch('/api/review/admin-doc-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doc_id: docId, status: approved ? 'approved' : 'rejected', reason }),
      });
      if (res.ok) {
        setRejectPanel(null);
        showToast(`Document ${approved ? 'approved' : 'rejected'} successfully`, 'success');
        loadAdminDocs();
      } else {
        showToast('Failed to submit response', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error', 'error');
    } finally {
      setDocLoading(false);
    }
  };

  const totalDeliverables = adminDocs.length;
  const approvedDocs = adminDocs.filter(
    (d) => d.review_status === 'approved' || d.review_status === 'filed',
  ).length;
  const pendingReviewDocs = adminDocs.filter(
    (d) => d.review_status === 'sent_for_approval',
  ).length;
  const percentApproved =
    totalDeliverables > 0 ? Math.round((approvedDocs / totalDeliverables) * 100) : 0;

  const upcomingDeadlines = deadlines.filter((d) => typeof d.days_left === 'number');
  const minDeadline =
    upcomingDeadlines.length > 0
      ? upcomingDeadlines.reduce(
        (min, d) => (d.days_left < min.days_left ? d : min),
        upcomingDeadlines[0],
      )
      : null;
  const isAnyOverdue = deadlines.some((d) => d.is_overdue || d.days_left < 0);

  return (
    <div className="space-y-6">
      <DocumentPreviewModal doc={previewDoc} onClose={closePreview} />

      {/* 1. Crisp Luminous Executive Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-[0.14em] text-[#0D7A63]">
              Client Advisory Vault
            </span>
            <span className="text-slate-300">&middot;</span>
            <span className="font-mono text-slate-600">TY {defaultTaxYear}</span>
            <span className="text-slate-300">&middot;</span>
            <span>Secure Client Portal</span>
          </div>
          <h1 className="mt-1 font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-[#0B1320]">
            Welcome, {user?.name || user?.email?.split('@')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Client management portal for structured document collection, AI accounting workflows, and CFO/CPA deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
          <div className="rounded-lg bg-white border border-slate-200 px-3.5 py-2 flex items-center gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Deliverables Approved
              </p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#0B1320]">
                {totalDeliverables === 0 ? '—' : `${percentApproved}%`}
              </p>
            </div>
            <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0D7A63] rounded-full transition-all duration-500"
                style={{ width: `${totalDeliverables === 0 ? 0 : percentApproved}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Urgent Filing Deadlines Banner */}
      {deadlines && deadlines.some((d) => d.days_left <= 7) && (
        <div
          className={`rounded-xl bg-white border px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isAnyOverdue ? 'border-red-200/90' : 'border-amber-200/90'
            }`}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isAnyOverdue ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'
                }`}
            >
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0B1320]">
                Action Required: Upcoming CPA Filing Deadlines
              </p>
              <div className="mt-0.5 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                {deadlines
                  .filter((d) => d.days_left <= 7)
                  .map((d, idx) => (
                    <span key={idx}>
                      <strong className="text-slate-700">{d.doc_type?.toUpperCase()}:</strong>{' '}
                      {d.is_overdue || d.days_left < 0 ? (
                        <span className="font-semibold text-red-600">
                          Overdue by {Math.abs(d.days_left)} day(s)
                        </span>
                      ) : (
                        <span>
                          Due in {d.days_left} day(s) ({new Date(d.deadline_date).toLocaleDateString()})
                        </span>
                      )}
                    </span>
                  ))}
              </div>
            </div>
          </div>
          <Link
            to="/upload-personal"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors shrink-0 self-start sm:self-auto ${isAnyOverdue ? 'text-red-700 hover:text-red-900' : 'text-amber-800 hover:text-amber-950'
              }`}
          >
            Open Personal Vault
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* 3. Unified 4-Column Hairline KPI Ledger Strip */}
      <section
        aria-label="Client Vault Metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200/80 rounded-xl overflow-hidden border border-slate-200/90"
      >
        <div className="bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Deliverables</span>
            <FolderLock className="w-4 h-4 text-[#112238]" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#0B1320]">
            <CountUp value={totalDeliverables} />
          </p>
          <p className="mt-1 text-xs text-slate-500">TY {defaultTaxYear} CPA packages</p>
        </div>

        <div className="bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Needs Your Review</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#0B1320]">
              <CountUp value={pendingReviewDocs} />
            </p>
            {pendingReviewDocs > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" title="Action pending" />
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">Awaiting client sign-off</p>
        </div>

        <div className="bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Approved</span>
            <CheckCircle2 className="w-4 h-4 text-[#0D7A63]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#0B1320]">
              <CountUp value={approvedDocs} />
            </p>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#0D7A63]">
              {percentApproved}% approved
            </span>
          </div>
          <div className="mt-2 h-1 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#0D7A63] rounded-full transition-all"
              style={{ width: `${percentApproved}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Next Deadline</span>
            <AlertTriangle
              className={`w-4 h-4 ${isAnyOverdue ? 'text-red-600' : 'text-[#112238]'}`}
            />
          </div>
          <p
            className={`mt-2 font-serif text-2xl sm:text-[26px] font-semibold leading-tight ${isAnyOverdue ? 'text-red-600' : 'text-[#0B1320]'
              }`}
          >
            {!minDeadline
              ? 'None'
              : minDeadline.is_overdue || minDeadline.days_left < 0
                ? 'Overdue'
                : `${minDeadline.days_left} days`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {minDeadline
              ? `${minDeadline.doc_type?.toUpperCase()} · ${new Date(minDeadline.deadline_date).toLocaleDateString()}`
              : 'No active filing deadlines'}
          </p>
        </div>
      </section>

      {/* 4. Professional Engagement Letter Section */}
      <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Scale className="w-4 h-4 text-[#112238] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                Professional Engagement Letter
              </h2>
              <p className="text-xs text-slate-500">
                Annual terms of engagement &amp; professional representation for Tax Year {defaultTaxYear}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${engagementDisabled ? 'text-[#0D7A63]' : 'text-amber-700'
                }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${engagementDisabled ? 'bg-[#0D7A63]' : 'bg-amber-500'
                  }`}
              />
              {engagementDisabled ? 'Acknowledged & Verified' : 'Signature Required'}
            </span>

            {engagementLink && (
              <a
                href={engagementLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                Download PDF
              </a>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#F8FAFC]">
          <label
            className={`flex items-start justify-between gap-4 ${engagementDisabled ? 'cursor-default' : 'cursor-pointer'
              }`}
          >
            <span className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={engagementChecked}
                disabled={engagementDisabled}
                onChange={handleEngagementChange}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0D7A63] focus:ring-[#0D7A63] cursor-pointer"
              />
              <span>
                <span className="block text-sm font-semibold text-[#0B1320]">
                  I acknowledge and accept the ABC CPA Engagement Agreement
                </span>
                <span className="block mt-0.5 text-xs text-slate-500">
                  Authorizes our advisory team to prepare filings, represent your accounts, and maintain confidential financial ledgers.
                </span>
              </span>
            </span>
            {engagementChecked && (
              <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0 mt-0.5" />
            )}
          </label>
        </div>
      </section>

      {/* 5. Direct Vault Access — 2-Column Executive Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between saas-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#112238] text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Form 1040 / W-2
                  </p>
                  <h2 className="font-serif text-lg font-semibold text-[#0B1320]">
                    Personal Tax Documents
                  </h2>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              Upload wage statements, 1099 contracts, government IDs, mortgage statements, and itemized deduction records.
            </p>

            <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                W-2s, 1099-NEC, 1099-INT/DIV &amp; K-1 Pass-Throughs
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                Prior-Year Returns &amp; Signed Taxpayer Organizers
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                Mortgage 1098 &amp; Charitable Deduction Receipts
              </li>
            </ul>
          </div>

          {engagementChecked ? (
            <Link
              to="/upload-personal"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors"
            >
              Access Personal Vault
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] opacity-50 cursor-not-allowed text-white text-sm font-semibold"
            >
              Access Personal Vault
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 flex flex-col justify-between saas-card-hover">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0D7A63] text-white flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    1120-S / LLC / P&amp;L
                  </p>
                  <h2 className="font-serif text-lg font-semibold text-[#0B1320]">
                    Business &amp; Entity Documents
                  </h2>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              Upload bank statements for AI reconciliation, payroll summaries, corporate agreements, and asset depreciation logs.
            </p>

            <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                Instant AI Ingestion from Bank Statements (PDF/Image)
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                Form 1120, 1120-S &amp; 1065 Partnership Filings
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                Balance Sheet, Trial Balance &amp; QuickBooks Ledgers
              </li>
            </ul>
          </div>

          {engagementChecked ? (
            <Link
              to="/upload-business"
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#112238] hover:bg-[#1B3352] text-white text-sm font-semibold transition-colors"
            >
              Access Business Vault
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#112238] opacity-50 cursor-not-allowed text-white text-sm font-semibold"
            >
              Access Business Vault
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* 6. AI Assistant Advisory Strip */}
      <section className="rounded-xl executive-dark-surface text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#1E3656]">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-white/10 text-[#C59B4E] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif text-base font-semibold text-white">
              Ask the ABC CPA Vault Assistant
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Get immediate answers about your uploaded documents, close workflows, tax statuses, and CFO deliverables.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openChatbot}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <MessageSquare className="w-4 h-4" />
          Open Assistant
        </button>
      </section>

      {/* 7. Final Tax Returns & CPA Deliverables Table */}
      <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <FileCheck2 className="w-4 h-4 text-[#0D7A63] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                Final Tax Returns &amp; CPA Deliverables
              </h2>
              <p className="text-xs text-slate-500">
                Official tax filings, audit defense packages, and reconciled P&amp;L statements finalized by your advisory partner.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-500 shrink-0">
            {adminDocs.length} {adminDocs.length === 1 ? 'deliverable available' : 'deliverables available'}
          </span>
        </div>

        {loadingDocs ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : adminDocs.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <FileText className="w-6 h-6 text-slate-300 mx-auto" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No Deliverables Published Yet
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              Once our CPAs review your statements and prepare final returns, they will appear here for your review and approval.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Document Label &amp; File</th>
                  <th className="py-3 px-4">Date Prepared</th>
                  <th className="py-3 px-4">Status &amp; Client Action</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {adminDocs.map((doc) => (
                  <React.Fragment key={doc.id}>
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-md bg-slate-100 text-[#112238] flex items-center justify-center shrink-0">
                            <FileSpreadsheet className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0B1320] truncate">{doc.doc_label}</p>
                            <p className="font-mono text-xs text-slate-500 truncate">{doc.filename}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {new Date(doc.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusChip status={doc.review_status || 'pending'} note={doc.review_note} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              viewDoc(doc.storage_key, {
                                filename: doc.filename,
                                subtitle: doc.doc_label,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] transition-colors cursor-pointer"
                            title="View Document"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDoc(doc.storage_key, doc.filename)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] transition-colors cursor-pointer"
                            title="Download Document"
                          >
                            <Download className="w-3.5 h-3.5 text-slate-500" />
                            Download
                          </button>
                          {doc.review_status === 'sent_for_approval' && (
                            <>
                              <button
                                type="button"
                                onClick={() => respondDoc(doc.id, true)}
                                disabled={docLoading}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0D7A63] hover:bg-[#09614E] text-white text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectPanel({ docId: doc.id, note: '' })}
                                disabled={docLoading}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Request Changes
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {rejectPanel?.docId === doc.id && (
                      <tr key={`reject-${doc.id}`}>
                        <td colSpan={4} className="p-0">
                          <div className="p-5 bg-red-50/70 border-y border-red-200 space-y-3">
                            <p className="text-xs font-semibold text-red-700">
                              Specify Revisions Needed for CPA Review
                            </p>
                            <textarea
                              rows={3}
                              placeholder="Please explain the discrepancy, missing deduction, or change requested..."
                              value={rejectPanel.note}
                              onChange={(e) =>
                                setRejectPanel((prev) => ({ ...prev, note: e.target.value }))
                              }
                              className="w-full p-3 rounded-lg border border-red-200 bg-white text-xs text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-red-500"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setRejectPanel(null)}
                                className="px-3.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1320] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={docLoading}
                                onClick={() => respondDoc(doc.id, false, rejectPanel.note)}
                                className="px-3.5 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                              >
                                Submit Revision Request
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
    </div>
  );
}
