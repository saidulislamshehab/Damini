import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SquaredButton } from '../components/landing/SquaredButton';
import { useWorkspace } from '../context/workspaceStore';
import { isNeonAuthEnabled } from '../lib/neonConfig';

export function RegisterPage() {
  const { register } = useWorkspace();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [utility, setUtility] = useState('DESCO');
  const [meterNumber, setMeterNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const profile = {
      name: name.trim() || 'Household Consumer',
      email: email.trim(),
      city,
      utility,
      meterNumber: meterNumber.trim() || 'MTR-DHK-4092',
    };

    if (!isNeonAuthEnabled) {
      register(profile);
      navigate('/dashboard');
      return;
    }

    setError('');
    setSubmitting(true);
    void Promise.resolve(register(profile, password)).then((res) => {
      setSubmitting(false);
      if (res.ok) {
        navigate('/dashboard');
      } else {
        setError(res.error || 'Could not create account.');
      }
    });
  };

  return (
    <section className="sq-hero-bg min-h-[calc(100svh-80px)] px-4 pb-16 pt-32 sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-6 lg:col-span-6">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
            <span className="lab-mono text-[var(--color-fg-dim)]">CREATE CONSUMER ACCOUNT</span>
          </div>

          <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,84px)] text-[var(--color-fg)]">
            <HeroInteractiveText
              immediate
              lines={[
                { text: 'Save and track' },
                { text: 'household', indent: true },
                { text: 'analyses.' },
              ]}
            />
          </h1>

          <p className="max-w-md text-base leading-relaxed text-[var(--color-fg)]/80">
            Create an optional account to keep past XAI reports, vacation calendars, and meter
            appliance notes organized across months. You can also analyze CSVs as a guest anytime.
          </p>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border border-[var(--line-strong)] bg-[var(--color-surface)] p-7 text-[var(--color-fg)] sm:p-9"
          >
            <div className="border-b border-[var(--line)] pb-4">
              <p className="lab-mono text-[#ff4500]">CONSUMER REGISTRATION</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Create Account</h2>
            </div>

            {error && (
              <div role="alert" className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="reg-name" className="lab-mono block text-[var(--color-fg-dim)]">
                FULL NAME
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Nusrat Jahan"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="lab-mono block text-[var(--color-fg-dim)]">
                EMAIL ADDRESS
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-city" className="lab-mono block text-[var(--color-fg-dim)]">
                  CITY / DISTRICT
                </label>
                <input
                  id="reg-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-utility" className="lab-mono block text-[var(--color-fg-dim)]">
                  UTILITY CONTEXT
                </label>
                <select
                  id="reg-utility"
                  value={utility}
                  onChange={(e) => setUtility(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
                >
                  <option value="DESCO">DESCO</option>
                  <option value="DPDC">DPDC</option>
                  <option value="BPDB">BPDB</option>
                  <option value="BREB">BREB (Palli Bidyut)</option>
                  <option value="NESCO">NESCO</option>
                  <option value="WZPDCL">WZPDCL</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="reg-meter" className="lab-mono block text-[var(--color-fg-dim)]">
                METER NUMBER
              </label>
              <input
                id="reg-meter"
                type="text"
                required
                value={meterNumber}
                onChange={(e) => setMeterNumber(e.target.value)}
                placeholder="e.g., MTR-DHK-4092 or 120495823"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
              <span className="mt-1 block text-xs text-[var(--color-fg-dim)]">
                Used to identify your meter for Automatic Meter Fetch. Never enter portal passwords.
              </span>
            </div>

            <div>
              <label htmlFor="reg-password" className="lab-mono block text-[var(--color-fg-dim)]">
                PASSWORD
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-3.5 py-2.5 text-sm text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>

            <SquaredButton type="submit" variant="flame" className="w-full" disabled={submitting}>
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </SquaredButton>

            <p className="m-0 pt-2 text-center text-sm text-[var(--color-fg-dim)]">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-[var(--color-fg)] underline hover:text-[#ff4500]">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
