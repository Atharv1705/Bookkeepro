import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
        const data = await res.json();

        if (res.ok && (data.message === 'verified' || data.message === 'already_verified')) {
          setStatus('success');
          setMessage(data.message === 'already_verified' ? 'Already Verified' : 'Email Verified!');
        } else {
          setStatus('failed');
          setMessage(data.detail || 'This link is invalid or has expired.');
        }
      } catch (err) {
        console.error(err);
        setStatus('failed');
        setMessage('Could not connect to the server. Please try again later.');
      }
    };

    verify();
  }, [token]);

  return (
    <AuthShell
      backTo="/login"
      backLabel="Back to Sign In"
      sideDescription="Verifying your secure portal identity to protect client confidentiality and tax documents."
    >
      <div className="rounded-2xl bg-white border border-slate-200 p-7 text-center">
        {status === 'verifying' && (
          <>
            <div className="w-12 h-12 rounded-xl bg-[#0D7A63]/10 text-[#0D7A63] flex items-center justify-center mx-auto mb-4">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-[#0B1320]">
              Verifying your email...
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Please wait a moment while we authorize your credentials.
            </p>
          </>
        )}

        {status === 'invalid' && (
          <>
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-[#0B1320]">Invalid Link</h1>
            <p className="mt-2 text-sm text-slate-600">
              This verification link is missing a token. Please use the link from your registration email.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors"
            >
              Go to Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-12 h-12 rounded-xl bg-[#0D7A63]/10 text-[#0D7A63] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-[#0B1320]">{message}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {message === 'Already Verified'
                ? 'Your email is already verified. You can sign in below.'
                : 'Your email has been verified. You can now access your login portal.'}
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors"
            >
              Sign In to Portal
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-semibold text-[#0B1320]">
              Verification Failed
            </h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link
              to="/resend-verification"
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A63] hover:bg-[#09614E] text-white text-sm font-semibold transition-colors"
            >
              Request New Link
              <ArrowRight className="w-4 h-4" />
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
}
