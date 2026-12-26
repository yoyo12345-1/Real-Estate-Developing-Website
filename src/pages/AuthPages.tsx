import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { MEDIA } from '../lib/media.ts';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { navigate } = useRouter();
  const { signIn, appUser, settings } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (appUser) {
    return (
      <div className="max-w-lg mx-auto px-5 py-20 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#223437]">
          You are signed in
        </h1>
        <p className="text-sm text-[#526568]">
          Signed in as <strong className="text-[#223437]">{appUser.email}</strong> ({appUser.role}).
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/profile"
            className="px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
          >
            Open Dashboard
          </Link>
          {appUser.role === 'admin' && (
            <Link
              to="/admin"
              className="px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
            >
              Admin Dashboard
            </Link>
          )}
        </div>
      </div>
    );
  }

  const handleGoogleAuth = async () => {
    setBusy(true);
    setError('');
    try {
      const user = await signIn();
      if (user?.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/profile');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or could not be completed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#314E52]/15 rounded-sm overflow-hidden bg-[#E7E6E1]">
        <div className="lg:col-span-6 relative min-h-[260px] hidden lg:block">
          <SafeImage
            src={MEDIA.coastalVilla}
            alt="Sunlit modern limestone villa"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#223437]/85 via-[#223437]/25 to-transparent" />
          <div className="absolute bottom-8 inset-x-8 text-[#F5EEDC] space-y-2">
            <h2 className="font-display text-3xl font-semibold">
              {settings.company_name || 'Kestrel Estates'}
            </h2>
            <p className="text-sm text-[#F5EEDC]/82">
              Save shortlisted residences, manage property inquiries, and track viewing schedules.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#9B5715]">
              {mode === 'login' ? 'Member Access' : 'Create Account'}
            </p>
            <h1 className="font-display text-4xl font-semibold text-[#223437]">
              {mode === 'login' ? 'Sign in to your account' : 'Register an account'}
            </h1>
            <p className="text-sm text-[#526568] leading-relaxed">
              {mode === 'login'
                ? 'Continue securely with your Google account to access your saved properties, inquiries, or admin panel.'
                : 'New accounts are created instantly when you continue with Google. Your profile and saved properties sync to PostgreSQL.'}
            </p>
          </div>

          {error && (
            <div className="p-3.5 text-sm rounded-sm bg-[#F5EEDC] border border-[#7A2E2E]/40 text-[#7A2E2E]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleAuth}
            className="w-full h-12 px-5 inline-flex items-center justify-center gap-3 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#F2A154"
                d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.6z"
              />
              <path
                fill="#F5EEDC"
                d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.4-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.2H2.9v2.7C4.6 19.7 8 22 12 22z"
              />
              <path
                fill="#E7E6E1"
                d="M6.4 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.2.3-1.7V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.5-2.7z"
              />
              <path
                fill="#F2A154"
                d="M12 6.1c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17.1 3 14.8 2 12 2 8 2 4.6 4.3 2.9 7.6l3.5 2.7C7.2 7.9 9.4 6.1 12 6.1z"
              />
            </svg>
            {busy ? 'Signing in…' : 'Continue with Google'}
          </button>

          <div className="flex items-start gap-2.5 text-xs text-[#526568] pt-2 border-t border-[#314E52]/12">
            <ShieldCheck className="w-4 h-4 text-[#314E52] shrink-0 mt-0.5" />
            <span>
              Protected by verified Firebase ID tokens and server-side role authorization. Additional sign-in methods can be enabled in your Firebase Console.
            </span>
          </div>

          <p className="text-xs text-[#526568]">
            {mode === 'login' ? (
              <>
                New to {settings.company_name || 'Kestrel Estates'}?{' '}
                <Link to="/register" className="text-[#314E52] font-semibold hover:text-[#9B5715] transition-colors">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already registered?{' '}
                <Link to="/login" className="text-[#314E52] font-semibold hover:text-[#9B5715] transition-colors">
                  Sign in here
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
