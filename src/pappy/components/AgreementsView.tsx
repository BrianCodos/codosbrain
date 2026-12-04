import {InputControl, TextareaControl} from '../../form-controls.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, orderBy, limit } from '../local-db.ts';
import { db } from '../local-db.ts';
import { Agreement, User, OperationType } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Plus, CheckCircle2, Clock, FileSignature, X, MessageSquarePlus } from 'lucide-react';
import { uuidv4 } from '../local-db.ts';
import { SectionLayout } from './SectionLayout.tsx';

export function AgreementsView({ currentUser, childId, parentIds }: { currentUser: any, childId: string, parentIds: string[] }) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});
  const [isAdding, setIsAdding] = useState(false);
  const [selectedAgreement, setSelectedAgreement] = useState<Agreement | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [annexText, setAnnexText] = useState('');

  useEffect(() => {
    if (!childId) return;
    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const usersMap: Record<string, User> = {};
      snapshot.forEach(doc => {
        if (parentIds.includes(doc.id)) {
          usersMap[doc.id] = doc.data() as User;
        }
      });
      setUsers(usersMap);
    });

    const q = query(
      collection(db, `children/${childId}/agreements`), 
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribeAgreements = onSnapshot(q, (snapshot) => {
      const newAgreements: Agreement[] = [];
      snapshot.forEach(doc => {
        newAgreements.push({ id: doc.id, ...doc.data() } as Agreement);
      });
      setAgreements(newAgreements);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/agreements`));

    return () => {
      unsubscribeUsers();
      unsubscribeAgreements();
    };
  }, [childId, parentIds]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = uuidv4();
    try {
      await setDoc(doc(db, `children/${childId}/agreements`, id), {
        title,
        content,
        proposedBy: currentUser.uid,
        status: 'pending',
        acceptedBy: [currentUser.uid],
        deletionRequestedBy: [],
        annexes: [],
        createdAt: new Date().toISOString()
      });
      setIsAdding(false);
      setTitle(''); setContent('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/agreements`);
    }
  };

  const handleAccept = async (id: string) => {
    if (window.confirm('¿Estás seguro de aceptar este acuerdo? Una vez aceptado no podrá ser modificado.')) {
      try {
        const agreement = agreements.find(a => a.id === id);
        if (!agreement) return;
        
        const newAcceptedBy = [...(agreement.acceptedBy || []), currentUser.uid];
        
        await setDoc(doc(db, `children/${childId}/agreements`, id), {
          status: parentIds.every(pid=>newAcceptedBy.includes(pid)) ? 'accepted' : 'pending',
          acceptedBy: newAcceptedBy,
          acceptedAt: new Date().toISOString()
        }, { merge: true, version: agreement.__localVersion });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/agreements/${id}`);
      }
    }
  };

  const handleAddAnnex = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgreement?.id || !annexText.trim()) return;
    
    try {
      const newAnnex = {
        text: annexText,
        addedBy: currentUser.uid,
        addedAt: new Date().toISOString()
      };
      
      await setDoc(doc(db, `children/${childId}/agreements`, selectedAgreement.id), {
        annexes: [...(selectedAgreement.annexes || []), newAnnex]
      }, { merge: true, version: selectedAgreement.__localVersion });
      
      setAnnexText('');

    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/agreements/${selectedAgreement.id}`);
    }
  };

  const handleDelete = async (id: string, proposedBy: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const agreement = agreements.find(a => a.id === id);
    if (!agreement) return;

    if (agreement.status === 'pending' && proposedBy === currentUser.uid) {
      if (window.confirm('¿Archivar esta propuesta de acuerdo?')) {
        try {
          await deleteDoc(doc(db, `children/${childId}/agreements`, id));
          if (selectedAgreement?.id === id) setSelectedAgreement(null);
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `children/${childId}/agreements/${id}`);
        }
      }
      return;
    }

    if (window.confirm('¿Solicitar archivo de este acuerdo? Se archivará cuando el otro padre también lo solicite.')) {
      try {
        const requestedBy = agreement.deletionRequestedBy || [];
        if (!requestedBy.includes(currentUser.uid)) {
          const newRequestedBy = [...requestedBy, currentUser.uid];
          if (parentIds.every(pid=>newRequestedBy.includes(pid))) {
            await deleteDoc(doc(db, `children/${childId}/agreements`, id));
            if (selectedAgreement?.id === id) setSelectedAgreement(null);
          } else {
            await setDoc(doc(db, `children/${childId}/agreements`, id), {
              deletionRequestedBy: newRequestedBy
            }, { merge: true, version: agreement.__localVersion });
            alert('Solicitud de archivo enviada. Se archivará cuando el otro padre acepte.');
          }
        } else {
          alert('Ya has solicitado la archivo de este acuerdo.');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/agreements/${id}`);
      }
    }
  };

  useEffect(()=>{setSelectedAgreement(current=>current?agreements.find(a=>a.id===current.id)??null:null);},[agreements]);

  // --- Detail Panel ---
  const detailPanel = selectedAgreement ? (
    <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm flex flex-col h-full">
      <div className="p-4 border-b border-gray-100 bg-gray-50/50">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xl font-black tracking-tight text-gray-900">{selectedAgreement.title}</h3>
          {selectedAgreement.status === 'pending' && !selectedAgreement.acceptedBy?.includes(currentUser.uid) && (
            <Button onClick={() => handleAccept(selectedAgreement.id!)} className="bg-green-600 text-white px-4 py-2 rounded-xl hover:bg-green-700 font-bold flex items-center gap-2 text-sm">
              <CheckCircle2 size={16} /> Aceptar
            </Button>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1"><FileSignature size={14} /> {users[selectedAgreement.proposedBy]?.displayName}</span>
          <span>•</span>
          <span>{new Date(selectedAgreement.createdAt!).toLocaleDateString('es-CO')}</span>
        </div>
      </div>
      <div className="p-4 flex-1 overflow-auto">
        <div className="prose max-w-none text-gray-800 whitespace-pre-wrap text-sm mb-6">{selectedAgreement.content}</div>
        {selectedAgreement.status === 'accepted' && (
          <div className="border-t border-gray-100 pt-4">
            <h4 className="text-sm font-black tracking-tight text-gray-900 mb-3 flex items-center gap-2"><MessageSquarePlus size={16} className="text-blue-600" />Anexos</h4>
            <div className="space-y-3 mb-4">
              {selectedAgreement.annexes?.map((annex, idx) => (
                <div key={idx} className="bg-blue-50 border border-blue-100 rounded-xl p-3">
                  <div className="flex justify-between items-center mb-1 text-xs text-gray-500">
                    <span className="font-medium text-blue-700">{users[annex.addedBy]?.displayName}</span>
                    <span>{new Date(annex.addedAt).toLocaleDateString('es-CO')}</span>
                  </div>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{annex.text}</p>
                </div>
              ))}
              {(!selectedAgreement.annexes || selectedAgreement.annexes.length === 0) && (
                <p className="text-xs text-gray-400 italic">Sin anexos aún.</p>
              )}
            </div>
            <Form onSubmit={handleAddAnnex} className="bg-gray-50 p-4 rounded-xl border border-gray-100">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Agregar anexo</label>
              <TextareaControl required value={annexText} onChange={(e) => setAnnexText(e.target.value)}
                className="w-full border border-gray-200 rounded-xl p-3 h-20 focus:ring-2 focus:ring-blue-500 outline-none resize-none text-sm mb-2" placeholder="Modificaciones o adiciones..." />
              <div className="flex justify-end">
                <Button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 font-bold text-sm">Guardar</Button>
              </div>
            </Form>
          </div>
        )}
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-3xl border border-dashed border-gray-200 flex items-center justify-center text-center p-10 h-64">
      <p className="text-sm text-gray-400 font-medium">Selecciona un acuerdo para ver detalles</p>
    </div>
  );

  return (
    <SectionLayout
      title="Acuerdos"
      subtitle="Acuerdos entre padres"
      headerAction={
        <Button onClick={() => setIsAdding(true)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-blue-100 active:scale-95">
          <Plus size={18} /> Proponer Acuerdo
        </Button>
      }
      detailPanel={detailPanel}
    >
      {/* Agreements List */}
      <div className="space-y-3">
        {agreements.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-dashed border-gray-200 text-center">
            <FileSignature size={32} className="mx-auto mb-3 text-gray-300" />
            <p className="text-sm font-bold text-gray-900 mb-1">No hay acuerdos</p>
            <p className="text-xs text-gray-500">Propón el primero para comenzar.</p>
          </div>
        ) : (
          agreements.map(agreement => {
            const isDeletionRequestedByMe = agreement.deletionRequestedBy?.includes(currentUser.uid);
            const isDeletionRequestedByOther = agreement.deletionRequestedBy?.length === 1 && !isDeletionRequestedByMe;

            return (
              <div
                key={agreement.id}
                onClick={() => setSelectedAgreement(agreement)}
                className={cn(
                  "bg-white p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-md",
                  selectedAgreement?.id === agreement.id ? "border-blue-300 ring-2 ring-blue-100" : "border-gray-100"
                )}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-gray-900 text-sm line-clamp-2 pr-4">{agreement.title}</h3>
                  <Button onClick={(e) => handleDelete(agreement.id!, agreement.proposedBy, e)} className="text-gray-400 hover:text-red-500 shrink-0">
                    <X size={14} />
                  </Button>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-1.5 text-xs">
                    {agreement.status === 'accepted' ? (
                      <span className="flex items-center gap-1 text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded">
                        <CheckCircle2 size={12} /> Aceptado
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-orange-600 font-medium bg-orange-50 px-2 py-0.5 rounded">
                        <Clock size={12} /> Pendiente
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    {users[agreement.proposedBy]?.displayName?.split(' ')[0]}
                  </div>
                </div>
                {isDeletionRequestedByOther && (
                  <div className="mt-2 text-xs bg-red-50 text-red-600 p-2 rounded-lg border border-red-100">
                    ⚠️ El otro padre solicitó archivar. Confirma con la X.
                  </div>
                )}
                {isDeletionRequestedByMe && (
                  <div className="mt-2 text-xs bg-gray-50 text-gray-500 p-2 rounded-lg border border-gray-100">
                    ⏳ Esperando confirmación de archivo.
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-2xl w-full p-4">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-black tracking-tight text-gray-900">Proponer Nuevo Acuerdo</h3>
              <Button onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-gray-600"><X size={24} /></Button>
            </div>
            <Form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título del Acuerdo *</label>
                <InputControl required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ej. Reglas de vacaciones" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Contenido *</label>
                <TextareaControl required value={content} onChange={e => setContent(e.target.value)} className="w-full border border-gray-300 rounded-lg p-3 h-48 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Detalla los puntos del acuerdo..." />
              </div>
              <div className="bg-blue-50 text-blue-700 p-3 rounded-lg text-sm">
                <strong>Nota:</strong> Quedará en estado "Pendiente" hasta que el otro padre lo acepte.
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <Button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium">Cancelar</Button>
                <Button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">Proponer</Button>
              </div>
            </Form>
          </div>
        </div>
      )}
    </SectionLayout>
  );
}

