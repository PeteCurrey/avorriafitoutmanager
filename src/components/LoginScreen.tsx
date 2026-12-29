import { useState } from 'react';
import { Lock } from 'lucide-react';
import { OWNER_EMAIL, supabase } from '../lib/supabase';

interface LoginScreenProps {
  unauthorizedMessage?: string | null;
}

export function LoginScreen({ unauthorizedMessage }: LoginScreenProps) {
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(unauthorizedMessage ?? null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (authError) {
        setError(authError.message);
      }
    } catch {
      setError('Unable to sign in. Check your network connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#161819] text-[#F4F4F0] flex flex-col justify-center items-center px-6">
      <div className="w-full max-w-sm border border-[#292C2D] bg-[#202324] p-8">
        <div className="flex items-center gap-3.5 pb-6 mb-6 border-b border-[#292C2D]">
          <img src="/avorria-mark.svg" alt="Avorria" className="w-9 h-9 rounded-sm" />
          <div>
            <div className="text-sm font-semibold tracking-[0.22em] text-[#F4F4F0] uppercase">
              AVORRIA
            </div>
            <div className="text-[10px] tracking-[0.18em] text-[#89917A] uppercase mt-0.5">
              PERFORMANCE ENGINEERING
            </div>
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-base font-medium text-[#F4F4F0] tracking-tight">
            Workshop Fitout Manager
          </h1>
          <p className="text-xs text-[#F4F4F0]/55 mt-1 leading-relaxed">
            Private internal engineering &amp; procurement system. Authorised owner access only.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/65 mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0] focus:outline-none focus:border-[#89917A]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-[11px] uppercase tracking-wider text-[#F4F4F0]/65 mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#161819] border border-[#292C2D] px-3 py-2 text-sm text-[#F4F4F0] focus:outline-none focus:border-[#89917A]"
              placeholder="••••••••••••"
            />
          </div>

          {error && (
            <div className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-[#89917A] hover:bg-[#97a087] disabled:opacity-50 text-[#161819] font-medium text-xs uppercase tracking-[0.14em] py-2.5 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {submitting ? 'Authenticating…' : 'Sign In'}
          </button>
        </form>
      </div>

      <p className="mt-6 text-[11px] text-[#F4F4F0]/35 tracking-wide">
        Sprinter L3H2 Mobile Workshop &middot; Internal System
      </p>
    </div>
  );
}
