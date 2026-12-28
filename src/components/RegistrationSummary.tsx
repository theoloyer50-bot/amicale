import { CheckCircle2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface RegistrationSummaryItem {
  label: string;
  value: string;
  icon: LucideIcon;
}

interface RegistrationSummaryProps {
  title: string;
  description: string;
  items: RegistrationSummaryItem[];
  note?: ReactNode;
}

export function RegistrationSummary({ title, description, items, note }: RegistrationSummaryProps) {
  const itemGridClass = items.length > 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2';

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm" aria-label="Résumé de votre inscription">
      <div className="flex items-center gap-3 px-5 py-5 sm:px-6 sm:py-6" style={{ background: 'linear-gradient(110deg, #ecfdf5 0%, #f0fdf4 60%, #fff 100%)' }}>
        <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <div className="flex flex-col gap-0">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        </div>
      </div>
      <div className="px-5 pb-6 sm:px-6 sm:pb-7">
        <p className="mb-1 mt-2 text-sm text-slate-600">{description}</p>
        <div className={`grid ${itemGridClass} gap-3`}>
          {items.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-h-[76px] min-w-0 items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-sm">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{value}</p>
              </div>
            </div>
          ))}
        </div>
        {note && <div className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">{note}</div>}
      </div>
    </section>
  );
}
