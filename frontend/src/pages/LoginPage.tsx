import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';
import { isNeonAuthEnabled } from '../lib/neonConfig';

export function LoginPage() {
  const { login } = useWorkspace();
  const navigate = useNavigate();
  const [email, setEmail] = useState(isNeonAuthEnabled ? '' : 'rahim.dhaka@example.com');
  const [password, setPassword] = useState(isNeonAuthEnabled ? '' : '••••••••••••');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Invalid email or password.');
      return;
    }

    if (!isNeonAuthEnabled) {
      login(email.trim());
      navigate('/dashboard');
      return;
    }

    setError('');
    setSubmitting(true);
    void Promise.resolve(login(email.trim(), password)).then((res) => {
      setSubmitting(false);
      if (res.ok) {
        navigate('/dashboard');
      } else {
        setError(res.error || 'Invalid email or password.');
      }
    });
  };

  return (
    <section className="sq-hero-bg min-h-[calc(100svh-80px)] px-4 pb-16 pt-32 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-6 lg:col-span-6">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
            <span className="lab-mono text-[var(--color-fg-dim)]">CONSUMER WORKSPACE SIGN-IN</span>
          </div>

          <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,84px)] text-[var(--color-fg)]">
            <HeroInteractiveText
              immediate
              lines={[
                { text: 'Access your' },
                { text: 'consumption', indent: true },
                { text: 'reports.' },
              ]}
            />
          </h1>

          <p className="max-w-md text-base leading-relaxed text-[var(--color-fg)]/80">
            Sign in to view saved CSV analyses, manage household vacation/outage calendars, and
            compare monthly meter logs.
          </p>

          <div className="flex items-start gap-3 border-l-2 border-[#ff4500] bg-[var(--color-surface)]/80 p-4 text-sm text-[var(--color-fg)]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#ff4500]" />
            <span>
              <strong>Security rule:</strong> Never enter your DESCO, DPDC, NESCO, or BPDB utility
              portal password here. Damini uses an independent consumer account.
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <form
            onSubmit={handleSubmit}
            className="space-y-5 border border-[var(--line-strong)] bg-[var(--color-surface)] p-7 text-[var(--color-fg)] sm:p-9"
          >
            <div className="border-b border-[var(--line)] pb-4">
              <p className="lab-mono text-[#ff4500]">
                {isNeonAuthEnabled ? 'NEON AUTH WORKSPACE ACCESS' : 'DEMO WORKSPACE ACCESS'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Sign In</h2>
            </div>

            {error && (
              <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="lab-mono block text-[var(--color-fg-dim)]">
                EMAIL ADDRESS
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="lab-mono block text-[var(--color-fg-dim)]">
                  PASSWORD
                </label>
                <Link
                  to="/forgot-password"
                  className="lab-mono text-[10px] text-[#ff4500] no-underline hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>

            <SquaredButton type="submit" variant="flame" className="w-full" disabled={submitting}>
              <span>{submitting ? 'Signing In...' : 'Sign In to Dashboard'}</span>
              <ArrowRight className="h-4 w-4" />
            </SquaredButton>

            <p className="m-0 pt-2 text-center text-sm text-[var(--color-fg-dim)]">
              New to Damini?{' '}
              <Link to="/register" className="font-semibold text-[var(--color-fg)] underline hover:text-[#ff4500]">
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
