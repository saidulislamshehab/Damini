import { UploadCloud } from 'lucide-react';

interface CsvDropzoneProps {
  onFileSelect: (file: File | null) => void;
  selectedFileName?: string;
}

export function CsvDropzone({ onFileSelect, selectedFileName }: CsvDropzoneProps) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30">
      <UploadCloud className="mb-2 h-8 w-8 text-slate-400" />
      <span className="text-sm font-medium text-slate-700">
        {selectedFileName ? `Selected: ${selectedFileName}` : 'Upload daily consumption CSV (date, kwh)'}
      </span>
      <span className="mt-1 text-xs text-slate-500">Click to browse or drag and drop</span>
      <input
        type="file"
        accept=".csv"
        className="hidden"
        onChange={(e) => onFileSelect(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}
