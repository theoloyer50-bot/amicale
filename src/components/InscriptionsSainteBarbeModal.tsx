import React, { useState, useEffect, useRef } from 'react';
import { Calendar, X, Users, Lock, AlertCircle, UserPlus, Trash2, CheckCircle2 } from 'lucide-react';
import {
  addManualSainteBarbeReservation,
  getEventRegistrationStatus,
  getMySainteBarbeRegistration,
  listSainteBarbeTables,
  removeSainteBarbeReservation,
  saveSainteBarbeRegistration,
  SainteBarbeReservation,
} from '../utils/firebase/siteData';
import { RegistrationSummary } from './RegistrationSummary';
import { RegistrationConfirmationDialog } from './RegistrationConfirmationDialog';

interface InscriptionsSainteBarbeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { id: string; email: string; name?: string; role?: 'membre' | 'superviseur' | 'admin'; isAdmin?: boolean };
  accessToken: string;
}

interface Table {
  tableNumber: number;
  seatCapacity: number;
  participants: Array<{
    userId: string;
    name: string;
    numberOfGuests: number;
    addedManually?: boolean;
  }>;
  totalSeats: number;
}

interface RegistrationStatus {
  isOpen: boolean;
  closedMessage: string;
}

const MAX_GUESTS = 2;

export function InscriptionsSainteBarbeModal({ isOpen, onClose, user, accessToken }: InscriptionsSainteBarbeModalProps) {
  const [isRegistered, setIsRegistered] = useState(false);
  const [numberOfAdults, setNumberOfAdults] = useState(1);
  const numberOfGuests = numberOfAdults;
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [registrationConfirmation, setRegistrationConfirmation] = useState<{ tableNumber: number; numberOfAdults: number } | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus | null>(null);
  const [isStatusLoading, setIsStatusLoading] = useState(false);
  const [registrationStatusError, setRegistrationStatusError] = useState<string | null>(null);
  const [myRegistration, setMyRegistration] = useState<(SainteBarbeReservation & { tableNumber: number }) | null>(null);
  const [myTable, setMyTable] = useState<Table | null>(null);
  const hasLoadedOnce = useRef(false);
  
  // Admin states
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalTable, setAddModalTable] = useState<number | null>(null);
  const [newParticipantName, setNewParticipantName] = useState('');
  const [newParticipantGuests, setNewParticipantGuests] = useState(1); // max 2 per participant

  const isAdmin = user.role === 'admin' || user.isAdmin;

  const selectedTableData = tables.find((table) => table.tableNumber === selectedTable);
  const selectedTableIsCurrent = Boolean(isRegistered && myRegistration && selectedTable === myRegistration.tableNumber);
  const selectedTableAvailableSeats = selectedTableData
    ? selectedTableIsCurrent
      ? selectedTableData.totalSeats - myRegistration!.numberOfGuests
      : selectedTableData.totalSeats
    : 0;
  const canRegisterForSelectedTable = Boolean(
    selectedTableData
      && (selectedTableIsCurrent || selectedTableData.participants.length < selectedTableData.seatCapacity)
      && selectedTableAvailableSeats + numberOfGuests <= selectedTableData.seatCapacity,
  );

  useEffect(() => {
    if (!isOpen) return;

    let isCancelled = false;
    setError(null);
    setRegistrationConfirmation(null);
    setRegistrationStatusError(null);
    if (!hasLoadedOnce.current) {
      setRegistrationStatus(null);
      setTables([]);
      setIsRegistered(false);
      setMyRegistration(null);
      setMyTable(null);
      setSelectedTable(null);
      setNumberOfAdults(1);
      setIsLoading(true);
      setIsStatusLoading(true);
    }

    const loadStatus = async () => {
      try {
        if (!hasLoadedOnce.current) setIsStatusLoading(true);
        const status = await getEventRegistrationStatus('sainte-barbe');
        if (!isCancelled) setRegistrationStatus(status);
      } catch (reason) {
        console.error('Error fetching registration status:', reason);
        if (!isCancelled) {
          setRegistrationStatusError(reason instanceof Error
            ? reason.message
            : 'Impossible de charger le statut des inscriptions.');
        }
      } finally {
        if (!isCancelled) setIsStatusLoading(false);
      }
    };

    const loadReservations = async () => {
      const [registrationResult, tablesResult] = await Promise.allSettled([
        getMySainteBarbeRegistration(user.id),
        listSainteBarbeTables(),
      ]);

      if (isCancelled) return;

      if (!hasLoadedOnce.current) setIsLoading(true);

      if (tablesResult.status === 'fulfilled') {
        setTables(tablesResult.value);
        setIsRegistered(tablesResult.value.some((table) =>
          table.participants.some((participant) => participant.userId === user.id),
        ));
      } else {
        console.error('Error fetching tables:', tablesResult.reason);
        setTables([]);
        setIsRegistered(false);
        setError(tablesResult.reason instanceof Error
          ? `Erreur lors du chargement des tables : ${tablesResult.reason.message}`
          : 'Erreur lors du chargement des tables. Vérifiez votre connexion puis réessayez.');
      }

      if (registrationResult.status === 'fulfilled') {
        const registration = registrationResult.value;
        const table = tablesResult.status === 'fulfilled'
          ? tablesResult.value.find((item) => item.tableNumber === registration?.tableNumber)
          : undefined;
        setMyRegistration(registration);
        setMyTable(registration ? table || null : null);
        if (registration) {
          setNumberOfAdults(registration.numberOfAdults ?? registration.numberOfGuests);
          setSelectedTable(registration.tableNumber);
        } else {
          setNumberOfAdults(1);
          setSelectedTable(null);
        }
      } else {
        console.error('Error fetching my registration:', registrationResult.reason);
        setMyRegistration(null);
        setMyTable(null);
        setError(registrationResult.reason instanceof Error
          ? registrationResult.reason.message
          : 'Erreur lors du chargement de votre inscription.');
      }

      setIsLoading(false);
      hasLoadedOnce.current = true;
    };

    void Promise.all([loadStatus(), loadReservations()]);
    return () => {
      isCancelled = true;
    };
  }, [isOpen, user.id]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const fetchRegistrationStatus = async () => {
    try {
      if (!hasLoadedOnce.current) setIsStatusLoading(true);
      setRegistrationStatusError(null);
      setRegistrationStatus(await getEventRegistrationStatus('sainte-barbe'));
    } catch (error) {
      console.error('Error fetching registration status:', error);
      setRegistrationStatusError(error instanceof Error
        ? error.message
        : 'Impossible de charger le statut des inscriptions.');
    } finally {
      setIsStatusLoading(false);
    }
  };

  const fetchTables = async (showLoading = true) => {
    try {
      if (showLoading && !hasLoadedOnce.current) setIsLoading(true);
      setError(null);
      const data = await listSainteBarbeTables();
      setTables(data);
      const userRegistered = data.some((table: Table) =>
          table.participants.some(p => p.userId === user.id)
        );
      setIsRegistered(userRegistered);
    } catch (error) {
      console.error('Error fetching tables:', error);
      setTables([]);
      setSelectedTable(null);
      setIsRegistered(false);
      setError(error instanceof Error ? `Erreur lors du chargement des tables : ${error.message}` : 'Erreur lors du chargement des tables. Vérifiez votre connexion puis réessayez.');
    } finally {
      if (showLoading && !hasLoadedOnce.current) setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedTable) {
      setError('Veuillez sélectionner une table');
      return;
    }

    if (!canRegisterForSelectedTable) {
      setError('Cette table est complète ou ne dispose pas d’assez de places. Vous pouvez consulter les participants, mais choisissez une autre table pour vous inscrire.');
      return;
    }

    if (numberOfAdults < 1 || numberOfAdults > 2) {
      setError('Une inscription doit inclure 1 ou 2 adultes.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await saveSainteBarbeRegistration(selectedTable, numberOfAdults);
      setIsRegistered(true);
      setRegistrationConfirmation({ tableNumber: selectedTable, numberOfAdults });
    } catch (error) {
      console.error('Error submitting registration:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de l\'inscription');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddParticipant = async () => {
    if (!isAdmin) {
      setError('Accès refusé : seuls les administrateurs peuvent ajouter des participants.');
      return;
    }

    if (!newParticipantName || !addModalTable) {
      return;
    }

    if (newParticipantGuests < 1 || newParticipantGuests > MAX_GUESTS) {
      setError(`Le nombre de personnes pour un participant doit être entre 1 et ${MAX_GUESTS}`);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await addManualSainteBarbeReservation(addModalTable, newParticipantName, newParticipantGuests);
      setSuccessMessage('Participant ajouté avec succès');
      setTimeout(() => setSuccessMessage(null), 3000);
      setShowAddModal(false);
      setNewParticipantName('');
      setNewParticipantGuests(1);
      setAddModalTable(null);
      await fetchTables();
    } catch (error) {
      console.error('Error adding participant:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de l\'ajout');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveParticipant = async (tableNumber: number, participantUserId: string, participantName: string) => {
    if (!confirm(`Voulez-vous vraiment retirer ${participantName} de la table ${tableNumber} ?`)) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await removeSainteBarbeReservation(tableNumber, participantUserId);
      setSuccessMessage('Participant retiré avec succès');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchTables();
    } catch (error) {
      console.error('Error removing participant:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de la suppression');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  if (registrationConfirmation) {
    return (
      <RegistrationConfirmationDialog
        title="Votre place est réservée"
        description="Votre inscription à la Sainte-Barbe a bien été enregistrée."
        details={[
          { label: 'Table', value: `N° ${registrationConfirmation.tableNumber}`, icon: Calendar },
          { label: 'Adultes', value: `${registrationConfirmation.numberOfAdults} ${registrationConfirmation.numberOfAdults === 1 ? 'adulte' : 'adultes'}`, icon: Users },
        ]}
        onClose={onClose}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-2 backdrop-blur-sm sm:p-4" style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}>
      <div role="dialog" aria-modal="true" aria-labelledby="sainte-barbe-title" className="flex w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-white shadow-2xl" style={{ maxHeight: 'calc(100vh - 2rem)' }}>
        <div className="flex flex-shrink-0 items-center justify-between px-4 py-4 text-white sm:px-7 sm:py-5" style={{ backgroundColor: '#7f1d1d' }}>
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-white/10 p-3 ring-1 ring-white/20">
              <Calendar className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-100">Événement de l’amicale</p>
              <h2 id="sainte-barbe-title" className="mt-1 text-2xl font-bold sm:text-3xl">Sainte-Barbe</h2>
              <p className="mt-1 hidden text-sm text-red-100 sm:block">Choisissez votre table et le nombre d’adultes présents.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer l’inscription Sainte-Barbe"
            className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/70"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="overscroll-contain bg-slate-50 p-4 sm:p-7" style={{ minHeight: 0, flex: '1 1 auto', overflowY: 'auto' }}>
          {successMessage && (
            <div role="status" aria-live="polite" className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-emerald-950 shadow-sm">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
              </span>
              <div>
                <p className="font-bold">C’est validé !</p>
                <p className="mt-0.5 text-sm text-emerald-800">{successMessage}</p>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 shadow-sm">
              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {registrationStatusError ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold">Impossible de charger l’inscription</h3>
                <p className="mt-1 text-sm">{registrationStatusError}</p>
              </div>
              <button
                type="button"
                onClick={fetchRegistrationStatus}
                className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100"
              >
                Réessayer
              </button>
            </div>
          ) : registrationStatus && !registrationStatus.isOpen ? (
            <div className="flex items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
              <div className="rounded-xl bg-amber-100 p-3">
                <Lock className="h-6 w-6 flex-shrink-0 text-amber-700" />
              </div>
              <div>
                <h3 className="mb-2 text-lg font-semibold text-amber-950">Inscriptions fermées</h3>
                <p className="text-amber-900">
                  {registrationStatus.closedMessage || 'Les inscriptions ne sont pas encore ouvertes.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              {isRegistered && myRegistration && myTable && (
                <RegistrationSummary
                  title="Votre inscription est confirmée"
                  description="Vous pouvez modifier votre inscription ci-dessous."
                  items={[
                    { label: 'Votre table', value: `N° ${myRegistration.tableNumber}`, icon: Calendar },
                    { label: 'Personnes inscrites', value: `${myRegistration.numberOfGuests} ${myRegistration.numberOfGuests === 1 ? 'adulte' : 'adultes'}`, icon: Users },
                  ]}
                />
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-3">
                    <h3 className="font-bold text-slate-900">Nombre d’adultes</h3>
                    <p className="mt-1 text-sm text-slate-600">Vous compris, maximum 2 personnes.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2].map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={numberOfAdults === count}
                        onClick={() => setNumberOfAdults(count)}
                        className={`flex min-h-12 items-center justify-between rounded-lg border px-3 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-red-300 ${
                          numberOfAdults === count
                            ? 'border-red-700 bg-red-50 text-red-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-red-300'
                        }`}
                      >
                        <span className="font-semibold">{count} {count === 1 ? 'adulte' : 'adultes'}</span>
                        <Users className={`h-4 w-4 ${numberOfAdults === count ? 'text-red-700' : 'text-slate-400'}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <section className="rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="table-selection-title">
                  <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h3 id="table-selection-title" className="font-bold text-slate-900">Choisissez une table</h3>
                    </div>
                  </div>

                  {isLoading ? (
                    <div aria-live="polite" className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                      Les tables disponibles apparaîtront ici.
                    </div>
                  ) : tables.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-slate-600">
                      Aucune table n’est disponible pour le moment.
                    </div>
                  ) : (
                    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 135px), 1fr))' }}>
                      {tables.map((table) => {
                        const isCurrentTable = isRegistered && myRegistration && table.tableNumber === myRegistration.tableNumber;
                        const availableSeats = isCurrentTable ? table.totalSeats - myRegistration.numberOfGuests : table.totalSeats;
                        const hasReservationSlot = Boolean(isCurrentTable) || table.participants.length < table.seatCapacity;
                        const isAvailable = hasReservationSlot && availableSeats + numberOfGuests <= table.seatCapacity;
                        // Show actual free seats. The signed-in member's seats are only excluded
                        // from the availability calculation so they can edit their own reservation.
                        const remainingSeats = Math.max(0, table.seatCapacity - table.totalSeats);
                        const isFull = remainingSeats === 0 || !hasReservationSlot;
                        const showAsAvailable = isAvailable && !isFull;
                        const availabilityLabel = isCurrentTable
                          ? isFull ? 'Votre table · complète' : 'Votre table'
                          : isFull
                          ? 'Complète'
                          : isAvailable
                          ? 'Disponible'
                          : 'Pas assez de places';
                        const isSelectedTable = selectedTable === table.tableNumber;
                        
                        return (
                          <button
                            key={table.tableNumber}
                            type="button"
                            aria-pressed={isSelectedTable}
                            aria-label={`Sélectionner la table ${table.tableNumber}, ${table.totalSeats} places occupées sur ${table.seatCapacity}`}
                            onClick={() => setSelectedTable(table.tableNumber)}
                            className={`min-h-[88px] cursor-pointer rounded-lg border p-3 text-left transition focus:outline-none focus:ring-2 focus:ring-red-300 ${
                              isSelectedTable
                                ? 'border-red-700 bg-red-50 ring-1 ring-red-700'
                                : isAvailable
                                ? 'border-slate-200 bg-white hover:border-red-400'
                                : 'border-slate-200 bg-slate-100 text-slate-500'
                            }`}
                          >
                            <span className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-slate-900">Table {table.tableNumber}</span>
                              {isCurrentTable && <span className="text-[10px] font-medium text-emerald-700">Ma table</span>}
                              {isSelectedTable && !isCurrentTable && <span className="text-[10px] font-medium text-red-700">Choisie</span>}
                            </span>
                            <span className={`mt-2 flex items-center gap-2 text-sm font-semibold ${showAsAvailable ? 'text-emerald-700' : isFull ? 'text-slate-500' : 'text-amber-700'}`}>
                              <span
                                aria-hidden="true"
                                style={{
                                  display: 'inline-block',
                                  width: 10,
                                  height: 10,
                                  flexShrink: 0,
                                  borderRadius: '50%',
                                  backgroundColor: showAsAvailable ? '#16a34a' : isFull ? '#94a3b8' : '#f59e0b',
                                  boxShadow: showAsAvailable ? '0 0 0 3px rgba(34, 197, 94, 0.18)' : 'none',
                                }}
                              />
                              {availabilityLabel}
                            </span>
                            <span className="mt-2 block text-sm text-slate-600">
                              {table.totalSeats}/{table.seatCapacity} places
                              <span className="ml-1 text-xs">· {remainingSeats} {remainingSeats === 1 ? 'place libre' : 'places libres'}</span>
                            </span>
                            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-slate-200">
                              <span className={`block h-full rounded-full ${isFull ? 'bg-slate-400' : 'bg-red-700'}`} style={{ width: `${Math.min(100, (table.totalSeats / table.seatCapacity) * 100)}%` }} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedTable && (() => {
                    const table = tables.find((item) => item.tableNumber === selectedTable);
                    if (!table) return null;

                    return (
                      <div className="mt-4 border-t border-slate-200 pt-4">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <div>
                            <h4 className="font-semibold text-slate-900">Table {table.tableNumber}</h4>
                            <p className="text-sm text-slate-500">{table.participants.length} réservation(s) · {table.totalSeats} place(s) occupée(s)</p>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setAddModalTable(table.tableNumber);
                                setShowAddModal(true);
                              }}
                              className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <UserPlus className="h-4 w-4" /> Ajouter
                            </button>
                          )}
                        </div>
                        {table.participants.length > 0 ? (
                          <ul className="divide-y divide-slate-100">
                            {table.participants.map((participant, index) => (
                              <li key={`${participant.userId}-${index}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                                <span className="min-w-0 truncate text-slate-700">
                                  {participant.name}{participant.userId === user.id ? ' (vous)' : ''}{' — '}
                                  {participant.numberOfGuests} {participant.numberOfGuests === 1 ? 'adulte' : 'adultes'}
                                </span>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveParticipant(table.tableNumber, participant.userId, participant.name)}
                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                    title="Retirer ce participant"
                                    aria-label={`Retirer ${participant.name} de la table ${table.tableNumber}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="py-2 text-sm text-slate-500">Aucune réservation pour cette table.</p>
                        )}
                      </div>
                    );
                  })()}
                </section>

                <div className="sticky bottom-0 z-10 -mx-4 -mb-4 border-t border-slate-200 bg-white px-4 py-3 sm:-mx-7 sm:-mb-7 sm:px-7">
                  <button
                    type="submit"
                    disabled={isSubmitting || isLoading || isStatusLoading || !registrationStatus?.isOpen || !selectedTable || !canRegisterForSelectedTable || numberOfGuests > 10}
                    className="flex w-full items-center justify-center rounded-lg bg-red-800 px-5 py-3 font-semibold text-white transition hover:bg-red-900 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSubmitting ? 'En cours…' : isRegistered ? 'Mettre à jour mon inscription' : 'Confirmer mon inscription'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Admin: Add Participant Modal */}
      {showAddModal && addModalTable && (
        <div className="fixed inset-0 flex items-center justify-center p-4 backdrop-blur-sm" style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)', zIndex: 60 }}>
          <div role="dialog" aria-modal="true" aria-labelledby="add-participant-title" className="w-full max-w-md overflow-y-auto rounded-xl bg-white shadow-2xl" style={{ maxHeight: 'calc(100vh - 2rem)' }}>
            <div className="flex items-center justify-between px-5 py-4 text-white" style={{ backgroundColor: '#7f1d1d' }}>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-red-100">Table {addModalTable}</p>
                <h3 id="add-participant-title" className="mt-1 text-lg font-bold">Ajouter un participant</h3>
              </div>
              <button onClick={() => setShowAddModal(false)} aria-label="Fermer" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Nom du participant *
                </label>
                <input
                  type="text"
                  value={newParticipantName}
                  onChange={(e) => setNewParticipantName(e.target.value)}
                  placeholder="Ex: Jean Dupont"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Nombre de places *
                </label>
                <select
                  value={newParticipantGuests}
                  onChange={(e) => setNewParticipantGuests(parseInt(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
                >
                  <option value={1}>1 personne</option>
                  <option value={2}>2 personnes</option>
                </select>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  onClick={handleAddParticipant}
                  disabled={!newParticipantName || isSubmitting || !isAdmin}
                  className="flex-1 rounded-xl bg-red-700 px-4 py-3 font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? 'Ajout en cours...' : 'Ajouter'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
