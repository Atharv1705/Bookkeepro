import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Profile() {
  const { user, authFetch } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [formData, setFormData] = useState({ name: '', phone: '' });
  const [pwData, setPwData] = useState({ currentPw: '', newPw: '', confirmPw: '' });
  const [showPwSection, setShowPwSection] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({ name: user.name || '', phone: user.phone || '' });
    }
  }, [user]);

  const handleSave = async () => {
    setLoading(true);
    try {
      const payload = { ...formData };
      if (showPwSection && pwData.newPw) {
        if (pwData.newPw !== pwData.confirmPw) {
          showToast('New passwords do not match', 'error');
          setLoading(false);
          return;
        }
        payload.current_password = pwData.currentPw;
        payload.new_password = pwData.newPw;
      }

      const res = await authFetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        let errorMsg = 'Failed to update profile';
        if (data.detail) {
          if (typeof data.detail === 'string') {
            errorMsg = data.detail;
          } else if (Array.isArray(data.detail)) {
            errorMsg = data.detail.map((err) => err.msg).join(', ');
          } else {
            errorMsg = JSON.stringify(data.detail);
          }
        }
        throw new Error(errorMsg);
      }

      showToast(
        'Profile updated successfully. Please log in again if you changed your password.',
        'success',
      );
      if (payload.new_password) {
        window.location.href = '/login';
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const displayName = user?.name || 'Account Profile';
  const initials = (user?.name || user?.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <button
          type="button"
          onClick={() => navigate(isAdmin ? '/admin-dashboard' : '/dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1320] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to {isAdmin ? 'Admin Console' : 'Client Overview'}
        </button>
      </div>

      {/* Account Identity Card */}
      <section className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#112238] text-[#C59B4E] font-mono text-base font-bold flex items-center justify-center shrink-0">
            {initials || 'AB'}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Account Settings
            </p>
            <h1 className="mt-0.5 font-serif text-xl sm:text-2xl font-semibold text-[#0B1320] truncate">
              {displayName}
            </h1>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold self-start sm:self-center shrink-0 ${
            isAdmin ? 'text-[#112238]' : 'text-[#0D7A63]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${isAdmin ? 'bg-[#C59B4E]' : 'bg-[#0D7A63]'}`}
          />
          {user?.role === 'super_admin'
            ? 'Partner · Super Admin'
            : user?.role === 'admin'
              ? 'Staff CPA'
              : 'Verified Client'}
        </span>
      </section>

      {/* Contact & Identity Card */}
      <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#112238]" />
          <h2 className="font-serif text-base font-semibold text-[#0B1320]">
            Contact &amp; Identity Information
          </h2>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Email Address <span className="font-normal text-slate-400">(Permanent identifier)</span>
            </label>
            <input
              id="profile-email"
              type="email"
              readOnly
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-100/80 text-sm text-slate-500 cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Full Legal Name
              </label>
              <input
                id="profile-name"
                type="text"
                placeholder="First and Last Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Primary Phone Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                placeholder="Phone Number"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Security & Password Panel */}
      <section className="rounded-xl bg-white border border-slate-200/90 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPwSection(!showPwSection)}
          aria-expanded={showPwSection}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 text-[#112238] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-serif text-base font-semibold text-[#0B1320]">
                Security &amp; Password
              </h2>
              <p className="text-xs text-slate-500">
                Update your account password or review login credentials.
              </p>
            </div>
          </div>
          {showPwSection ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {showPwSection && (
          <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-slate-100 space-y-4 animate-panel-enter">
            <div>
              <label
                htmlFor="current-pw"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Current Password
              </label>
              <input
                id="current-pw"
                type="password"
                placeholder="Enter current password"
                value={pwData.currentPw}
                onChange={(e) => setPwData({ ...pwData, currentPw: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="new-pw"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  New Password (min 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    placeholder="New secure password"
                    value={pwData.newPw}
                    onChange={(e) => setPwData({ ...pwData, newPw: e.target.value })}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showNewPw ? 'Hide password' : 'Show password'}
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-pw"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-pw"
                  type="password"
                  placeholder="Repeat new password"
                  value={pwData.confirmPw}
                  onChange={(e) => setPwData({ ...pwData, confirmPw: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0B1320] focus:outline-none focus:ring-2 focus:ring-[#0D7A63] focus:bg-white"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-[#0D7A63]" />
          Role-scoped session authentication
        </span>

        <button
          type="button"
          onClick={handleSave}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {loading ? 'Saving Profile...' : 'Save Profile Changes'}
        </button>
      </div>
    </div>
  );
}
