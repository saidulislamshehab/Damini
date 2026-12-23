import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../context/workspaceStore';

export function ToastShelf({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-[90] flex flex-col gap-2 sm:left-auto sm:right-5 sm:bottom-5 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'error'
            ? AlertTriangle
            : toast.tone === 'success'
              ? CheckCircle2
              : Info;
        const borderClass =
          toast.tone === 'error'
            ? 'border-[#ff4500] bg-[#1a110f] text-[#ffd7c8]'
            : toast.tone === 'success'
              ? 'border-[#15803d] bg-[#0f1a13] text-[#d9f9e3]'
              : 'border-[var(--line-strong)] bg-[#0c0c0b] text-[#eeece7]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start justify-between gap-3 border px-4 py-3 text-xs shadow-lg ${borderClass}`}
          >
            <span className="flex items-start gap-2 leading-relaxed">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{toast.message}</span>
            </span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-[var(--line-strong)] bg-[var(--color-surface)] p-5 text-[var(--color-fg)] shadow-2xl sm:p-6">
        <p className="lab-mono text-[10px] text-[#ff4500]">CONFIRM ACTION</p>
        <h3 className="mt-2 font-display text-xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-fg-dim)]">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer border border-[var(--line-strong)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-fg)] hover:bg-[var(--color-base)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer border border-[#ff4500] bg-[#ff4500] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-white hover:bg-[#e03d00]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-[var(--line-strong)] bg-[var(--color-surface)] p-10 text-center">
      <p className="font-display text-lg font-semibold text-[var(--color-fg)]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-fg-dim)]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse border border-[var(--line)] bg-[var(--color-surface)] p-6 ${className}`}
      aria-hidden="true"
    >
      <div className="h-3 w-24 bg-[var(--line)]" />
      <div className="mt-4 h-8 w-32 bg-[var(--line)]" />
      <div className="mt-3 h-3 w-40 bg-[var(--line)]" />
    </div>
  );
}

export function downloadCsvContent(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
