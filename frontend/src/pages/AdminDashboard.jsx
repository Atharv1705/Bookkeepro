import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import DOMPurify from 'dompurify';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  LayoutGrid,
  List,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ConfirmModal from '../components/ConfirmModal';
import CountUp from '../components/CountUp';
import { useConfirmModal } from '../hooks/useConfirmModal';
import { getDefaultTaxYear, getSupportedTaxYears } from '../utils/taxYear';

const AVATAR_TONES = [
  'bg-indigo-600 text-white',
  'bg-[#0D7A63] text-white',
  'bg-amber-600 text-white',
  'bg-[#112238] text-white',
];

function getInitials(name) {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AB';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminDashboard() {
  const { authFetch, user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const { showToast } = useToast();
  const { modalProps, openConfirm } = useConfirmModal();

  const [stats, setStats] = useState({
    total_users: 0,
    pending_personal: 0,
    pending_business: 0,
    admins: 0,
  });
  const [bookmarks, setBookmarks] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [userSort, setUserSort] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [filterYear, setFilterYear] = useState(() => getDefaultTaxYear().toString());
  const [adminAssignmentFilter, setAdminAssignmentFilter] = useState('all');
  const [staffList, setStaffList] = useState([]);
  const [tab, setTab] = useState('users');
  const [loading, setLoading] = useState(true);

  const fetchStaff = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/admin/staff');
      if (res.ok) {
        setStaffList(await res.json());
      }
    } catch (err) {
      console.error('Failed to load staff list', err);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleAssignAdmin = async (userId, newAdminId) => {
    try {
      const res = await authFetch(`/api/auth/admin/users/${userId}/assign-admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_id: newAdminId ? parseInt(newAdminId, 10) : null }),
      });
      if (res.ok) {
        const data = await res.json();
        showToast(data.message || 'Admin assigned', 'success');
        setUsers((prev) =>
          prev.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  assigned_admin_id: data.assigned_admin_id,
                  assigned_admin_name: data.assigned_admin_name,
                  assigned_admin_email: data.assigned_admin_email,
                }
              : u,
          ),
        );
        fetchStaff();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to assign admin', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while assigning admin', 'error');
    }
  };

  const [tplCategory, setTplCategory] = useState('personal');
  const [tplYear, setTplYear] = useState(() => getDefaultTaxYear().toString());
  const [templates, setTemplates] = useState([]);
  const [tplName, setTplName] = useState('');
  const [tplFile, setTplFile] = useState(null);
  const [tplLoading, setTplLoading] = useState(false);
  const [tplUploading, setTplUploading] = useState(false);

  const [digestHtml, setDigestHtml] = useState(null);
  const [digestLoading, setDigestLoading] = useState(false);

  const fetchDigest = useCallback(async () => {
    setDigestLoading(true);
    try {
      const res = await authFetch('/api/chatbot/daily-digest');
      if (res.ok) {
        const data = await res.json();
        setDigestHtml(data.digest);
        showToast('AI Daily briefing generated successfully!', 'success');
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.detail || 'Failed to generate daily digest', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error while generating digest', 'error');
    } finally {
      setDigestLoading(false);
    }
  }, [authFetch, showToast]);

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    try {
      let usersUrl = `/api/auth/admin/users?tax_year=${filterYear}`;
      if (isSuperAdmin) {
        if (adminAssignmentFilter !== 'all') {
          usersUrl += `&assigned_admin_id=${adminAssignmentFilter}`;
        }
      } else if (adminAssignmentFilter === 'unassigned') {
        usersUrl += '&assigned_admin_id=unassigned';
      }

      const [usersRes, statsRes, bookmarksRes] = await Promise.all([
        authFetch(usersUrl),
        authFetch(`/api/chatbot/admin-status?tax_year=${filterYear}`),
        authFetch('/api/upload/bookmarks'),
      ]);

      if (bookmarksRes.ok) {
        const payload = await bookmarksRes.json();
        setBookmarks(payload.bookmarks || []);
      }

      let newUsersArray = [];
      let adminsCount = 0;

      if (usersRes.ok) {
        const payload = await usersRes.json();
        newUsersArray = Array.isArray(payload) ? payload : payload.users || [];
        setUsers(newUsersArray);
        adminsCount = newUsersArray.filter(
          (u) => u.role === 'admin' || u.role === 'super_admin',
        ).length;
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats({
          total_users: statsData.total_users,
          pending_personal: statsData.pending_personal,
          pending_business: statsData.pending_business,
          admins: statsData.admin_accounts,
        });
      } else {
        const total = newUsersArray.length;
        const pendingP = newUsersArray.reduce((acc, u) => acc + (u.pending_personal || 0), 0);
        const pendingB = newUsersArray.reduce((acc, u) => acc + (u.pending_business || 0), 0);
        setStats({
          total_users: total,
          pending_personal: pendingP,
          pending_business: pendingB,
          admins: adminsCount,
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [authFetch, filterYear, adminAssignmentFilter, isSuperAdmin]);

  const loadTemplates = useCallback(async () => {
    setTplLoading(true);
    try {
      const res = await authFetch(
        `/api/upload/templates?category=${tplCategory}&tax_year=${tplYear}`,
      );
      if (res.ok) {
        setTemplates(await res.json());
      } else {
        setTemplates([]);
      }
    } catch (err) {
      console.error('Failed to load templates', err);
      setTemplates([]);
    } finally {
      setTplLoading(false);
    }
  }, [authFetch, tplCategory, tplYear]);

  useEffect(() => {
    fetchAdminData();
  }, [authFetch, fetchAdminData, filterYear]);

  useEffect(() => {
    if (tab === 'templates') {
      loadTemplates();
    }
  }, [tab, tplCategory, tplYear, loadTemplates]);

  const handleTplUpload = async (e) => {
    e.preventDefault();
    if (!tplFile || !tplName || tplUploading) return;

    setTplUploading(true);
    const fd = new FormData();
    fd.append('category', tplCategory);
    fd.append('tax_year', tplYear);
    fd.append('name', tplName);
    fd.append('file', tplFile);

    try {
      const res = await authFetch('/api/upload/admin/templates', {
        method: 'POST',
        body: fd,
      });
      if (res.ok) {
        setTplName('');
        setTplFile(null);
        const fileInput = document.getElementById('tplFile');
        if (fileInput) fileInput.value = '';
        loadTemplates();
        showToast('Template uploaded successfully', 'success');
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.detail || 'Template upload failed', 'error');
      }
    } catch (err) {
      console.error('Upload error', err);
      showToast('Network error while uploading template', 'error');
    } finally {
      setTplUploading(false);
    }
  };

  const deleteTemplate = (id) => {
    openConfirm({
      title: 'Delete Template',
      message: 'Are you sure you want to delete this template?',
      isDestructive: true,
      confirmText: 'Delete',
      onConfirm: async () => {
        try {
          const res = await authFetch(`/api/upload/admin/templates/${id}`, {
            method: 'DELETE',
          });
          if (res.ok) {
            loadTemplates();
            showToast('Template deleted', 'success');
          } else {
            showToast('Failed to delete template', 'error');
          }
        } catch (err) {
          console.error('Delete error', err);
          showToast('Network error', 'error');
        }
      },
    });
  };

  const yearOptions = getSupportedTaxYears();

  const filteredUsers = users
    .filter((u) => {
      if (userFilter === 'admin' && u.role !== 'admin' && u.role !== 'super_admin') return false;
      if (userFilter === 'pending_personal' && !(u.pending_personal > 0)) return false;
      if (userFilter === 'pending_business' && !(u.pending_business > 0)) return false;

      if (!search) return true;
      const q = search.toLowerCase();
      return u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (userSort === 'asc') return (a.name || '').localeCompare(b.name || '');
      if (userSort === 'desc') return (b.name || '').localeCompare(a.name || '');
      if (userSort === 'highest_pending') {
        const aPending = (a.pending_personal || 0) + (a.pending_business || 0);
        const bPending = (b.pending_personal || 0) + (b.pending_business || 0);
        return bPending - aPending;
      }
      if (userSort === 'newest') return (b.id || 0) - (a.id || 0);
      if (userSort === 'oldest') return (a.id || 0) - (b.id || 0);
      return 0;
    });

  return (
    <div className="space-y-5">
      <ConfirmModal {...modalProps} />

      {/* Executive Page Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0D7A63]">
            {isSuperAdmin ? 'Partner & Practice Console' : 'Staff CPA Review Desk'}
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0B1320] leading-tight">
            Client Management &amp; Tax Review
          </h1>
          <p className="mt-1 text-xs sm:text-[13px] text-slate-500">
            CPA Workflow &amp; Review Desk &middot; Tax Year {filterYear} &middot; Click any client dossier to inspect filings and assign staff.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            aria-label="Filter Tax Year"
            className="h-9 px-3 rounded-md border border-slate-200 bg-white font-mono text-xs font-semibold text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] cursor-pointer"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                TY {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchDigest}
            disabled={digestLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#112238] hover:bg-[#1B3352] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C59B4E]" />
            <span>{digestLoading ? 'Analyzing...' : 'AI Daily Briefing'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible AI Daily Briefing Drawer */}
      {digestHtml && (
        <section className="rounded-xl bg-white border border-slate-200/90 border-l-4 border-l-[#0D7A63] overflow-hidden animate-panel-enter">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#112238] text-[#C59B4E] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif text-sm font-semibold text-[#0B1320]">
                  AI Executive Daily Briefing
                </h2>
                <p className="text-[11px] font-mono text-[#0D7A63]">TY {filterYear} Digest</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDigestHtml(null)}
              className="p-1.5 rounded-md text-slate-400 hover:text-[#0B1320] hover:bg-slate-100 cursor-pointer"
              title="Dismiss Briefing"
              aria-label="Dismiss Briefing"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div
            className="p-5 text-xs sm:text-sm text-[#0B1320] leading-relaxed"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(digestHtml) }}
          />
        </section>
      )}

      {/* Unified Single-Elevation 4-Column Practice KPI Ledger Strip */}
      <section
        aria-label="Practice KPIs"
        className="rounded-xl bg-slate-200/80 border border-slate-200/90 grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setUserFilter('all')}
          className={`relative text-left px-5 py-4 transition-colors cursor-pointer ${
            userFilter === 'all' ? 'bg-[#F8FCFB]' : 'bg-white hover:bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Clients</span>
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <p className="mt-1.5 font-mono tabular-nums text-2xl sm:text-[28px] font-semibold text-[#0B1320] leading-none">
            <CountUp value={stats.total_users} />
          </p>
          <p className="mt-2 text-xs text-slate-500 truncate">
            {userFilter === 'all' ? 'Active Filter: All' : 'Click to view all clients'}
          </p>
          {userFilter === 'all' && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0D7A63]" />}
        </button>

        <button
          type="button"
          onClick={() => setUserFilter('pending_personal')}
          className={`relative text-left px-5 py-4 transition-colors cursor-pointer ${
            userFilter === 'pending_personal' ? 'bg-amber-50/50' : 'bg-white hover:bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Pending Personal</span>
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold text-amber-700 leading-none">
              <CountUp value={stats.pending_personal} />
            </p>
            {stats.pending_personal > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 truncate">Awaiting CPA form review</p>
          {userFilter === 'pending_personal' && (
            <span className="absolute bottom-0 inset-x-0 h-[2px] bg-amber-600" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setUserFilter('pending_business')}
          className={`relative text-left px-5 py-4 transition-colors cursor-pointer ${
            userFilter === 'pending_business' ? 'bg-[#F8FCFB]' : 'bg-white hover:bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Pending Business</span>
            <Briefcase className="w-4 h-4 text-[#0D7A63] shrink-0" />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold text-[#0D7A63] leading-none">
              <CountUp value={stats.pending_business} />
            </p>
            {stats.pending_business > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#0D7A63] animate-pulse" />
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500 truncate">Bank statements &amp; ledgers</p>
          {userFilter === 'pending_business' && (
            <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0D7A63]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setUserFilter('admin')}
          className={`relative text-left px-5 py-4 transition-colors cursor-pointer ${
            userFilter === 'admin' ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Staff Admins</span>
            <ShieldCheck className="w-4 h-4 text-[#112238] shrink-0" />
          </div>
          <p className="mt-1.5 font-mono tabular-nums text-2xl sm:text-[28px] font-semibold text-[#0B1320] leading-none">
            <CountUp value={stats.admins} />
          </p>
          <p className="mt-2 text-xs text-slate-500 truncate">Active CPAs &middot; Advisory Desk</p>
          {userFilter === 'admin' && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#112238]" />}
        </button>
      </section>

      {/* Segmented Section Tabs */}
      <div
        role="tablist"
        aria-label="Admin Console Sections"
        className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1 border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'users'}
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'users'
              ? 'bg-white text-[#0B1320] shadow-xs'
              : 'text-slate-600 hover:text-[#0B1320]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Client Dossiers ({filteredUsers.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bookmarks'}
          onClick={() => setTab('bookmarks')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'bookmarks'
              ? 'bg-white text-[#0B1320] shadow-xs'
              : 'text-slate-600 hover:text-[#0B1320]'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${tab === 'bookmarks' ? 'text-[#C59B4E]' : ''}`} />
          Bookmarked Vault Documents ({bookmarks.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'templates'}
          onClick={() => setTab('templates')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            tab === 'templates'
              ? 'bg-white text-[#0B1320] shadow-xs'
              : 'text-slate-600 hover:text-[#0B1320]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Statutory Templates &amp; Organizers
        </button>
      </div>

      {/* TAB 1: CLIENT DOSSIERS */}
      {tab === 'users' && (
        <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden animate-panel-enter">
          {/* Toolbar */}
          <div className="px-4 sm:px-5 py-3 bg-[#F8FAFC] border-b border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                placeholder="Search clients by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-[13px] text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isSuperAdmin ? (
                <select
                  value={adminAssignmentFilter}
                  onChange={(e) => setAdminAssignmentFilter(e.target.value)}
                  aria-label="Filter by assigned staff administrator"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] cursor-pointer"
                >
                  <option value="all">All Staff Administrators</option>
                  <option value="unassigned">Unassigned Clients</option>
                  <optgroup label="Staff CPAs">
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name || s.email} ({s.assigned_clients_count || 0} clients)
                      </option>
                    ))}
                  </optgroup>
                </select>
              ) : (
                <select
                  value={adminAssignmentFilter}
                  onChange={(e) => setAdminAssignmentFilter(e.target.value)}
                  aria-label="Filter by assigned administrator"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] cursor-pointer"
                >
                  <option value="all">My Assigned Clients</option>
                  <option value="unassigned">Unassigned Clients</option>
                </select>
              )}

              <select
                value={userSort}
                onChange={(e) => setUserSort(e.target.value)}
                aria-label="Sort clients"
                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="highest_pending">Highest Pending Filings</option>
                <option value="asc">Name (A → Z)</option>
                <option value="desc">Name (Z → A)</option>
              </select>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[#112238] text-white'
                      : 'text-slate-500 hover:text-[#0B1320]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#112238] text-white'
                      : 'text-slate-500 hover:text-[#0B1320]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Cards</span>
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-36 rounded-xl border border-slate-200 bg-slate-50 animate-pulse"
                />
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                <FolderOpen className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-lg font-semibold text-[#0B1320]">
                No matching client dossiers
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Try adjusting your search criteria, tax year, or staff filter.
              </p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="p-5 bg-[#F8FAFC]/60 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredUsers.map((u) => {
                const avatarClass = AVATAR_TONES[(u.id || 0) % AVATAR_TONES.length];
                return (
                  <article
                    key={u.id}
                    className="rounded-xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between gap-3.5 hover:border-[#0D7A63]/60 hover:bg-[#FCFDFD] transition-all group saas-card-hover"
                  >
                    <div>
                      <Link
                        to={`/admin-user-detail?user_id=${u.id}`}
                        className="flex items-start justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] rounded-md"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full font-semibold text-xs flex items-center justify-center shrink-0 ${avatarClass}`}
                          >
                            {getInitials(u.name || u.email)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#0B1320] group-hover:text-[#0D7A63] transition-colors truncate">
                              {u.name || 'Unnamed Client'}
                            </h3>
                            <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D7A63] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                      </Link>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center flex-wrap gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            u.role === 'super_admin'
                              ? 'text-[#112238]'
                              : u.role === 'admin'
                                ? 'text-amber-800'
                                : 'text-[#0D7A63]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.role === 'super_admin'
                                ? 'bg-[#C59B4E]'
                                : u.role === 'admin'
                                  ? 'bg-amber-600'
                                  : 'bg-[#0D7A63]'
                            }`}
                          />
                          {u.role === 'super_admin'
                            ? 'Super Admin'
                            : u.role === 'admin'
                              ? 'Staff CPA'
                              : 'Client'}
                        </span>

                        {u.pending_personal > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 font-mono text-[11px] font-semibold text-amber-800">
                            {u.pending_personal} Personal
                          </span>
                        )}
                        {u.pending_business > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 font-mono text-[11px] font-semibold text-[#0D7A63]">
                            {u.pending_business} Business
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] text-slate-400 shrink-0">CPA</span>
                      {isSuperAdmin ? (
                        <select
                          value={u.assigned_admin_id || ''}
                          onChange={(e) => handleAssignAdmin(u.id, e.target.value)}
                          aria-label={`Assign CPA for ${u.name || u.email}`}
                          className="flex-1 min-w-0 h-8 px-2 rounded-md border border-slate-200/80 bg-[#F8FAFC] hover:bg-white text-xs font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A63] cursor-pointer"
                        >
                          <option value="">Unassigned</option>
                          {staffList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name || s.email}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1320] truncate">
                          <UserCheck className="w-3.5 h-3.5 text-[#0D7A63] shrink-0" />
                          {u.assigned_admin_name || 'Unassigned'}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-white text-xs font-medium text-slate-500">
                    <th className="py-2.5 pl-5 pr-4">Client</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">TY {filterYear} Pending</th>
                    <th className="py-2.5 px-4">Assigned CPA</th>
                    <th className="py-2.5 pl-2 pr-5 w-10">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {filteredUsers.map((u) => {
                    const avatarClass = AVATAR_TONES[(u.id || 0) % AVATAR_TONES.length];
                    const hasPending = (u.pending_personal || 0) + (u.pending_business || 0) > 0;
                    return (
                      <tr
                        key={u.id}
                        className={`hover:bg-[#F4F8F7] transition-colors group ${
                          hasPending ? 'bg-amber-50/20' : ''
                        }`}
                      >
                        <td className="py-3 pl-5 pr-4">
                          <Link
                            to={`/admin-user-detail?user_id=${u.id}`}
                            className="flex items-center gap-3 focus:outline-none"
                          >
                            <div
                              className={`w-8 h-8 rounded-full font-semibold text-xs flex items-center justify-center shrink-0 ${avatarClass}`}
                            >
                              {getInitials(u.name || u.email)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0B1320] group-hover:text-[#0D7A63] transition-colors truncate">
                                {u.name || 'Unnamed Client'}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{u.email}</p>
                            </div>
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-600">
                          {u.role === 'super_admin'
                            ? 'Partner · Super Admin'
                            : u.role === 'admin'
                              ? 'Staff CPA'
                              : 'Client'}
                        </td>
                        <td className="py-3 px-4">
                          {hasPending ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {u.pending_personal > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 font-mono text-[11px] font-semibold text-amber-800">
                                  {u.pending_personal} Personal
                                </span>
                              )}
                              {u.pending_business > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 font-mono text-[11px] font-semibold text-[#0D7A63]">
                                  {u.pending_business} Business
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7A63]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0D7A63]" />
                              Up to date
                            </span>
                          )}
                        </td>
                        <td
                          className="py-3 px-4"
                          onClick={(e) => {
                            if (isSuperAdmin) e.stopPropagation();
                          }}
                        >
                          {isSuperAdmin ? (
                            <select
                              value={u.assigned_admin_id || ''}
                              onChange={(e) => handleAssignAdmin(u.id, e.target.value)}
                              className="h-8 px-2 -ml-2 rounded-md border border-transparent hover:border-slate-200 hover:bg-white text-xs font-medium text-[#0B1320] cursor-pointer bg-transparent"
                            >
                              <option value="">Unassigned</option>
                              {staffList.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name || s.email}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1320]">
                              <UserCheck className="w-3.5 h-3.5 text-[#0D7A63]" />
                              {u.assigned_admin_name || 'Unassigned'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right">
                          <Link
                            to={`/admin-user-detail?user_id=${u.id}`}
                            aria-label={`Open dossier for ${u.name || u.email}`}
                            className="inline-flex items-center justify-end text-slate-300 group-hover:text-[#0D7A63]"
                          >
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-all" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: BOOKMARKS */}
      {tab === 'bookmarks' && (
        <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden animate-panel-enter">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-base font-semibold text-[#0B1320] flex items-center gap-2">
                <Star className="w-4 h-4 text-[#C59B4E]" />
                Bookmarked Vault Documents
              </h2>
              <p className="text-xs text-slate-500">
                Starred items across active client returns &middot; Click any card to open the client dossier.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              {bookmarks.length} starred
            </span>
          </div>

          {bookmarks.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
                <Bookmark className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-[#0B1320]">
                No starred documents yet
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Click the star icon on any document inside a client dossier to pin it here for rapid follow-up.
              </p>
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-[#F8FAFC]/60">
              {bookmarks.map((b) => (
                <Link
                  key={`${b.type}-${b.id}`}
                  to={`/admin-user-detail?user_id=${b.user_id}`}
                  className="rounded-xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between gap-3 hover:border-[#0D7A63]/60 transition-all group saas-card-hover"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#112238] text-[#C59B4E] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B1320] truncate">
                        {b.filename || b.doc_name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Client: <strong className="text-[#0B1320]">{b.user_name}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 font-mono text-[11px] font-semibold uppercase text-slate-700">
                      {b.type}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0D7A63]">
                      Open
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: STATUTORY TEMPLATES */}
      {tab === 'templates' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-panel-enter">
          <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200/90 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#0B1320]">
                  Official Statutory Templates &amp; Worksheets
                </h2>
                <p className="text-xs text-slate-500">
                  Manage blank organizers and deduction checklists available to active clients.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B1320] cursor-pointer"
                >
                  <option value="personal">Personal Documents</option>
                  <option value="business">Business Documents</option>
                </select>
                <select
                  value={tplYear}
                  onChange={(e) => setTplYear(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white font-mono text-xs font-semibold text-[#0B1320] cursor-pointer"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      TY {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {tplLoading ? (
              <div className="p-5 space-y-3">
                <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
              </div>
            ) : templates.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                No templates configured for {tplCategory} TY {tplYear}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#112238]/5 text-[#112238] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0B1320] truncate">{t.name}</p>
                        {t.download ? (
                          <a
                            href={t.download}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A63] hover:text-[#09614E]"
                          >
                            View Current PDF
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">No file attached</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteTemplate(t.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Delete Template"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right 4 cols: Upload New Template */}
          <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/90 p-5 space-y-4">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#0B1320]">
                Upload New Template Worksheet
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Publish a new checklist item for {tplCategory} TY {tplYear}.
              </p>
            </div>
            <form onSubmit={handleTplUpload} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Template Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Schedule C Expense Organizer"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm text-[#0B1320] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PDF / DOCX Worksheet
                </label>
                <input
                  type="file"
                  id="tplFile"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setTplFile(e.target.files[0])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs text-slate-700"
                />
              </div>
              <button
                type="submit"
                disabled={tplUploading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {tplUploading ? 'Uploading Template...' : 'Upload & Publish Template'}
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
