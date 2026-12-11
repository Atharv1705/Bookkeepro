import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleReset = async (e) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setMessage('If that email exists in our records, a secure reset link has been dispatched.');
      setEmail('');
    } catch (err) {
      console.error(err);
      setMessage('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      backTo="/login"
      backLabel="Back to Sign In"
      sideDescription="Need portal access? We will send an encrypted reset link directly to your verified business email address."
    >
      <h1 className="font-serif text-3xl font-semibold text-[#0B1320]">
        Reset your portal password
      </h1>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        Enter your registered business email to receive a secure password reset link.
      </p>

      {message ? (
        <div className="mt-6 rounded-xl bg-white border border-slate-200 p-6">
          <div className="w-10 h-10 rounded-lg bg-[#0D7A63]/10 text-[#0D7A63] flex items-center justify-center mb-4">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#0B1320]">Reset request received</h2>
          <p className="mt-2 text-sm text-slate-600">{message}</p>
          <Link
            to="/login"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7A63] hover:text-[#09614E]"
          >
            Return to sign in
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleReset} className="mt-7 space-y-4">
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
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A63]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? 'Sending...' : 'Send Reset Instructions'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      <div className="mt-6 pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span>Remembered your credentials?</span>
        <Link to="/login" className="font-semibold text-[#0D7A63] hover:text-[#09614E]">
          Sign in
        </Link>
      </div>
    </AuthShell>
  );
}
