import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SquaredButton } from '../components/landing/SquaredButton';
import { resetPasswordWithToken } from '../lib/neonAuth';
import { isNeonAuthEnabled } from '../lib/neonConfig';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8 || password !== confirm) {
      setError('Passwords must match and be at least 8 characters long.');
      return;
    }
    if (!isNeonAuthEnabled) {
      setError('');
      setDone(true);
      return;
    }
    if (!token) {
      setError('Missing reset token in URL. Open the password reset link from your email.');
      return;
    }
    setError('');
    setSubmitting(true);
    void resetPasswordWithToken(password, token).then((res) => {
      setSubmitting(false);
      if (res?.error) {
        setError(res.error.message || 'Failed to update password.');
      } else {
        setDone(true);
      }
    });
  };

  return (
    <section className="sq-hero-bg min-h-[calc(100svh-80px)] px-4 pb-16 pt-32 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-6">
          <span className="lab-mono text-[var(--color-fg-dim)]">SET NEW PASSWORD</span>
          <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,84px)] text-[var(--color-fg)]">
            <HeroInteractiveText immediate lines={[{ text: 'Choose a new' }, { text: 'password.', indent: true }]} />
          </h1>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <div className="border border-[var(--line-strong)] bg-[var(--color-surface)] p-7 text-[var(--color-fg)] sm:p-9">
            {done ? (
              <div className="space-y-5">
                <p className="lab-mono text-[#15803d]">PASSWORD UPDATED</p>
                <p className="text-sm text-[var(--color-fg-dim)]">
                  Your password has been updated. Sign in with your new credentials.
                </p>
                <SquaredButton href="/login" variant="ink" className="w-full">
                  <span>Continue to Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <h2 className="m-0 font-display text-2xl font-semibold">Set New Password</h2>
                {error && (
                  <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-sm">
                    {error}
                  </div>
                )}
                <div>
                  <label htmlFor="reset-pass" className="lab-mono block text-[var(--color-fg-dim)]">
                    NEW PASSWORD
                  </label>
                  <input
                    id="reset-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reset-confirm" className="lab-mono block text-[var(--color-fg-dim)]">
                    CONFIRM PASSWORD
                  </label>
                  <input
                    id="reset-confirm"
                    type="password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
                  />
                </div>
                <SquaredButton type="submit" variant="flame" className="w-full" disabled={submitting}>
                  <span>{submitting ? 'Updating...' : 'Update Password'}</span>
                  <ArrowRight className="h-4 w-4" />
                </SquaredButton>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
