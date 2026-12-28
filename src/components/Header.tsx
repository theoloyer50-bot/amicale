import { Menu, X, User, LogOut, Calendar, Gift, Baby } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  user: { email: string } | null;
  onLoginClick: () => void;
  onLogout: () => void;
  onSainteBarbeClick?: () => void;
  onNoelClick?: () => void;
  onMesEnfantsClick?: () => void;
}

export function Header({ user, onLoginClick, onLogout, onSainteBarbeClick, onNoelClick, onMesEnfantsClick }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const openAction = (callback?: () => void) => {
    setIsMenuOpen(false);
    callback?.();
  };

  return (
    <header className="site-header bg-red-700 text-white sticky top-0 z-50 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <img
              src="/PHOTO-2026-02-06-09-47-45.jpg"
              alt="Centre de Secours de Tourlaville"
              className="site-header-logo h-16 w-12 sm:h-[4.5rem] sm:w-[3.375rem] object-contain rounded bg-white shadow-sm"
            />
            <h1 className="truncate text-lg sm:text-2xl">Amicale SP Tourlaville</h1>
          </div>

          <div className="relative ml-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen((open) => !open)}
              className="site-menu-toggle flex h-11 w-11 items-center justify-center rounded-xl"
              aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>

            {isMenuOpen && (
              <nav
                role="menu"
                className="header-dropdown overflow-hidden rounded-2xl border border-slate-300 p-2 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.28)]"
                style={{ position: 'fixed', top: 68, right: 16, width: '300px', maxWidth: 'calc(100vw - 32px)', backgroundColor: '#ffffff', zIndex: 9999 }}
              >
                {user ? (
                  <>
                    <div className="mb-2 flex min-h-[58px] items-center gap-3 border-b border-slate-200 px-2 py-2">
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-100 text-red-800">
                        <User className="h-5 w-5" strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0 truncate text-sm font-bold text-slate-900">{user.email}</span>
                    </div>

                    <button role="menuitem" type="button" onClick={() => openAction(onSainteBarbeClick)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-bold text-slate-900 transition hover:bg-red-50">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800">
                        <Calendar className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </span>
                      <span>Sainte-Barbe</span>
                    </button>

                    <button role="menuitem" type="button" onClick={() => openAction(onNoelClick)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-bold text-slate-900 transition hover:bg-red-50">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800">
                        <Gift className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </span>
                      <span>Noël</span>
                    </button>

                    <button role="menuitem" type="button" onClick={() => openAction(onMesEnfantsClick)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-bold text-slate-900 transition hover:bg-red-50">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800">
                        <Baby className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </span>
                      <span>Déclarer mes enfants</span>
                    </button>

                    <div className="mt-2 border-t border-slate-200 pt-2">
                      <button role="menuitem" type="button" onClick={() => openAction(onLogout)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-bold text-slate-900 transition hover:bg-red-50">
                        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800">
                          <LogOut className="h-[18px] w-[18px]" strokeWidth={2.2} />
                        </span>
                        <span>Déconnexion</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <button role="menuitem" type="button" onClick={() => openAction(onLoginClick)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[15px] font-bold text-slate-900 transition hover:bg-red-50">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800">
                      <User className="h-[18px] w-[18px]" strokeWidth={2.2} />
                    </span>
                    <span>Connexion</span>
                  </button>
                )}
              </nav>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}