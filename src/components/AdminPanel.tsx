import React, { useState, useEffect } from 'react';
import { Users, UserCheck, UserX, Shield, Calendar, Edit, Key, Clock, Unlock, Lock, AlertTriangle, Crown, Eye, UserPlus, Trash2, X } from 'lucide-react';
import { CreateUserModal } from './CreateUserModal';
import { HomePageEditor } from './HomePageEditor';
import { HeroEditor } from './HeroEditor';
import { DevenirJSPEditor } from './DevenirJSPEditor';
import { PublicPageEditor } from './PublicPageEditor';
import { ResetRegistrations } from './ResetRegistrations';
import { NoelRegistrationsList } from './NoelRegistrationsList';
import { ListeEnfants } from './ListeEnfants';
import { DocumentsEditor } from './DocumentsEditor';
import {
  listMemberAccounts,
  publishMemberFunctionCounts,
  sendMemberPasswordReset,
  updateMemberPersonalInfo,
  updateMemberFunction,
  updateMemberRole,
  updateMemberStatus,
} from '../utils/firebase/accounts';
import { isMemberFunction, MEMBER_FUNCTIONS, MemberFunction } from '../utils/firebase/memberFunctions';
import { firebaseAuth } from '../utils/firebase/client';
import {
  getEventRegistrationStatus,
  getSainteBarbeSettings,
  listSainteBarbeTables,
  saveEventRegistrationStatus,
  saveSainteBarbeSettings,
} from '../utils/firebase/siteData';

interface PendingUser {
  userId: string;
  email: string;
  name: string;
  status: 'pending' | 'approved' | 'rejected';
  role?: 'membre' | 'superviseur' | 'admin';
  fonction?: MemberFunction;
  isAdmin?: boolean;
  createdAt: string;
}

interface RegistrationStatus {
  isOpen: boolean;
  closedMessage: string;
}

interface AdminPanelProps {
  accessToken: string;
  userRole?: 'membre' | 'superviseur' | 'admin';
}

type TabType = 'pending' | 'approved' | 'registrations' | 'administration' | 'noel-registrations' | 'enfants';

// Define icon aliases to avoid naming conflicts
const UsersIcon = Users;

export function AdminPanel({ accessToken, userRole }: AdminPanelProps) {
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Initialize activeTab based on userRole
  const initialTab: TabType = userRole === 'superviseur' ? 'noel-registrations' : 'pending';
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [visitedTabs, setVisitedTabs] = useState<Set<TabType>>(() => new Set([initialTab]));
  const [passwordModalUserId, setPasswordModalUserId] = useState<string | null>(null);
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<PendingUser | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserError, setEditUserError] = useState<string | null>(null);
  const [isSavingUserInfo, setIsSavingUserInfo] = useState(false);
  
  // Registration status states
  const [sainteBarbeStatus, setSainteBarbeStatus] = useState<RegistrationStatus>({ isOpen: false, closedMessage: 'Les inscriptions ne sont pas encore ouvertes.' });
  const [noelStatus, setNoelStatus] = useState<RegistrationStatus>({ isOpen: false, closedMessage: 'Les inscriptions ne sont pas encore ouvertes.' });
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [sainteBarbeTableCount, setSainteBarbeTableCountValue] = useState(10);
  const [sainteBarbeSeatCapacities, setSainteBarbeSeatCapacities] = useState<Record<number, number>>({});
  const [isSavingSainteBarbeSettings, setIsSavingSainteBarbeSettings] = useState(false);
  const [sainteBarbeSettingsMessage, setSainteBarbeSettingsMessage] = useState<string | null>(null);

  const openTab = (tab: TabType) => {
    setActiveTab(tab);
    setVisitedTabs((visited) => new Set(visited).add(tab));
  };

  const fetchPendingUsers = async () => {
    if (userRole !== 'admin') {
      setPendingUsers([]);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      const users = await listMemberAccounts();
      setPendingUsers(users);
      await publishMemberFunctionCounts(users);
    } catch (error) {
      console.error('Error fetching pending users:', error);
      setError(error instanceof Error ? error.message : 'Erreur de chargement');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingUsers();
    fetchRegistrationStatuses(); // Always fetch registration statuses on mount
  }, [accessToken]);

  const fetchRegistrationStatuses = async () => {
    try {
      setIsLoadingStatus(true);
      const [sainteBarbe, noel, sainteBarbeSettings, sainteBarbeTables] = await Promise.all([
        getEventRegistrationStatus('sainte-barbe'),
        getEventRegistrationStatus('noel'),
        getSainteBarbeSettings(),
        listSainteBarbeTables(),
      ]);
      setSainteBarbeStatus(sainteBarbe);
      setNoelStatus(noel);
      setSainteBarbeTableCountValue(sainteBarbeSettings.tableCount);
      setSainteBarbeSeatCapacities(Object.fromEntries(sainteBarbeTables.map((table) => [table.tableNumber, table.seatCapacity])));
    } catch (error) {
      console.error('[AdminPanel] Error fetching registration statuses:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors du chargement des paramètres Sainte-Barbe.');
    } finally {
      setIsLoadingStatus(false);
    }
  };

  const handleSaveSainteBarbeSettings = async () => {
    try {
      setError(null);
      setSainteBarbeSettingsMessage(null);
      setIsSavingSainteBarbeSettings(true);
      const seatCapacities = Object.fromEntries(
        Array.from({ length: sainteBarbeTableCount }, (_, index) => {
          const tableNumber = index + 1;
          return [tableNumber, sainteBarbeSeatCapacities[tableNumber] || 10];
        }),
      );
      await saveSainteBarbeSettings({ tableCount: sainteBarbeTableCount, seatCapacities });
      setSainteBarbeSettingsMessage('Configuration enregistrée.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Erreur lors de l’enregistrement des paramètres Sainte-Barbe.');
    } finally {
      setIsSavingSainteBarbeSettings(false);
    }
  };

  const handleToggleRegistration = async (eventType: 'sainte-barbe' | 'noel', isOpen: boolean) => {
    try {
      setError(null);
      const currentStatus = eventType === 'sainte-barbe' ? sainteBarbeStatus : noelStatus;
      
      const updatedStatus = {
        isOpen,
        closedMessage: currentStatus.closedMessage || 'Les inscriptions sont actuellement fermées.',
      };
      await saveEventRegistrationStatus(eventType, updatedStatus);

      // Update local state immediately
      if (eventType === 'sainte-barbe') {
        setSainteBarbeStatus(updatedStatus);
      } else {
        setNoelStatus(updatedStatus);
      }
      
    } catch (error) {
      console.error('[AdminPanel] Error toggling registration:', error);
      setError(error instanceof Error ? error.message : 'Erreur de mise à jour');
    }
  };

  const handleUpdateClosedMessage = async (eventType: 'sainte-barbe' | 'noel', message: string) => {
    try {
      const currentStatus = eventType === 'sainte-barbe' ? sainteBarbeStatus : noelStatus;
      await saveEventRegistrationStatus(eventType, { ...currentStatus, closedMessage: message });

      // Update local state
      if (eventType === 'sainte-barbe') {
        setSainteBarbeStatus({ ...sainteBarbeStatus, closedMessage: message });
      } else {
        setNoelStatus({ ...noelStatus, closedMessage: message });
      }
    } catch (error) {
      console.error('Error updating closed message:', error);
      setError(error instanceof Error ? error.message : 'Erreur de mise à jour');
    }
  };

  const handleUpdateStatus = async (userId: string, status: 'approved' | 'rejected') => {
    try {
      await updateMemberStatus(userId, status);
      await fetchPendingUsers();
    } catch (error) {
      console.error('Error updating user status:', error);
      setError(error instanceof Error ? error.message : 'Erreur de mise à jour');
    }
  };

  const handleUpdateRole = async (userId: string, role: 'membre' | 'superviseur' | 'admin') => {
    try {
      if (userId === firebaseAuth.currentUser?.uid && role !== 'admin') {
        throw new Error('Vous ne pouvez pas retirer votre propre rôle administrateur.');
      }
      await updateMemberRole(userId, role);
      await fetchPendingUsers();
    } catch (error) {
      console.error('Error updating user role:', error);
      setError(error instanceof Error ? error.message : 'Erreur de mise à jour');
    }
  };

  const handleUpdateFunction = async (userId: string, fonction: MemberFunction | null) => {
    try {
      setError(null);
      await updateMemberFunction(userId, fonction);
      await fetchPendingUsers();
    } catch (error) {
      console.error('Error updating member function:', error);
      setError(error instanceof Error ? error.message : 'Erreur de mise à jour de la fonction');
    }
  };

  const handleResetPassword = async (userId: string) => {
    try {
      setIsSubmittingPassword(true);
      setError(null);

      const account = pendingUsers.find((item) => item.userId === userId);
      await sendMemberPasswordReset(account?.email || '');

      // Close modal and reset form
      setPasswordModalUserId(null);
      
      // Refresh the list
      await fetchPendingUsers();
    } catch (error) {
      console.error('Error resetting user password:', error);
      setError(error instanceof Error ? error.message : 'Erreur de réinitialisation du mot de passe');
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const handleToggleUserActivation = async (userId: string, currentStatus: string) => {
    try {
      setError(null);
      const isActive = currentStatus !== 'approved';

      if (!isActive && userId === firebaseAuth.currentUser?.uid) {
        throw new Error('Vous ne pouvez pas désactiver votre propre compte administrateur.');
      }
      
      if (!confirm(isActive ? 'Voulez-vous vraiment activer cet utilisateur ?' : 'Voulez-vous vraiment désactiver cet utilisateur ?')) {
        return;
      }

      await updateMemberStatus(userId, isActive ? 'approved' : 'rejected');

      // Refresh the list
      await fetchPendingUsers();
    } catch (error) {
      console.error('Error toggling user activation:', error);
      setError(error instanceof Error ? error.message : 'Erreur de modification du statut');
    }
  };

  const handleOpenEditUser = (user: PendingUser) => {
    setError(null);
    setEditUserError(null);
    setEditUser(user);
    setEditUserName(user.name);
    setEditUserEmail(user.email);
  };

  const handleUpdateUserInfo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editUser) return;

    const name = editUserName.trim();
    const email = editUserEmail.trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEditUserError('Veuillez saisir un nom et une adresse e-mail valides.');
      return;
    }

    setIsSavingUserInfo(true);
    setEditUserError(null);
    try {
      await updateMemberPersonalInfo(editUser.userId, name, email);
      await fetchPendingUsers();
      setEditUser(null);
    } catch (error) {
      console.error('Error updating user personal information:', error);
      setEditUserError(error instanceof Error ? error.message : 'Erreur lors de la modification du compte.');
    } finally {
      setIsSavingUserInfo(false);
    }
  };

  const getRoleBadge = (user: PendingUser) => {
    // Handle legacy isAdmin field
    const role = user.role || (user.isAdmin ? 'admin' : 'membre');
    
    switch (role) {
      case 'admin':
        return { text: 'Administrateur', color: 'bg-purple-100 text-purple-700', icon: Crown };
      case 'superviseur':
        return { text: 'Superviseur', color: 'bg-blue-100 text-blue-700', icon: UsersIcon };
      case 'membre':
      default:
        return { text: 'Membre', color: 'bg-gray-100 text-gray-700', icon: Eye };
    }
  };

  const pendingCount = pendingUsers.filter(u => u.status === 'pending').length;
  const approvedCount = pendingUsers.filter(u => u.status === 'approved').length;
  const totalCount = pendingUsers.length;

  const filteredUsers = activeTab === 'pending' 
    ? pendingUsers.filter(u => u.status === 'pending')
    : pendingUsers; // Show ALL users in role management, not just approved

  // Vue simplifiée pour les superviseurs - uniquement inscrits Noël
  if (userRole === 'superviseur') {
    return (
      <div className="site-admin-panel bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="site-admin-panel-heading flex items-center mb-6">
            <Eye className="w-6 h-6 text-red-700 mr-2" />
            <h2 className="text-2xl text-gray-900">Panneau Superviseur</h2>
          </div>
          
          {/* Onglets pour superviseur */}
          <div className="site-admin-tabs site-admin-tabs--segmented flex space-x-1 bg-gray-100 p-1 rounded-lg mb-6">
            <button
              onClick={() => openTab('noel-registrations')}
              className={`flex-1 px-4 py-2 rounded-md transition ${
                activeTab === 'noel-registrations'
                  ? 'bg-white text-red-700 shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🎄 Inscriptions Noël
            </button>
            <button
              onClick={() => openTab('enfants')}
              className={`flex-1 px-4 py-2 rounded-md transition ${
                activeTab === 'enfants'
                  ? 'bg-white text-red-700 shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              👶 Enfants déclarés
            </button>
          </div>

          {/* Contenu selon l'onglet */}
          {visitedTabs.has('noel-registrations') && (
            <div hidden={activeTab !== 'noel-registrations'}>
              <NoelRegistrationsList accessToken={accessToken} />
            </div>
          )}
          
          {visitedTabs.has('enfants') && (
            <div hidden={activeTab !== 'enfants'}>
              <ListeEnfants accessToken={accessToken} userRole={userRole} />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="site-admin-panel bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="site-admin-panel-heading flex items-center justify-between mb-6">
          <div className="flex items-center">
            <Shield className="w-6 h-6 text-red-700 mr-2" />
            <h2 className="text-2xl text-gray-900">Panneau Administrateur</h2>
          </div>
          <div className="flex gap-4 text-sm">
            <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full">
              <Clock className="w-4 h-4 inline mr-1" />
              {pendingCount} en attente
            </span>
            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full">
              <UserCheck className="w-4 h-4 inline mr-1" />
              {approvedCount} approuvés
            </span>
          </div>
        </div>

        {/* Tabs - défilable sur téléphone */}
        <div className="overflow-x-auto -mx-4 sm:mx-0 mb-6">
          <div className="site-admin-tabs flex gap-4 border-b border-gray-200 px-4 sm:px-0 min-w-max sm:min-w-full">
            <button
              onClick={() => openTab('pending')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'pending'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ⏳ En attente ({pendingCount})
            </button>
            <button
              onClick={() => openTab('approved')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'approved'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              👥 Tous les utilisateurs ({totalCount})
            </button>
            <button
              onClick={() => openTab('noel-registrations')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'noel-registrations'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🎄 Inscrits Noël
            </button>
            <button
              onClick={() => openTab('enfants')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'enfants'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              👶 Enfants déclarés
            </button>
            <button
              onClick={() => openTab('registrations')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'registrations'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              📝 Inscriptions
            </button>
            <button
              onClick={() => openTab('administration')}
              className={`px-4 py-2 -mb-px whitespace-nowrap transition ${
                activeTab === 'administration'
                  ? 'border-b-2 border-red-700 text-red-700'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🛠️ Administration
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* Registrations Tab Content */}
        {visitedTabs.has('registrations') && (
          <div hidden={activeTab !== 'registrations'} className="space-y-6">
            {isLoadingStatus ? (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-4 border-red-700 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-gray-600">Chargement...</p>
              </div>
            ) : (
              <>
                {/* Sainte-Barbe Registration Control */}
                <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Calendar className="w-6 h-6 text-red-700" />
                      <h3 className="text-xl text-gray-900">Inscriptions Sainte-Barbe</h3>
                    </div>
                    <button
                      onClick={() => handleToggleRegistration('sainte-barbe', !sainteBarbeStatus.isOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
                        sainteBarbeStatus.isOpen
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                    >
                      {sainteBarbeStatus.isOpen ? (
                        <>
                          <Unlock className="w-4 h-4" />
                          Ouvertes - Cliquer pour fermer
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          Fermées - Cliquer pour ouvrir
                        </>
                      )}
                    </button>
                  </div>
                  
                  {!sainteBarbeStatus.isOpen && (
                    <div className="mt-4">
                      <label className="block text-gray-700 mb-2">
                        Message affiché quand les inscriptions sont fermées :
                      </label>
                      <textarea
                        value={sainteBarbeStatus.closedMessage}
                        onChange={(e) => setSainteBarbeStatus({ ...sainteBarbeStatus, closedMessage: e.target.value })}
                        onBlur={(e) => handleUpdateClosedMessage('sainte-barbe', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                        rows={3}
                        placeholder="Les inscriptions sont actuellement fermées."
                      />
                      <p className="text-sm text-gray-500 mt-1">
                        Le message sera automatiquement enregistré quand vous quitterez le champ
                      </p>
                    </div>
                  )}

                  {userRole === 'admin' && (
                    <div className="mt-6 border-t border-gray-200 pt-5">
                      <h4 className="font-semibold text-gray-900">Configuration des tables</h4>
                      <p className="mt-1 text-sm text-gray-600">Choisissez le nombre de places indépendamment pour chaque table.</p>
                      <div className="mt-4 max-w-sm">
                        <label htmlFor="sainte-barbe-table-count" className="mb-1 block text-sm text-gray-700">Nombre de tables</label>
                        <div className="flex gap-2">
                          <input
                            id="sainte-barbe-table-count"
                            type="number"
                            min={1}
                            max={50}
                            step={1}
                            value={sainteBarbeTableCount}
                            onChange={(event) => {
                              const count = Math.max(1, Math.min(50, event.target.valueAsNumber || 1));
                              setSainteBarbeTableCountValue(count);
                              setSainteBarbeSeatCapacities((current) => ({
                                ...current,
                                ...Object.fromEntries(Array.from({ length: count }, (_, index) => [index + 1, current[index + 1] || 10])),
                              }));
                            }}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const count = Math.min(50, sainteBarbeTableCount + 1);
                              setSainteBarbeTableCountValue(count);
                              setSainteBarbeSeatCapacities((current) => ({ ...current, [count]: current[count] || 10 }));
                            }}
                            disabled={sainteBarbeTableCount >= 50}
                            className="shrink-0 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            + Ajouter une table
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">De 1 à 50 tables.</p>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                        {Array.from({ length: sainteBarbeTableCount }, (_, index) => {
                          const tableNumber = index + 1;
                          return (
                            <label key={tableNumber} className="rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-700">
                              <span className="mb-1 block font-medium">Table {tableNumber} · places</span>
                              <input
                                aria-label={`Nombre de places de la table ${tableNumber}`}
                                type="number"
                                min={1}
                                max={50}
                                step={1}
                                value={sainteBarbeSeatCapacities[tableNumber] || 10}
                                onChange={(event) => setSainteBarbeSeatCapacities((current) => ({
                                  ...current,
                                  [tableNumber]: event.target.valueAsNumber || 1,
                                }))}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2"
                              />
                            </label>
                          );
                        })}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleSaveSainteBarbeSettings}
                          disabled={isSavingSainteBarbeSettings}
                          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSavingSainteBarbeSettings ? 'Enregistrement…' : 'Enregistrer la configuration'}
                        </button>
                        {sainteBarbeSettingsMessage && <span role="status" className="text-sm text-green-700">{sainteBarbeSettingsMessage}</span>}
                      </div>
                    </div>
                  )}
                </div>

                {/* Noël Registration Control */}
                <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Calendar className="w-6 h-6 text-red-700" />
                      <h3 className="text-xl text-gray-900">Inscriptions Noël</h3>
                    </div>
                    <button
                      onClick={() => handleToggleRegistration('noel', !noelStatus.isOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
                        noelStatus.isOpen
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                    >
                      {noelStatus.isOpen ? (
                        <>
                          <Unlock className="w-4 h-4" />
                          Ouvertes - Cliquer pour fermer
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          Fermées - Cliquer pour ouvrir
                        </>
                      )}
                    </button>
                  </div>
                  
                  {!noelStatus.isOpen && (
                    <div className="mt-4">
                      <label className="block text-gray-700 mb-2">
                        Message affiché quand les inscriptions sont fermées :
                      </label>
                      <textarea
                        value={noelStatus.closedMessage}
                        onChange={(e) => setNoelStatus({ ...noelStatus, closedMessage: e.target.value })}
                        onBlur={(e) => handleUpdateClosedMessage('noel', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                        rows={3}
                        placeholder="Les inscriptions sont actuellement fermées."
                      />
                      <p className="text-sm text-gray-500 mt-1">
                        Le message sera automatiquement enregistré quand vous quitterez le champ
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Administration Tab Content */}
        {visitedTabs.has('administration') && (
          <div hidden={activeTab !== 'administration'} className="space-y-8">
            <HomePageEditor accessToken={accessToken} />
            <HeroEditor accessToken={accessToken} />
            <DevenirJSPEditor accessToken={accessToken} />
            <PublicPageEditor accessToken={accessToken} />
            <DocumentsEditor accessToken={accessToken} />
            <div className="border-t-4 border-red-200 pt-8">
              <h3 className="text-2xl text-gray-900 mb-4 flex items-center gap-2">
                <Trash2 className="w-6 h-6 text-red-700" />
                Réinitialisation des inscriptions annuelles
              </h3>
              <ResetRegistrations accessToken={accessToken} />
            </div>
          </div>
        )}

        {/* Noel Registrations Tab Content */}
        {visitedTabs.has('noel-registrations') && (
          <div hidden={activeTab !== 'noel-registrations'}>
            <NoelRegistrationsList accessToken={accessToken} />
          </div>
        )}

        {/* Enfants Tab Content */}
        {visitedTabs.has('enfants') && (
          <div hidden={activeTab !== 'enfants'}>
            <ListeEnfants accessToken={accessToken} userRole={userRole} />
          </div>
        )}

        {/* Users Tab Content */}
        {activeTab !== 'registrations' && activeTab !== 'administration' && activeTab !== 'noel-registrations' && activeTab !== 'enfants' && (
          <>
            {/* Create User Button */}
            <div className="mb-4 flex justify-end">
              <button
                onClick={() => setIsCreateUserModalOpen(true)}
                className="bg-red-700 hover:bg-red-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
              >
                <UserPlus className="w-5 h-5" />
                Créer un compte
              </button>
            </div>

            {isLoading ? (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-4 border-red-700 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-gray-600">Chargement...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                {activeTab === 'pending' 
                  ? 'Aucune demande d\'adhésion pour le moment'
                  : 'Aucun membre approuvé'}
              </div>
            ) : (
              <div className="space-y-3">{filteredUsers.map((user) => {
                const roleBadge = getRoleBadge(user);
                const RoleIcon = roleBadge.icon;
                const currentRole = user.role || (user.isAdmin ? 'admin' : 'membre');

                return (
                  <div
                    key={user.userId}
                    className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-gray-900">{user.name}</h3>
                          <span className={`px-2 py-0.5 rounded text-xs flex items-center gap-1 ${roleBadge.color}`}>
                            <RoleIcon className="w-3 h-3" />
                            {roleBadge.text}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-xs ${
                              user.status === 'pending'
                                ? 'bg-yellow-100 text-yellow-700'
                                : user.status === 'approved'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {user.status === 'pending' && '⏳ En attente'}
                            {user.status === 'approved' && '✓ Approuvé'}
                            {user.status === 'rejected' && '✗ Refusé'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">{user.email}</p>
                        <p className="text-xs text-gray-400">
                          Demande du {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                        </p>
                        <div className="mt-3 flex max-w-sm items-center gap-2">
                          <label
                            htmlFor={`member-function-${user.userId}`}
                            className="whitespace-nowrap text-sm text-gray-600"
                          >
                            Fonction :
                          </label>
                          <select
                            id={`member-function-${user.userId}`}
                            value={user.fonction || ''}
                            onChange={(event) => {
                              const value = event.target.value;
                              handleUpdateFunction(user.userId, isMemberFunction(value) ? value : null);
                            }}
                            className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                          >
                            <option value="">Non renseignée</option>
                            {MEMBER_FUNCTIONS.map((memberFunction) => (
                              <option key={memberFunction.value} value={memberFunction.value}>
                                {memberFunction.acronym} — {memberFunction.description}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        {activeTab === 'pending' ? (
                          // Pending users: show approve/reject buttons
                          <>
                            <button
                              onClick={() => handleUpdateStatus(user.userId, 'approved')}
                              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                            >
                              <UserCheck className="w-4 h-4" />
                              Approuver
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(user.userId, 'rejected')}
                              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                            >
                              <UserX className="w-4 h-4" />
                              Refuser
                            </button>
                            <button
                              onClick={() => handleOpenEditUser(user)}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                            >
                              <Edit className="w-4 h-4" />
                              Modifier
                            </button>
                          </>
                        ) : (
                          // All users tab: show role selector for approved users, or approve/reject buttons for pending
                          user.status === 'approved' ? (
                            <>
                              <div className="flex items-center gap-2">
                                <label className="text-sm text-gray-600 whitespace-nowrap">Rôle :</label>
                                <select
                                  value={currentRole}
                                  onChange={(e) => {
                                    const selectedRole = e.target.value as 'membre' | 'superviseur' | 'admin';
                                    console.log('Role selected from dropdown:', selectedRole, 'type:', typeof selectedRole);
                                    handleUpdateRole(user.userId, selectedRole);
                                  }}
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none text-sm"
                                >
                                  <option value="membre">Membre</option>
                                  <option value="superviseur">Superviseur</option>
                                  <option value="admin">Administrateur</option>
                                </select>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => setPasswordModalUserId(user.userId)}
                                  className="flex-1 sm:flex-none bg-orange-600 hover:bg-orange-700 text-white px-3 py-2 rounded-lg flex items-center justify-center gap-2 transition text-sm"
                                  title="Réinitialiser le mot de passe"
                                >
                                  <Key className="w-4 h-4" />
                                  <span className="sm:hidden">Mot de passe</span>
                                  <span className="hidden sm:inline">MDP</span>
                                </button>
                                <button
                                  onClick={() => handleToggleUserActivation(user.userId, user.status)}
                                  className={`flex-1 sm:flex-none ${
                                    user.status === 'approved' 
                                      ? 'bg-blue-600 hover:bg-blue-700' 
                                      : 'bg-gray-600 hover:bg-gray-700'
                                  } text-white px-3 py-2 rounded-lg flex items-center justify-center gap-2 transition text-sm`}
                                  title={user.status === 'approved' ? 'Désactiver' : 'Activer'}
                                >
                                  {user.status === 'approved' ? (
                                    <>
                                      <Lock className="w-4 h-4" />
                                      <span className="sm:hidden">Désactiver</span>
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-4 h-4" />
                                      <span className="sm:hidden">Activer</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  onClick={() => handleOpenEditUser(user)}
                                  className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg flex items-center justify-center gap-2 transition text-sm"
                                  title="Modifier les informations du compte"
                                >
                                  <Edit className="w-4 h-4" />
                                  Modifier
                                </button>
                              </div>
                            </>
                          ) : user.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => handleUpdateStatus(user.userId, 'approved')}
                                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                              >
                                <UserCheck className="w-4 h-4" />
                                Approuver
                              </button>
                              <button
                                onClick={() => handleUpdateStatus(user.userId, 'rejected')}
                                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                              >
                                <UserX className="w-4 h-4" />
                                Refuser
                              </button>
                              <button
                                onClick={() => handleOpenEditUser(user)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition"
                              >
                                <Edit className="w-4 h-4" />
                                Modifier
                              </button>
                            </>
                          ) : (
                            // Rejected/Deactivated users: show reactivate and delete buttons
                            <>
                              <button
                                onClick={() => handleToggleUserActivation(user.userId, user.status)}
                                className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg flex items-center justify-center gap-2 transition text-sm"
                                title="Réactiver ce compte"
                              >
                                <Unlock className="w-4 h-4" />
                                Réactiver
                              </button>
                              <button
                                onClick={() => handleOpenEditUser(user)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg flex items-center justify-center gap-2 transition text-sm"
                                title="Modifier les informations du compte"
                              >
                                <Edit className="w-4 h-4" />
                                Modifier
                              </button>
                            </>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            )}
          </>
        )}

        {/* Password Reset Modal */}
        {passwordModalUserId && (() => {
          const user = pendingUsers.find(u => u.userId === passwordModalUserId);
          return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Key className="w-6 h-6 text-red-700" />
                  <h3 className="text-xl text-gray-900">Réinitialiser le mot de passe</h3>
                </div>
                
                <p className="text-gray-600 mb-4">
                  Envoyer un lien sécurisé pour réinitialiser le mot de passe de <strong>{user?.name}</strong> ({user?.email}).
                </p>
                
                <div className="flex items-start gap-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-gray-900">Le mot de passe n’est jamais affiché ni transmis par le panneau admin. L’utilisateur choisira lui-même son nouveau mot de passe via Firebase.</p>
                </div>

                <div className="flex gap-2 mt-6">
                  <button
                    onClick={() => {
                      setPasswordModalUserId(null);
                    }}
                    className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg transition"
                    disabled={isSubmittingPassword}
                  >
                    Annuler
                  </button>
                  <button
                    onClick={() => handleResetPassword(passwordModalUserId)}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                    disabled={isSubmittingPassword}
                  >
                    {isSubmittingPassword ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                        Réinitialisation...
                      </>
                    ) : (
                      'Réinitialiser'
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {editUser && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <h3 className="text-xl text-gray-900">Modifier les informations du compte</h3>
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  disabled={isSavingUserInfo}
                  className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateUserInfo} className="p-6 space-y-4">
                {editUserError && (
                  <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3">
                    {editUserError}
                  </div>
                )}
                <p className="text-sm text-gray-600">
                  La modification de l’adresse e-mail met aussi à jour l’identifiant de connexion.
                </p>
                <div>
                  <label htmlFor="edit-member-name" className="block text-gray-700 mb-2">Nom complet *</label>
                  <input
                    id="edit-member-name"
                    type="text"
                    value={editUserName}
                    onChange={(event) => setEditUserName(event.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="edit-member-email" className="block text-gray-700 mb-2">Adresse e-mail *</label>
                  <input
                    id="edit-member-email"
                    type="email"
                    value={editUserEmail}
                    onChange={(event) => setEditUserEmail(event.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditUser(null)}
                    disabled={isSavingUserInfo}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingUserInfo}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    {isSavingUserInfo ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create User Modal */}
        <CreateUserModal
          isOpen={isCreateUserModalOpen}
          onClose={() => setIsCreateUserModalOpen(false)}
          accessToken={accessToken}
          onUserCreated={() => fetchPendingUsers()}
        />
      </div>
    </div>
  );
}