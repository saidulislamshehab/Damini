import { Download, ArrowRight } from 'lucide-react';
import { HeroInteractiveText } from '../components/landing/HeroInteractiveText';
import { SplitLines } from '../components/landing/SplitLines';
import { SquaredButton } from '../components/landing/SquaredButton';
import { MediaShowcaseCard } from '../components/landing/MediaShowcaseCard';
import { BANGLADESH_UTILITIES } from '../data/landingData';

export function GuidePage() {
  const downloadMonthlyTemplate = () => {
    const csv = [
      'month,kwh',
      'Jan,205',
      'Feb,198',
      'Mar,210',
      'Apr,225',
      'May,240',
      'Jun,250',
      'Jul,242',
      'Aug,235',
      'Sep,220',
      'Oct,205',
      'Nov,195',
      'Dec,200',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'damini_12_month_bills_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadDailySample = () => {
    const csv = [
      'date,kwh',
      '2026-11-01,11.2',
      '2026-11-02,11.4',
      '2026-11-03,0.0',
      '2026-11-04,',
      '2026-11-05,11.1',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'damini_daily_sample_format.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <section className="sq-hero-bg px-4 pb-16 pt-32 sm:px-6 lg:px-10">
        <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-12 lg:items-end">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 bg-[#ff4500]" aria-hidden="true" />
              <span className="lab-mono text-[var(--color-fg-dim)]">
                CSV EXPORT &amp; METER PREPARATION GUIDE
              </span>
            </div>

            <h1 className="lab-display m-0 text-[clamp(36px,5.5vw,86px)] text-[var(--color-fg)]">
              <HeroInteractiveText
                immediate
                lines={[
                  { text: 'Manual CSV &' },
                  { text: 'automatic meter', indent: true },
                  { text: 'data guide.' },
                ]}
              />
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--color-fg)]/82 sm:text-lg">
              Start with your last <strong>12 monthly bills</strong> (
              <code className="font-mono">month, kwh</code>) for Damini&apos;s live XGBoost + SHAP
              analysis—or prepare a daily <code className="font-mono">date, kwh</code> file for
              day-by-day visual checks. Never share your utility portal password.
            </p>

            <div className="flex flex-wrap gap-3">
              <SquaredButton variant="flame" onClick={downloadMonthlyTemplate}>
                <Download className="h-4 w-4" />
                <span>Download 12-Month Bill CSV</span>
              </SquaredButton>
              <SquaredButton variant="outline" onClick={downloadDailySample}>
                <Download className="h-4 w-4" />
                <span>Download Daily CSV Template</span>
              </SquaredButton>
              <SquaredButton href="/analyze" variant="outline">
                <span>Open Analyzer</span>
                <ArrowRight className="h-4 w-4" />
              </SquaredButton>
            </div>
          </div>

          <div className="lg:col-span-5">
            <MediaShowcaseCard
              src="/assets/smart-meter.jpg"
              alt="Digital household electricity meter LCD readout"
              title="Reading Your Digital Meter"
              meta="STANDARDIZED DAILY KWH EXPORT"
              pills={['YYYY-MM-DD', 'kWh/day']}
              cursorLabel="ANALYZE"
              aspectClass="aspect-[4/3]"
              href="/analyze"
            />
          </div>
        </div>
      </section>

      <section className="sq-mint px-4 py-[clamp(64px,8vw,120px)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px] space-y-14">
          {/* Primary Format: 12 Monthly Bills (Live AI) */}
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="lab-mono text-[#ff4500]">01 / RECOMMENDED — 12 MONTHLY BILLS (LIVE AI)</p>
              <h2 className="lab-display m-0 text-[clamp(32px,4.5vw,64px)] text-[var(--color-fg)]">
                <SplitLines lines={['12 monthly bills.', 'Zero guesswork.']} />
              </h2>
              <p className="text-base leading-relaxed text-[var(--color-fg-dim)]">
                Copy the total billed kWh units from your last 12 electricity statements (or enter
                them directly on the Analyze page without a CSV). Use{' '}
                <code className="font-mono text-[var(--color-fg)]">0</code> for vacant or zero-unit
                months.
              </p>
            </div>

            <div className="border border-[var(--line)] bg-[#0c0c0b] p-6 font-mono text-sm text-[#eeece7] sm:p-8 lg:col-span-7">
              <p className="lab-mono mb-4 text-[#ff4500]">EXAMPLE: 12_MONTH_BILLS.CSV</p>
              <pre className="m-0 overflow-x-auto leading-relaxed">
{`month,kwh
Jan,205
Feb,198
Mar,210
Apr,225
May,240
Jun,250
...
Dec,200    # Exactly 12 non-negative monthly rows`}
              </pre>
            </div>
          </div>

          {/* Secondary Format: Daily CSV */}
          <div className="grid gap-12 border-t border-[var(--line)] pt-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="lab-mono text-[var(--color-fg-dim)]">02 / DAILY SMART-METER LOG (DATE, KWH)</p>
              <h2 className="lab-display m-0 text-[clamp(28px,3.8vw,52px)] text-[var(--color-fg)]">
                <SplitLines lines={['Two columns.', 'Zero ambiguity.']} />
              </h2>
              <p className="text-base leading-relaxed text-[var(--color-fg-dim)]">
                For day-by-day inspection, keep explicit{' '}
                <code className="font-mono text-[var(--color-fg)]">0.0</code> readings for real
                power-outage or absence days, and leave missing portal readings blank (or{' '}
                <code className="font-mono text-[var(--color-fg)]">NaN</code>) so Damini computes
                accurate completeness percentages.
              </p>
            </div>

            <div className="border border-[var(--line)] bg-[#0c0c0b] p-6 font-mono text-sm text-[#eeece7] sm:p-8 lg:col-span-7">
              <p className="lab-mono mb-4 text-[#ff4500]">EXAMPLE: DAILY_KWH.CSV</p>
              <pre className="m-0 overflow-x-auto leading-relaxed">
{`date,kwh
2026-11-01,11.2
2026-11-02,11.4
2026-11-03,0.0    # Explicit 0.0 = Outage or away
2026-11-04,       # Empty cell = Missing telemetry (null)
2026-11-05,11.1`}
              </pre>
            </div>
          </div>
        </div>
      </section>

      <section className="sq-sage px-4 py-[clamp(64px,8vw,120px)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-10 border-b border-[var(--line-strong)] pb-8">
            <p className="lab-mono mb-3 text-[var(--color-fg-dim)]">
              02 / DISTRIBUTION PROVIDERS (NO OFFICIAL AFFILIATION)
            </p>
            <h2 className="lab-display m-0 text-[clamp(30px,4.2vw,60px)] text-[var(--color-fg)]">
              <SplitLines lines={['Exporting from', 'utility portals.']} />
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BANGLADESH_UTILITIES.map((u) => (
              <div
                key={u.abbr}
                className="border border-[var(--line-strong)] bg-[var(--color-surface)] p-6"
              >
                <p className="font-display text-2xl font-bold text-[var(--color-fg)]">{u.abbr}</p>
                <p className="mt-1 text-sm text-[var(--color-fg)]/80">{u.name}</p>
                <p className="mt-4 text-xs text-[var(--color-fg-dim)]">
                  Download your daily statement or log meter LCD kWh at a fixed evening hour, then
                  format as <code className="font-mono">date,kwh</code>. Never share portal
                  passwords.
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
