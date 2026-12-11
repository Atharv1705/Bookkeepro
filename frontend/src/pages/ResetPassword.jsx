import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid or expired reset token. Please request a new link.');
    }
  }, [token]);

  const handleReset = async (e) => {
    e.preventDefault();
    if (!password || !token) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: password }),
      });
      const data = await res.json();

      if (!res.ok) {
        let errorMsg = 'Password reset failed';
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

      setMessage('Password successfully updated! Redirecting to sign in...');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      backTo="/login"
      backLabel="Back to Sign In"
      sideDescription="Choose a robust password to ensure the continued security of your financial and tax documents."
    >
      <h1 className="font-serif text-3xl font-semibold text-[#0B1320]">Create New Password</h1>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        Enter your new portal password below.
      </p>

      {error && (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-5 rounded-lg border border-[#0D7A63]/30 bg-[#EDF7F4] px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#0D7A63]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <form onSubmit={handleReset} className="mt-7 space-y-4">
        <div>
          <label
            htmlFor="password"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
          >
            New Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
          disabled={loading || !token}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading ? 'Resetting...' : 'Save New Password'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span>Return to login?</span>
        <Link to="/login" className="font-semibold text-[#0D7A63] hover:text-[#09614E]">
          Sign in
        </Link>
      </div>
    </AuthShell>
  );
}
