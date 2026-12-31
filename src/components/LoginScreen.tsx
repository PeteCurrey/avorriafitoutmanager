import { useState } from 'react';
import { Lock } from 'lucide-react';
import { OWNER_EMAIL, supabase } from '../lib/supabase';

interface LoginScreenProps {
  unauthorizedMessage?: string | null;
  onAttempt: () => void;
}

export function LoginScreen({ unauthorizedMessage, onAttempt }: LoginScreenProps) {
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    onAttempt();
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

  const message = error ?? unauthorizedMessage;

  return (
    <div className="min-h-screen bg-[#E8E8E5] text-[#161819] flex flex-col justify-center items-center px-6">
      <div className="w-full max-w-sm av-card p-8">
        <div className="pb-6 mb-6 border-b border-[#161819]/[0.08]">
          <div className="text-base font-semibold tracking-[0.28em] text-[#161819] uppercase">
            AVORRIA
          </div>
          <div className="text-[10px] tracking-[0.18em] text-[#848682] uppercase mt-1">
            Performance
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-xl av-heading">Workshop Fitout</h1>
          <p className="text-xs text-[#5C5E5B] mt-1 leading-relaxed">
            Private internal workshop &amp; asset management. Authorised owner access only.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-[11px] uppercase tracking-wider text-[#5C5E5B] mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] av-input px-3.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-[11px] uppercase tracking-wider text-[#5C5E5B] mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] av-input px-3.5 text-sm"
              placeholder="••••••••••••"
            />
          </div>

          {message && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 av-btn-primary text-xs uppercase tracking-[0.14em] cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {submitting ? 'Authenticating…' : 'Sign In'}
          </button>
        </form>
      </div>

      <p className="mt-6 text-[11px] text-[#848682] tracking-wide">
        Avorria Workshop &middot; Internal Operations
      </p>
    </div>
  );
}
