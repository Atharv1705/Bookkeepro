import { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  Lock,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ConfirmModal from './ConfirmModal';
import DocumentPreviewModal from './DocumentPreviewModal';
import StatusChip from './StatusChip';
import { useConfirmModal } from '../hooks/useConfirmModal';
import { useDocumentViewer } from '../hooks/useDocumentViewer';
import { getDefaultTaxYear, getSupportedTaxYears } from '../utils/taxYear';

const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.xls', '.xlsx', '.zip'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function isValidUploadFile(file, showToast) {
  if (!file) return false;
  const name = file.name || '';
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    showToast(
      `Unsupported file type "${name}". Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, ZIP.`,
      'error',
    );
    return false;
  }
  if (file.size > MAX_FILE_BYTES) {
    showToast(`File "${name}" exceeds the 10MB size limit.`, 'error');
    return false;
  }
  return true;
}

const VAULT_CONFIG = {
  personal: {
    eyebrow: 'Individual & Family Compliance',
    title: 'Personal Tax Documents Vault',
    subtitlePrefix:
      'Upload government forms (W-2, 1099, K-1), identification, mortgage interest statements, and deduction receipts',
    sectionTitle: 'Required Tax Forms & Schedules',
    sectionDesc: 'Standard organizer and individual tax forms prepared for your return.',
    searchPlaceholder: 'Filter required forms...',
    emptyTemplates:
      'No personal templates assigned for this tax year yet. You can upload files in the supplementary vault on the right.',
    extraTitle: 'Supplementary Personal Files & Receipts',
    extraDesc: 'Drag and drop extra statements, tax notices, or itemized deduction receipts.',
    extraEmptyPrefix: 'No supplementary personal files uploaded for TY',
    transmitTitle: 'Finished Uploading Personal Records?',
    transmitDesc:
      'Notify your advisory team that all W-2s, 1099s, and supporting documents have been uploaded for TY',
    transmitToast: 'Personal documents transmitted to CPA review team',
    apiCategory: 'personal',
    apiBase: '/api/upload/personal-documents',
    notifyCategory: 'Personal',
    docTypeKey: 'doc_type',
    badgeType: 'security',
    countNoun: 'document',
    countNounPlural: 'documents',
  },
  business: {
    eyebrow: 'Corporate & Statutory Ledgers',
    title: 'Business Documents & Statement Ingestion',
    subtitlePrefix:
      'Upload raw bank statements, Form 1120-S / 1065 schedules, payroll summaries, and asset ledgers',
    sectionTitle: 'Required Business Schedules & Ledgers',
    sectionDesc:
      'Standard corporate returns and verification documentation for Form 1120, 1120-S, and 1065 partnerships.',
    searchPlaceholder: 'Filter business schedules...',
    emptyTemplates:
      'No business templates assigned for this tax year yet. You can upload statements in the supplementary vault on the right.',
    extraTitle: 'Supplementary Statements & Receipts',
    extraDesc: 'Drag and drop CSV/PDF bank feeds, invoices, or payroll ledgers.',
    extraEmptyPrefix: 'No supplementary business files uploaded for TY',
    transmitTitle: 'Finished Uploading Business Ledgers?',
    transmitDesc:
      'Submit your finalized entity books and bank statements to our CPA team for TY',
    transmitToast: 'Business documents transmitted to CPA review team',
    apiCategory: 'business',
    apiBase: '/api/upload/business-documents',
    notifyCategory: 'Business',
    docTypeKey: 'business_type',
    badgeType: 'ai',
    countNoun: 'file',
    countNounPlural: 'files',
  },
};

export default function DocumentVault({ mode = 'personal' }) {
  const cfg = VAULT_CONFIG[mode] || VAULT_CONFIG.personal;
  const { authFetch } = useAuth();
  const { showToast } = useToast();
  const { modalProps, openConfirm } = useConfirmModal();
  const { previewDoc, viewDoc, closePreview } = useDocumentViewer(authFetch, showToast);

  const [taxYear, setTaxYear] = useState(getDefaultTaxYear);
  const [docs, setDocs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [extraProgress, setExtraProgress] = useState(null);
  const [transmitting, setTransmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRefs = useRef({});
  const extraFileRef = useRef(null);

  const fetchTemplatesAndDocs = useCallback(async () => {
    setLoading(true);
    try {
      const [tplRes, docRes] = await Promise.all([
        authFetch(`/api/upload/templates?category=${cfg.apiCategory}&tax_year=${taxYear}`),
        authFetch(`${cfg.apiBase}?tax_year=${taxYear}`),
      ]);
      if (tplRes.ok) {
        setTemplates(await tplRes.json());
      } else {
        showToast('Could not load document templates', 'error');
      }
      if (docRes.ok) {
        setDocs(await docRes.json());
      } else {
        showToast('Could not load uploaded documents', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error loading vault data', 'error');
    } finally {
      setLoading(false);
    }
  }, [authFetch, cfg.apiBase, cfg.apiCategory, showToast, taxYear]);

  useEffect(() => {
    fetchTemplatesAndDocs();
  }, [fetchTemplatesAndDocs]);

  const uploadSingleFile = async (file, docType, { skipFetch = false, silentSuccess = false } = {}) => {
    if (!isValidUploadFile(file, showToast)) return false;

    const fd = new FormData();
    fd.append('file', file);
    fd.append('tax_year', taxYear);
    fd.append(cfg.docTypeKey, docType);

    try {
      const res = await authFetch(cfg.apiBase, {
        method: 'POST',
        body: fd,
      });
      if (res.ok) {
        if (!silentSuccess) showToast('Document uploaded successfully', 'success');
        if (!skipFetch) await fetchTemplatesAndDocs();
        return true;
      }
      const data = await res.json().catch(() => ({}));
      showToast(data.detail || `Failed to upload ${file.name}`, 'error');
      return false;
    } catch (err) {
      console.error(err);
      showToast(`Upload failed for ${file.name} due to network error`, 'error');
      return false;
    }
  };

  const handleSlotUpload = async (file, docType) => {
    if (!file || uploadingSlot) return;
    setUploadingSlot(docType);
    try {
      await uploadSingleFile(file, docType);
    } finally {
      setUploadingSlot(null);
    }
  };

  const deleteDoc = (id) => {
    openConfirm({
      title: 'Delete Document',
      message: 'Are you sure you want to delete this document?\nThis action cannot be undone.',
      isDestructive: true,
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          const res = await authFetch(`${cfg.apiBase}/${id}`, { method: 'DELETE' });
          if (res.ok) {
            showToast('Document deleted', 'success');
            fetchTemplatesAndDocs();
          } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.detail || 'Delete failed', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Delete failed due to network error', 'error');
        }
      },
    });
  };

  const handleExtraUpload = async (fileList) => {
    const validFiles = Array.from(fileList || []).filter((file) => isValidUploadFile(file, showToast));
    if (validFiles.length === 0) return;

    let succeeded = 0;
    const baseStamp = Date.now();
    for (let idx = 0; idx < validFiles.length; idx += 1) {
      setExtraProgress({ current: idx + 1, total: validFiles.length, name: validFiles[idx].name });
      const ok = await uploadSingleFile(validFiles[idx], `other_${baseStamp}_${idx}`, {
        skipFetch: true,
        silentSuccess: true,
      });
      if (ok) succeeded += 1;
    }
    setExtraProgress(null);

    if (succeeded > 0) {
      showToast(
        `${succeeded} supplementary ${succeeded === 1 ? 'file' : 'files'} uploaded successfully`,
        'success',
      );
      await fetchTemplatesAndDocs();
    }
  };

  const notifyComplete = async () => {
    if (transmitting) return;
    if (docs.length === 0) {
      showToast('Upload at least one document before transmitting to your CPA.', 'error');
      return;
    }
    setTransmitting(true);
    try {
      const res = await authFetch('/api/upload/notify-upload-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_count: docs.length, doc_category: cfg.notifyCategory }),
      });
      if (res.ok) {
        showToast(cfg.transmitToast, 'success');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.detail || 'Failed to transmit for approval', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error sending for approval', 'error');
    } finally {
      setTransmitting(false);
    }
  };

  const years = getSupportedTaxYears();
  const getDocTypeField = (d) => d.doc_type ?? d.business_type;
  const filteredTemplates = templates.filter((dt) =>
    !searchQuery.trim()
      ? true
      : dt.name?.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const extraDocs = docs.filter((d) => getDocTypeField(d)?.startsWith('other'));

  return (
    <div className="space-y-6">
      <ConfirmModal {...modalProps} />
      <DocumentPreviewModal doc={previewDoc} onClose={closePreview} />

      {/* Top Navigation & Tax Year Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1320] transition-colors self-start"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to Client Overview
        </Link>

        <div className="inline-flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Tax Year:</span>
          <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 border border-slate-200">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setTaxYear(y)}
                className={`px-3 py-1 rounded-md font-mono text-xs font-semibold transition-colors cursor-pointer ${
                  taxYear === y
                    ? 'bg-white text-[#0B1320] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1320]'
                }`}
              >
                TY {y}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Crisp Executive Header */}
      <div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold uppercase tracking-[0.14em] text-[#0D7A63]">
            {cfg.eyebrow}
          </span>
          <span className="text-slate-300">&middot;</span>
          {cfg.badgeType === 'ai' ? (
            <span className="inline-flex items-center gap-1 font-semibold text-[#0D7A63]">
              <Sparkles className="w-3.5 h-3.5" />
              AI Statement Extraction Enabled
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Lock className="w-3 h-3 text-[#0D7A63]" />
              Access-Controlled Vault &middot; TY {taxYear}
            </span>
          )}
          <span className="text-slate-300">&middot;</span>
          <span className="font-mono font-semibold text-[#0B1320]">
            {docs.length} {docs.length === 1 ? cfg.countNoun : cfg.countNounPlural} on record
          </span>
        </div>
        <h1 className="mt-1 font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-[#0B1320]">
          {cfg.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {cfg.subtitlePrefix} for Tax Year {taxYear}.
        </p>
      </div>

      {/* 2-Column Sticky CPA Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Required Forms & Schedules */}
        <section className="xl:col-span-7 rounded-xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                  {cfg.sectionTitle}
                </h2>
                <p className="text-xs text-slate-500">{cfg.sectionDesc}</p>
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-600 shrink-0 whitespace-nowrap">
                {templates.filter((dt) => docs.some((d) => getDocTypeField(d) === dt.name)).length}/
                {templates.length} uploaded
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={cfg.searchPlaceholder}
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                {cfg.emptyTemplates}
              </div>
            ) : (
              filteredTemplates.map((dt, i) => {
                const uploaded = docs.filter((d) => getDocTypeField(d) === dt.name);
                const latestDoc = uploaded[0] || null;
                const isRejected = latestDoc?.review_status === 'rejected';
                const isApproved = latestDoc?.review_status === 'approved';
                const isFiled = latestDoc?.review_status === 'filed';
                const isSlotUploading = uploadingSlot === dt.name;

                return (
                  <div
                    key={dt.name + i}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedFile = e.dataTransfer.files?.[0];
                      if (!droppedFile) return;
                      if (!uploaded.length || isRejected) {
                        handleSlotUpload(droppedFile, dt.name);
                      } else {
                        showToast('Document already uploaded for this type and year.', 'error');
                      }
                    }}
                    className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isRejected ? 'bg-red-50/40' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400 w-5 shrink-0">
                          {i + 1}.
                        </span>
                        <p className="text-sm font-semibold text-[#0B1320] truncate">{dt.name}</p>
                      </div>
                      <div className="mt-1.5 pl-7 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        {isSlotUploading ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#0D7A63]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Uploading document...
                          </span>
                        ) : latestDoc ? (
                          <>
                            <StatusChip
                              status={latestDoc.review_status || 'pending'}
                              note={latestDoc.review_note}
                            />
                            <span className="font-mono text-[11px] text-slate-500 truncate max-w-[220px]">
                              {latestDoc.filename}
                            </span>
                          </>
                        ) : dt.download ? (
                          <a
                            href={dt.download}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#0D7A63] hover:text-[#09614E] underline"
                          >
                            <Download className="w-3 h-3" />
                            Download Blank Template
                          </a>
                        ) : (
                          <span className="text-slate-500">Pending client upload</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0 flex-wrap">
                      <input
                        type="file"
                        hidden
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.zip"
                        ref={(el) => {
                          fileInputRefs.current[dt.name] = el;
                        }}
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleSlotUpload(e.target.files[0], dt.name);
                            e.target.value = null;
                          }
                        }}
                      />

                      {dt.download && (
                        <a
                          href={dt.download}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-500" />
                          Template
                        </a>
                      )}

                      {(!uploaded.length || isRejected) && (
                        <button
                          type="button"
                          disabled={Boolean(uploadingSlot)}
                          onClick={() => fileInputRefs.current[dt.name]?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112238] hover:bg-[#1B3352] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {isSlotUploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          {isSlotUploading
                            ? 'Uploading...'
                            : isRejected
                              ? 'Re-upload'
                              : 'Upload Form'}
                        </button>
                      )}

                      {uploaded.map((doc) => (
                        <div key={doc.id} className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              viewDoc(doc.storage_key, {
                                filename: doc.filename,
                                subtitle: `${dt.name} · TY ${taxYear}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#0B1320] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            View
                          </button>
                          {!isApproved && !isFiled && (
                            <button
                              type="button"
                              onClick={() => deleteDoc(doc.id)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete Document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right 5 cols: Supplementary Files & Transmit */}
        <div className="xl:col-span-5 space-y-5 xl:sticky xl:top-20">
          <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                  {cfg.extraTitle}
                </h2>
                <p className="text-xs text-slate-500">{cfg.extraDesc}</p>
              </div>
              <button
                type="button"
                disabled={Boolean(extraProgress)}
                onClick={() => extraFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
              >
                {extraProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {extraProgress ? 'Uploading...' : 'Browse Files'}
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div
                onClick={() => !extraProgress && extraFileRef.current?.click()}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (!extraProgress && e.dataTransfer.files?.length > 0) {
                    handleExtraUpload(e.dataTransfer.files);
                  }
                }}
                className={`rounded-xl border border-dashed p-5 text-center transition-colors cursor-pointer ${
                  isDragOver
                    ? 'border-[#0D7A63] bg-emerald-50/50'
                    : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0D7A63]/70'
                }`}
              >
                <input
                  type="file"
                  multiple
                  hidden
                  ref={extraFileRef}
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.zip"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleExtraUpload(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#112238] flex items-center justify-center mx-auto">
                  {extraProgress ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#0D7A63]" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                </div>
                {extraProgress ? (
                  <div className="mt-2.5 space-y-1.5">
                    <p className="text-xs font-semibold text-[#0D7A63]">
                      Uploading file {extraProgress.current} of {extraProgress.total}:{' '}
                      {extraProgress.name}
                    </p>
                    <div className="w-48 h-1.5 mx-auto rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0D7A63] transition-all"
                        style={{
                          width: `${Math.round((extraProgress.current / extraProgress.total) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-2.5 text-xs font-semibold text-[#0B1320]">
                      Drag and drop files here, or click to browse
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      PDF, PNG, JPG, WEBP, DOC, DOCX, XLS, XLSX, ZIP &middot; Max 10MB per file
                    </p>
                  </>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  <span>Uploaded Supplemental Documents ({extraDocs.length})</span>
                </div>

                {extraDocs.length === 0 ? (
                  <div className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-4 text-center text-xs text-slate-500">
                    {cfg.extraEmptyPrefix} {taxYear} yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/90 overflow-hidden">
                    {extraDocs.map((doc) => {
                      const locked =
                        doc.review_status === 'approved' || doc.review_status === 'filed';
                      return (
                        <div
                          key={doc.id}
                          className="px-3.5 py-2.5 bg-white hover:bg-slate-50/80 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#0B1320] truncate">
                                {doc.filename}
                              </p>
                              <div className="mt-0.5">
                                <StatusChip
                                  status={doc.review_status || 'pending'}
                                  note={doc.review_note}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                viewDoc(doc.storage_key, {
                                  filename: doc.filename,
                                  subtitle: `Supplemental · TY ${taxYear}`,
                                })
                              }
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                            >
                              View
                            </button>
                            {!locked && (
                              <button
                                type="button"
                                onClick={() => deleteDoc(doc.id)}
                                className="px-2 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-[11px] font-medium text-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Transmit Action Box */}
          <section className="rounded-xl bg-[#112238] text-white p-5 space-y-3">
            <div>
              <h3 className="font-serif text-base font-semibold text-white">
                {cfg.transmitTitle}
              </h3>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                {cfg.transmitDesc} {taxYear}.
              </p>
            </div>
            <button
              type="button"
              disabled={transmitting}
              onClick={notifyComplete}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {transmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {transmitting ? 'Transmitting...' : 'Transmit for CPA Processing'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
