import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SquaredButton } from '../components/landing/SquaredButton';
import { requestPasswordResetEmail } from '../lib/neonAuth';
import { isNeonAuthEnabled } from '../lib/neonConfig';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (!isNeonAuthEnabled) {
      setSent(true);
      return;
    }
    setError('');
    setSubmitting(true);
    void requestPasswordResetEmail(email.trim(), `${window.location.origin}/reset-password`).then(
      (res) => {
        setSubmitting(false);
        if (res?.error) {
          setError(res.error.message || 'Unable to send recovery email.');
        } else {
          setSent(true);
        }
      }
    );
  };

  return (
    <section className="sq-hero-bg min-h-[calc(100svh-80px)] px-4 pb-16 pt-32 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-6">
          <span className="lab-mono text-[var(--color-fg-dim)]">ACCOUNT RECOVERY</span>
          <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,84px)] text-[var(--color-fg)]">
            <HeroInteractiveText immediate lines={[{ text: 'Reset your' }, { text: 'password.', indent: true }]} />
          </h1>
          <p className="max-w-md text-base leading-relaxed text-[var(--color-fg)]/80">
            Enter your account email address. If an account exists, recovery instructions are
            prepared without disclosing account presence.
          </p>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <div className="border border-[var(--line-strong)] bg-[var(--color-surface)] p-7 text-[var(--color-fg)] sm:p-9">
            {sent ? (
              <div className="space-y-5">
                <p className="lab-mono text-[#ff4500]">RECOVERY LINK PREPARED</p>
                <p className="text-sm leading-relaxed text-[var(--color-fg-dim)]">
                  If an account is registered for <strong>{email}</strong>, a reset token would be
                  sent via email. You can test the reset screen directly below.
                </p>
                <SquaredButton href="/reset-password" variant="ink" className="w-full">
                  <span>Open Reset Password Form</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <h2 className="m-0 font-display text-2xl font-semibold">Request Reset Link</h2>
                {error && (
                  <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-sm">
                    {error}
                  </div>
                )}
                <div>
                  <label htmlFor="forgot-email" className="lab-mono block text-[var(--color-fg-dim)]">
                    EMAIL ADDRESS
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
                  />
                </div>
                <SquaredButton type="submit" variant="flame" className="w-full" disabled={submitting}>
                  <span>{submitting ? 'Sending...' : 'Send Reset Link'}</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
                <p className="m-0 text-center text-sm text-[var(--color-fg-dim)]">
                  <Link to="/login" className="underline hover:text-[#ff4500]">
                    Return to Sign In
                  </Link>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
