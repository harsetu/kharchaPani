import { CheckCircle2, FileWarning, Loader2 } from 'lucide-react';
import { ReactNode } from 'react';

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="card p-8 text-center text-navy-800">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-600">{icon}</div>
      <p className="font-semibold">{title}</p>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card border-red-200 bg-red-50 p-6 text-center">
      <FileWarning className="mx-auto mb-2 h-8 w-8 text-red-500" />
      <p className="font-semibold text-red-700">Something went wrong</p>
      <p className="mt-1 text-sm text-red-600">{message}</p>
      {onRetry && (
        <button className="btn-outline mt-4" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

export function Toast({ message, kind }: { message: string; kind: 'success' | 'error' }) {
  return (
    <div
      className={`fixed left-1/2 top-4 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${
        kind === 'success' ? 'bg-emerald-600' : 'bg-red-600'
      }`}
      role="status"
    >
      <CheckCircle2 size={16} />
      {message}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function StatusChip({ status }: { status: 'draft' | 'synced' }) {
  const synced = status === 'synced';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        synced ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      {synced ? 'Synced' : 'Draft'}
    </span>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin" aria-hidden />;
}

export function SyncBanner({
  onUpload,
  syncing = false,
  progress = '',
}: {
  onUpload: () => void;
  syncing?: boolean;
  progress?: string;
}) {
  return (
    <div className="card mb-4 flex flex-col gap-3 border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold text-amber-800">Some entries are still drafts</p>
        <p className="text-sm text-amber-700">
          {syncing
            ? progress || 'Uploading, please wait…'
            : 'You have bills or expenses saved on this device that have not been uploaded yet.'}
        </p>
      </div>
      <button className="btn-accent shrink-0 disabled:opacity-70" onClick={onUpload} disabled={syncing}>
        {syncing ? (
          <>
            <Spinner /> Uploading…
          </>
        ) : (
          'Upload now'
        )}
      </button>
    </div>
  );
}
