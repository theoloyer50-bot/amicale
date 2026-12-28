import { CheckCircle2, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface ConfirmationDetail {
  label: string;
  value: string;
  icon: LucideIcon;
}

interface RegistrationConfirmationDialogProps {
  title: string;
  description: string;
  details: ConfirmationDetail[];
  note?: ReactNode;
  onClose: () => void;
}

export function RegistrationConfirmationDialog({ title, description, details, note, onClose }: RegistrationConfirmationDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm" style={{ backgroundColor: 'rgba(15, 23, 42, 0.68)' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="registration-confirmation-title" className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="h-1.5 w-full" style={{ backgroundColor: '#991b1b' }} />
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-700">Inscription validée</p>
                <h2 id="registration-confirmation-title" className="mt-1 text-xl font-bold text-slate-900">{title}</h2>
              </div>
            </div>
            <button onClick={onClose} aria-label="Fermer le résumé" className="-mr-2 -mt-2 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">{description}</p>

          <div className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 px-4">
            {details.map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex items-center justify-between gap-4 py-4">
                <span className="flex items-center gap-3 text-sm font-medium text-slate-600">
                  <Icon className="h-4 w-4 text-red-800" /> {label}
                </span>
                <span className="text-right font-semibold text-slate-900">{value}</span>
              </div>
            ))}
          </div>

          {note && <div className="mt-4 text-sm leading-6 text-slate-600">{note}</div>}

          <button onClick={onClose} className="mt-6 w-full rounded-lg px-5 py-3 font-semibold text-white transition hover:bg-red-900 focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-2" style={{ backgroundColor: '#7f1d1d' }}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
