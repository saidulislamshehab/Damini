import { Info } from 'lucide-react';

export function DisclaimerBanner() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <p>
        <strong>Informational Notice:</strong> This tool identifies statistically unusual electricity
        consumption patterns. It does not establish legal or physical proof of electricity theft.
      </p>
    </div>
  );
}
