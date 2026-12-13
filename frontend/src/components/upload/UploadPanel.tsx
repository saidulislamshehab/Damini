import { useState } from 'react';
import { CsvDropzone } from './CsvDropzone';
import { SampleProfileSelector } from './SampleProfileSelector';
import { ContextDateInputs } from './ContextDateInputs';
import type { SampleProfileKey } from '../../mocks/sampleResponses';

interface UploadPanelProps {
  onAnalyze: (profile: SampleProfileKey) => void;
  isLoading: boolean;
}

export function UploadPanel({ onAnalyze, isLoading }: UploadPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sampleProfile, setSampleProfile] = useState<SampleProfileKey>('suspicious_drop');
  const [vacationNote, setVacationNote] = useState('');

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <CsvDropzone onFileSelect={setSelectedFile} selectedFileName={selectedFile?.name} />
      <SampleProfileSelector selected={sampleProfile} onChange={setSampleProfile} />
      <ContextDateInputs vacationNote={vacationNote} onVacationNoteChange={setVacationNote} />
      <button
        type="button"
        disabled={isLoading}
        onClick={() => onAnalyze(sampleProfile)}
        className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {isLoading ? 'Analyzing...' : 'Run XAI Analysis'}
      </button>
    </section>
  );
}
