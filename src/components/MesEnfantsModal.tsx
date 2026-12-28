import React, { useState, useEffect, useRef } from 'react';
import { Baby, Plus, Edit, Trash2, Save, X } from 'lucide-react';
import { getApprovedFirefighters, getMyChildren, saveMyChild, deleteMyChild } from '../utils/firebase/siteData';

interface Child {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  nom: string;
  prenom: string;
  dateNaissance: string;
  age: number;
  parentUserId?: string;
  parentName?: string;
  secondParentUserId?: string;
  secondParentName?: string;
  createdAt: string;
  updatedAt: string;
}

interface User {
  userId: string;
  email: string;
  name: string;
}

interface MesEnfantsModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken: string;
  user: { id: string; email: string; name?: string };
}

export function MesEnfantsModal({ isOpen, onClose, accessToken, user }: MesEnfantsModalProps) {
  const [children, setChildren] = useState<Child[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Form state
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [hasSecondParent, setHasSecondParent] = useState(false);
  const [secondParentUserId, setSecondParentUserId] = useState('');
  const hasLoadedOnce = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (!hasLoadedOnce.current) setIsLoading(true);
      Promise.all([fetchChildren(), fetchUsers()]).finally(() => {
        setIsLoading(false);
        hasLoadedOnce.current = true;
      });
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    try {
      const members = await getApprovedFirefighters();
      setUsers(members.map((member) => ({
        userId: member.userId,
        email: member.email,
        name: member.name,
      })));
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchChildren = async () => {
    try {
      if (!hasLoadedOnce.current) setIsLoading(true);
      setError(null);
      setChildren(await getMyChildren());
    } catch (error) {
      console.error('Error fetching children:', error);
      setError(error instanceof Error ? error.message : 'Erreur de chargement');
    } finally {
      if (!hasLoadedOnce.current) setIsLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!nom.trim() || !prenom.trim() || !dateNaissance) {
      setError('Veuillez remplir tous les champs correctement');
      return;
    }
    if (hasSecondParent && !secondParentUserId) {
      setError('Veuillez sélectionner le second parent pompier.');
      return;
    }

    try {
      setError(null);
      await saveMyChild({
        nom, prenom, dateNaissance,
        secondParentUserId: hasSecondParent ? secondParentUserId : undefined,
      });

      // Reset form and refresh list
      setNom('');
      setPrenom('');
      setDateNaissance('');
      setHasSecondParent(false);
      setSecondParentUserId('');
      setShowAddForm(false);
      await fetchChildren();
    } catch (error) {
      console.error('Error adding child:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de l\'ajout');
    }
  };

  const handleUpdate = async (childId: string) => {
    if (!nom.trim() || !prenom.trim() || !dateNaissance) {
      setError('Veuillez remplir tous les champs correctement');
      return;
    }
    if (hasSecondParent && !secondParentUserId) {
      setError('Veuillez sélectionner le second parent pompier.');
      return;
    }

    try {
      setError(null);
      await saveMyChild({
        nom, prenom, dateNaissance,
        secondParentUserId: hasSecondParent ? secondParentUserId : undefined,
      }, childId);

      // Reset form and refresh list
      setNom('');
      setPrenom('');
      setDateNaissance('');
      setHasSecondParent(false);
      setSecondParentUserId('');
      setEditingId(null);
      await fetchChildren();
    } catch (error) {
      console.error('Error updating child:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de la modification');
    }
  };

  const handleDelete = async (childId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet enfant ?')) {
      return;
    }

    try {
      setError(null);
      await deleteMyChild(childId);
      await fetchChildren();
    } catch (error) {
      console.error('Error deleting child:', error);
      setError(error instanceof Error ? error.message : 'Erreur lors de la suppression');
    }
  };

  const startEdit = (child: Child) => {
    setEditingId(child.id);
    setNom(child.nom);
    setPrenom(child.prenom);
    setDateNaissance(child.dateNaissance);
    const secondParentId = child.secondParentUserId || (child.parentUserId && child.parentUserId !== child.userId ? child.parentUserId : '');
    setSecondParentUserId(secondParentId);
    setHasSecondParent(Boolean(secondParentId));
    setShowAddForm(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setNom('');
    setPrenom('');
    setDateNaissance('');
    setHasSecondParent(false);
    setSecondParentUserId('');
  };

  const startAdd = () => {
    setShowAddForm(true);
    setEditingId(null);
    setNom('');
    setPrenom('');
    setDateNaissance('');
    setHasSecondParent(false);
    setSecondParentUserId('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Baby className="w-8 h-8 text-red-700" />
            <div>
              <h2 className="text-3xl text-gray-900">Mes Enfants</h2>
              <p className="text-sm text-gray-600 mt-1">Bienvenue {user.name || user.email} !</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {/* Add Button */}
          {!showAddForm && !editingId && (
            <div className="mb-6">
              <button
                onClick={startAdd}
                className="bg-red-700 hover:bg-red-800 text-white px-6 py-3 rounded-lg flex items-center gap-2 transition"
              >
                <Plus className="w-5 h-5" />
                Ajouter un enfant
              </button>
            </div>
          )}

          {/* Add/Edit Form */}
          {(showAddForm || editingId) && (
            <div className="bg-gray-50 rounded-lg p-6 mb-6 border-2 border-red-700">
              <h3 className="text-xl text-gray-900 mb-4">
                {editingId ? 'Modifier un enfant' : 'Ajouter un enfant'}
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-gray-700 mb-2">
                    Nom *
                  </label>
                  <input
                    type="text"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                    placeholder="Nom de famille"
                  />
                </div>
                
                <div>
                  <label className="block text-gray-700 mb-2">
                    Prénom *
                  </label>
                  <input
                    type="text"
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                    placeholder="Prénom"
                  />
                </div>
                
                <div>
                  <label className="block text-gray-700 mb-2">
                    Date de naissance *
                  </label>
                  <input
                    type="date"
                    value={dateNaissance}
                    onChange={(e) => setDateNaissance(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                  />
                </div>

              </div>

              <div className="mb-4 rounded-lg border border-gray-200 bg-white p-4">
                <p className="text-sm text-gray-600">Parent principal</p>
                <p className="text-gray-900">{user.name || user.email} (compte connecté)</p>
              </div>

              <label className="mb-4 flex items-center gap-3 text-gray-700">
                <input
                  type="checkbox"
                  checked={hasSecondParent}
                  onChange={(e) => {
                    setHasSecondParent(e.target.checked);
                    if (!e.target.checked) setSecondParentUserId('');
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-red-700 focus:ring-red-700"
                />
                Le deuxième parent est aussi pompier
              </label>

              {hasSecondParent && (
                <div className="mb-4">
                  <label className="block text-gray-700 mb-2">
                    Deuxième parent pompier *
                  </label>
                  <select
                    value={secondParentUserId}
                    onChange={(e) => setSecondParentUserId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-700 focus:border-transparent outline-none"
                    required
                  >
                    <option value="">Sélectionnez un pompier</option>
                    {users.filter((member) => member.userId !== user.id).map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.name} ({member.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => editingId ? handleUpdate(editingId) : handleAdd()}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg flex items-center gap-2 transition"
                >
                  <Save className="w-4 h-4" />
                  {editingId ? 'Enregistrer' : 'Ajouter'}
                </button>
                
                <button
                  onClick={() => {
                    setShowAddForm(false);
                    cancelEdit();
                  }}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 transition"
                >
                  <X className="w-4 h-4" />
                  Annuler
                </button>
              </div>
            </div>
          )}

          {/* Children List */}
          {isLoading ? (
            <div aria-live="polite" className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center text-sm text-gray-500">
              La liste de vos enfants apparaîtra ici.
            </div>
          ) : children.length === 0 ? (
            <div className="bg-gray-50 rounded-lg p-12 text-center">
              <Baby className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 text-lg">
                Aucun enfant déclaré pour le moment.
              </p>
              <p className="text-gray-500 mt-2">
                Cliquez sur "Ajouter un enfant" pour commencer.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                      Nom
                    </th>
                    <th className="px-6 py-3 text-left text-xs text-gray-500 uppercase tracking-wider">
                      Prénom
                    </th>
                    <th className="px-6 py-3 text-center text-xs text-gray-500 uppercase tracking-wider">
                      Âge
                    </th>
                    <th className="px-6 py-3 text-center text-xs text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {children.map((child) => (
                    <tr key={child.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{child.nom}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{child.prenom}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm ${
                          child.age < 14 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {child.age} ans
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => startEdit(child)}
                            className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded transition"
                            title="Modifier"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(child.id)}
                            className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded transition"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Info Box */}
          <div className="mt-8 bg-blue-50 border-l-4 border-blue-500 p-6 rounded-r-lg">
            <h3 className="text-lg text-blue-900 mb-2">
              Pourquoi déclarer mes enfants ?
            </h3>
            <ul className="space-y-2 text-blue-800 text-sm">
              <li>✅ Facilite l'organisation des événements (Arbre de Noël, etc.)</li>
              <li>✅ Permet de prévoir les cadeaux adaptés à l'âge</li>
              <li>✅ Aide à estimer le nombre de participants</li>
              <li>✅ Les superviseurs peuvent mieux planifier les activités</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
