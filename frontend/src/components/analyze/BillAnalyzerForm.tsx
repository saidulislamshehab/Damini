import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { ApiError, analyzeBills, fetchBillSamples } from '../../services/api';
import type { BillAnalysisResponse, BillSampleProfile } from '../../types/analysis';
import { SquaredButton } from '../landing/SquaredButton';

interface BillAnalyzerFormProps {
  onResult: (result: BillAnalysisResponse, sourceLabel: string) => void;
}

const DEFAULT_LABELS = Array.from({ length: 12 }, (_, idx) => `M${idx + 1}`);
const DEFAULT_MONTHS = ['200', '205', '198', '210', '202', '199', '207', '204', '201', '206', '203', '200'];

export function BillAnalyzerForm({ onResult }: BillAnalyzerFormProps) {
  const [samples, setSamples] = useState<BillSampleProfile[]>([]);
  const [samplesLoading, setSamplesLoading] = useState(true);
  const [selectedSampleKey, setSelectedSampleKey] = useState<string>('normal');
  const [monthValues, setMonthValues] = useState<string[]>(DEFAULT_MONTHS);
  const [customLabelsEnabled, setCustomLabelsEnabled] = useState(false);
  const [monthLabels, setMonthLabels] = useState<string[]>(DEFAULT_LABELS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchBillSamples()
      .then((list) => {
        if (!active) return;
        setSamples(list);
        if (list.length > 0) {
          setSelectedSampleKey(list[0].key);
          setMonthValues(list[0].months.map((v) => String(v)));
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? `${err.code}: ${err.message}`
            : err instanceof Error
              ? err.message
              : 'Failed to load 12-month sample profiles.'
        );
      })
      .finally(() => {
        if (active) setSamplesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLoadSample = (profile: BillSampleProfile) => {
    setError(null);
    setSelectedSampleKey(profile.key);
    setMonthValues(profile.months.map((v) => String(v)));
  };

  const handleMonthChange = (idx: number, value: string) => {
    setError(null);
    setSelectedSampleKey('custom');
    setMonthValues((prev) => prev.map((item, i) => (i === idx ? value : item)));
  };

  const handleLabelChange = (idx: number, value: string) => {
    setError(null);
    setMonthLabels((prev) => prev.map((item, i) => (i === idx ? value : item)));
  };

  const handleSubmit = async () => {
    setError(null);

    if (monthValues.length !== 12) {
      setError('Exactly 12 monthly kWh readings are required.');
      return;
    }

    const parsedMonths: number[] = [];
    for (let i = 0; i < 12; i++) {
      const raw = monthValues[i]?.trim() ?? '';
      if (!raw) {
        setError(`Month ${i + 1} is required. Enter a non-negative kWh value (0 or higher).`);
        return;
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) {
        setError(`Month ${i + 1} must be a finite non-negative kWh number.`);
        return;
      }
      parsedMonths.push(num);
    }

    let labelsPayload: string[] | undefined;
    if (customLabelsEnabled) {
      const cleaned = monthLabels.map((l) => l.trim());
      if (cleaned.some((l) => !l)) {
        setError('All 12 custom month labels must be non-empty when custom labels are enabled.');
        return;
      }
      labelsPayload = cleaned;
    }

    setSubmitting(true);
    try {
      const result = await analyzeBills({
        months: parsedMonths,
        ...(labelsPayload ? { month_labels: labelsPayload } : {}),
      });
      const activeProfile = samples.find((s) => s.key === selectedSampleKey);
      const label = activeProfile
        ? `12 Monthly Bills: ${activeProfile.label}`
        : '12 Monthly Bills (Custom Input)';
      onResult(result, label);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Unable to complete 12-month bill analysis.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border border-[var(--line)] bg-[var(--color-base)] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#ff4500]" />
            <span className="lab-mono text-[var(--color-fg)]">
              ONE-CLICK 12-MONTH SAMPLE PROFILES
            </span>
          </div>
          {samplesLoading && (
            <span className="font-mono text-[10px] text-[var(--color-fg-dim)]">Loading...</span>
          )}
        </div>
        <div className="mt-3 grid gap-2">
          {samples.map((profile) => (
            <button
              key={profile.key}
              type="button"
              onClick={() => handleLoadSample(profile)}
              className={`cursor-pointer border px-3 py-2 text-left transition-colors ${
                selectedSampleKey === profile.key
                  ? 'border-[var(--color-fg)] bg-[var(--color-fg)] text-[var(--color-base)]'
                  : 'border-[var(--line)] bg-[var(--color-surface)] text-[var(--color-fg)] hover:border-[var(--line-strong)]'
              }`}
            >
              <div className="text-xs font-semibold uppercase tracking-[0.05em]">
                {profile.label}
              </div>
              <div className="mt-0.5 text-[11px] opacity-80">{profile.description}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border border-[var(--line)] bg-[var(--color-base)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="lab-mono text-[var(--color-fg-dim)]">
            12 MONTHLY BILL READINGS (KWH)
          </span>
          <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--color-fg-dim)]">
            <input
              type="checkbox"
              checked={customLabelsEnabled}
              onChange={(e) => setCustomLabelsEnabled(e.target.checked)}
              className="accent-[#ff4500]"
            />
            <span>Custom Labels</span>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {monthValues.map((val, idx) => (
            <div key={idx} className="space-y-1">
              {customLabelsEnabled ? (
                <input
                  type="text"
                  aria-label={`Month ${idx + 1} label`}
                  value={monthLabels[idx]}
                  onChange={(e) => handleLabelChange(idx, e.target.value)}
                  className="w-full border border-[var(--line)] bg-[var(--color-surface)] px-2 py-1 font-mono text-[10px] text-[var(--color-fg-dim)] focus:border-[#ff4500] focus:outline-none"
                />
              ) : (
                <label
                  htmlFor={`bill-month-${idx + 1}`}
                  className="lab-mono block text-[10px] text-[var(--color-fg-dim)]"
                >
                  {monthLabels[idx]}
                </label>
              )}
              <input
                id={`bill-month-${idx + 1}`}
                aria-label={`Month ${idx + 1} kWh`}
                type="number"
                min="0"
                step="any"
                value={val}
                onChange={(e) => handleMonthChange(idx, e.target.value)}
                className="w-full border border-[var(--line-strong)] bg-[var(--color-input-bg)] px-2.5 py-1.5 font-mono text-xs text-[var(--color-input-fg)] focus:border-[#ff4500] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-[#ff4500] bg-[#ff4500]/10 p-3 text-xs text-[var(--color-fg)]"
        >
          {error}
        </div>
      )}

      <SquaredButton
        variant="flame"
        onClick={() => void handleSubmit()}
        disabled={submitting}
        className="w-full"
      >
        <span>{submitting ? 'Running XGBoost + SHAP...' : 'Analyze 12 Monthly Bills (Live AI)'}</span>
        <ArrowRight className="h-4 w-4" />
      </SquaredButton>
    </div>
  );
}
