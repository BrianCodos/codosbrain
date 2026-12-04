import {InputControl, SelectControl, TextareaControl} from '../../form-controls.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, orderBy } from '../local-db.ts';
import { db } from '../local-db.ts';
import { Reminder, OperationType, User, Child } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Plus, CheckCircle2, Circle, Trash2, X, Calendar as CalendarIcon, Image as ImageIcon, Upload, Loader2, Clock, MessageSquare, User as UserIcon } from 'lucide-react';
import { uuidv4 } from '../local-db.ts';
import { SectionLayout } from './SectionLayout.tsx';
import { getDoc } from '../local-db.ts';

export function RemindersView({ currentUser, childId }: { currentUser: any, childId: string }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [parents, setParents] = useState<User[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [time, setTime] = useState('');
  const [comments, setComments] = useState('');
  const [responsibleParentId, setResponsibleParentId] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [viewingPhotoUrl, setViewingPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!childId) return;

    const fetchParents = async () => {
      try {
        const childSnap = await getDoc(doc(db, 'children', childId));
        if (childSnap.exists()) {
          const childData = childSnap.data() as Child;
          const parentPromises = childData.parentIds.map(pid => getDoc(doc(db, 'users', pid)));
          const parentSnaps = await Promise.all(parentPromises);
          const parentData = parentSnaps.map(snap => snap.data() as User);
          setParents(parentData);
          if (parentData.length > 0) setResponsibleParentId(parentData[0].uid);
        }
      } catch (error) {
        console.error("Error fetching parents:", error);
      }
    };
    fetchParents();

    const q = query(collection(db, `children/${childId}/reminders`), orderBy('dueDate', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newReminders: Reminder[] = [];
      snapshot.forEach(doc => {
        newReminders.push({ id: doc.id, ...doc.data() } as Reminder);
      });
      
      setReminders(newReminders);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/reminders`));

    return () => unsubscribe();
  }, [childId]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Limit size to 500KB for Firestore strings (base64 overhead)
    if (file.size > 500 * 1024) {
      console.warn('La imagen es demasiado grande. El límite es 500KB.');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        setPhotoUrl(canvas.toDataURL('image/jpeg', 0.7));
        setIsUploading(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!childId || !currentUser) return;
    
    setIsSaving(true);
    const id = uuidv4();
    try {
      await setDoc(doc(db, `children/${childId}/reminders`, id), {
        title,
        description: description || '',
        dueDate,
        time: time || '',
        comments: comments || '',
        responsibleParentId: responsibleParentId || '',
        status: 'pending',
        photoUrl: photoUrl || null,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString()
      });
      setIsAdding(false);
      setTitle(''); 
      setDescription(''); 
      setDueDate(''); 
      setTime('');
      setComments('');
      setPhotoUrl(null);
    } catch (error) {
      console.error("Error creating reminder:", error);
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/reminders`);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleStatus = async (reminder: Reminder) => {
    try {
      await setDoc(doc(db, `children/${childId}/reminders`, reminder.id!), {
        status: reminder.status === 'pending' ? 'completed' : 'pending'
      }, { merge: true, version: reminder.__localVersion });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/reminders/${reminder.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, `children/${childId}/reminders`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `children/${childId}/reminders/${id}`);
    }
  };

  return (
    <SectionLayout
      title="Recordatorios"
      subtitle="Fiestas, tareas, eventos importantes"
      headerAction={
        <Button onClick={() => setIsAdding(true)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-blue-100 active:scale-95">
          <Plus size={18} /> Nuevo Recordatorio
        </Button>
      }
      fullWidth
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reminders.length === 0 ? (
          <div className="col-span-full bg-white p-12 rounded-3xl border border-gray-200 text-center text-gray-500 flex flex-col items-center">
            <CalendarIcon size={48} className="text-gray-300 mb-4" />
            <p className="text-lg font-black tracking-tight text-gray-900 mb-1">No hay recordatorios</p>
            <p>Registra fiestas, tareas escolares, maquetas o cualquier evento importante.</p>
          </div>
        ) : (
          reminders.map(reminder => (
            <div key={reminder.id} className={cn(
              "bg-white rounded-3xl border border-gray-200 overflow-hidden hover:shadow-md transition-all flex flex-col",
              reminder.status === 'completed' && "opacity-60"
            )}>
              <div className="p-5 flex-1">
                <div className="flex justify-between items-start mb-3">
                  <Button onClick={() => toggleStatus(reminder)} className="text-blue-600 hover:text-blue-700 transition-colors shrink-0">
                    {reminder.status === 'completed' ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                  </Button>
                  <div className="flex-1 px-3 min-w-0">
                    <h3 className={cn("font-black text-gray-900 truncate", reminder.status === 'completed' && "line-through")}>
                      {reminder.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-500">
                      <div className="flex items-center gap-1">
                        <CalendarIcon size={12} />
                        <span>{reminder.dueDate}</span>
                      </div>
                      {reminder.time && (
                        <div className="flex items-center gap-1">
                          <Clock size={12} />
                          <span>{reminder.time}</span>
                        </div>
                      )}
                      {reminder.responsibleParentId && (
                        <div className="flex items-center gap-1">
                          <UserIcon size={12} />
                          <span className="font-medium text-blue-600">
                            {parents.find(p => p.uid === reminder.responsibleParentId)?.displayName || 'Cargando...'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {reminder.photoUrl && (
                      <Button 
                        onClick={() => setViewingPhotoUrl(reminder.photoUrl!)}
                        className="text-blue-500 hover:text-blue-700 p-1 transition-colors"
                        title="Ver imagen"
                      >
                        <ImageIcon size={18} />
                      </Button>
                    )}
                    <Button onClick={() => handleDelete(reminder.id!)} className="text-gray-400 hover:text-red-500 p-1 transition-colors">
                      <Trash2 size={18} />
                    </Button>
                  </div>
                </div>
                {reminder.description && (
                  <p className="text-sm text-gray-600 line-clamp-2 mt-2">{reminder.description}</p>
                )}
                {reminder.comments && (
                  <div className="mt-3 p-2 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-start gap-2">
                      <MessageSquare size={12} className="text-gray-400 mt-0.5 shrink-0" />
                      <p className="text-xs text-gray-600 italic">{reminder.comments}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-black tracking-tight text-gray-900">Nuevo Recordatorio</h3>
              <Button onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </Button>
            </div>
            
            <Form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
                <InputControl required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ej. Fiesta de cumple, Maqueta de historia" />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                <TextareaControl value={description} onChange={e => setDescription(e.target.value)} className="w-full border border-gray-300 rounded-lg p-3 h-24 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Detalles adicionales..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fecha *</label>
                  <InputControl required type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Hora</label>
                  <InputControl type="time" value={time} onChange={e => setTime(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Padre Responsable</label>
                <SelectControl
                  value={responsibleParentId} 
                  onChange={e => setResponsibleParentId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  {parents.map(parent => (
                    <option key={parent.uid} value={parent.uid}>{parent.displayName}</option>
                  ))}
                </SelectControl>
                <p className="text-xs text-gray-500 mt-1 italic">Quién llevará al niño/a a este evento.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Comentarios / Notas</label>
                <TextareaControl value={comments} onChange={e => setComments(e.target.value)} className="w-full border border-gray-300 rounded-lg p-3 h-20 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Notas adicionales para el otro padre..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Imagen / Foto</label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50 transition-colors relative h-32 flex flex-col items-center justify-center"
                >
                  {isUploading ? (
                    <Loader2 size={24} className="animate-spin text-blue-600" />
                  ) : photoUrl ? (
                    <img src={photoUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover rounded-lg" />
                  ) : (
                    <div className="flex flex-col items-center text-gray-500">
                      <Upload size={24} className="mb-1 text-gray-400" />
                      <span className="text-xs font-medium">Subir foto</span>
                    </div>
                  )}
                </div>
                <InputControl
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleImageSelect}
                />
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <Button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium">Cancelar</Button>
                <Button 
                  type="submit" 
                  disabled={isUploading || isSaving} 
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving && <Loader2 size={18} className="animate-spin" />}
                  {isSaving ? 'Creando...' : 'Crear'}
                </Button>
              </div>
            </Form>
          </div>
        </div>
      )}

      {/* Photo Viewer Modal */}
      {viewingPhotoUrl && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-60 p-4" onClick={() => setViewingPhotoUrl(null)}>
          <div className="relative max-w-4xl w-full flex items-center justify-center">
            <Button 
              onClick={() => setViewingPhotoUrl(null)}
              className="absolute -top-12 right-0 text-white hover:text-gray-300 p-2"
            >
              <X size={32} />
            </Button>
            <img 
              src={viewingPhotoUrl} 
              alt="Full size" 
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </SectionLayout>
  );
}

