import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const noticeMessage = location.state?.message || null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 403 && errData.detail === 'EMAIL_NOT_VERIFIED') {
          setError('EMAIL_NOT_VERIFIED');
          return;
        }
        let errorMsg =
          res.status >= 500
            ? `Authentication service unavailable (HTTP ${res.status}). Please verify the backend API server is running.`
            : 'Invalid credentials';
        if (errData.detail) {
          if (typeof errData.detail === 'string') {
            errorMsg = errData.detail;
          } else if (Array.isArray(errData.detail)) {
            errorMsg = errData.detail.map((err) => err.msg).join(', ');
          } else {
            errorMsg = JSON.stringify(errData.detail);
          }
        }
        throw new Error(errorMsg);
      }

      const data = await res.json();
      login(data.access_token);

      if (data.role === 'admin' || data.role === 'super_admin') {
        navigate('/admin-dashboard');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      {noticeMessage && (
        <div className="mb-5 rounded-lg border border-[#0D7A63]/30 bg-[#EDF7F4] px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#112238]">
          <CheckCircle2 className="w-4 h-4 text-[#0D7A63] shrink-0" />
          <span>{noticeMessage}</span>
        </div>
      )}

      <h1 className="font-serif text-3xl font-semibold text-[#0B1320]">
        Sign in to ABC CPA Portal
      </h1>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        Enter your registered email and password to access your Partner, Staff CPA, or Client Management Portal workspace.
      </p>

      {error && (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error === 'EMAIL_NOT_VERIFIED' ? (
            <>
              Your email is not verified. Please check your inbox or{' '}
              <Link to="/resend-verification" className="font-semibold underline text-[#0D7A63]">
                resend the verification link
              </Link>
              .
            </>
          ) : (
            error
          )}
        </div>
      )}

      <form onSubmit={handleLogin} className="mt-7 space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
          >
            Business Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            required
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#0D7A63] hover:text-[#09614E]"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-200 text-sm bg-white text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? 'Signing in...' : 'Sign In to Workspace'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span>New advisory client?</span>
        <Link to="/signup" className="font-semibold text-[#0D7A63] hover:text-[#09614E]">
          Create workspace
        </Link>
      </div>
    </AuthShell>
  );
}
