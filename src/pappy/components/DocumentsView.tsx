import {InputControl, TextareaControl} from '../../form-controls.tsx';
import { PdfPreview } from '../pdf-preview.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import { TableFrame } from '../../data-table.tsx';
import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, orderBy } from '../local-db.ts';
import { db } from '../local-db.ts';
import { ChildDocument, User, OperationType } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Plus, FileText, Trash2, X, Download, Eye, Loader2, Upload } from 'lucide-react';
import { uuidv4 } from '../local-db.ts';
import { SectionLayout } from './SectionLayout.tsx';

export function DocumentsView({ currentUser, childId }: { currentUser: any, childId: string }) {
  const [documents, setDocuments] = useState<ChildDocument[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});
  const [isAdding, setIsAdding] = useState(false);

  const [viewingDoc, setViewingDoc] = useState<ChildDocument | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fileData, setFileData] = useState<string>('');
  const [fileName, setFileName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!childId) return;
    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const usersMap: Record<string, User> = {};
      snapshot.forEach(doc => {
        usersMap[doc.id] = doc.data() as User;
      });
      setUsers(usersMap);
    });

    const q = query(collection(db, `children/${childId}/documents`), orderBy('uploadedAt', 'desc'));
    const unsubscribeDocs = onSnapshot(q, (snapshot) => {
      const newDocs: ChildDocument[] = [];
      snapshot.forEach(doc => {
        newDocs.push({ id: doc.id, ...doc.data() } as ChildDocument);
      });
      setDocuments(newDocs);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/documents`));

    return () => {
      unsubscribeUsers();
      unsubscribeDocs();
    };
  }, [childId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 800 * 1024) {
      alert('El archivo es demasiado grande. El límite es 800KB por archivo.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setFileName(file.name);
    setIsUploading(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      setFileData(event.target?.result as string);
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileData) {
      alert('Por favor, selecciona un archivo.');
      return;
    }

    const id = uuidv4();
    try {
      await setDoc(doc(db, `children/${childId}/documents`, id), {
        title,
        description,
        url: fileData,
        uploadedBy: currentUser.uid,
        uploadedAt: new Date().toISOString()
      });
      setIsAdding(false);
      setTitle(''); setDescription(''); setFileData(''); setFileName('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/documents`);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('¿Archivar este documento?')) {
      try {
        await deleteDoc(doc(db, `children/${childId}/documents`, id));
        if (viewingDoc?.id === id) setViewingDoc(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `children/${childId}/documents/${id}`);
      }
    }
  };

  return (
    <SectionLayout
      title="Documentación del Niño"
      subtitle="Registro civil, pasaporte, documentos importantes"
      headerAction={
        <Button onClick={() => setIsAdding(true)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-blue-100 active:scale-95">
          <Plus size={18} /> Subir Documento
        </Button>
      }
      fullWidth
    >
      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <TableFrame label="Documentos de Pappy" columnKeys={['title', 'description', 'tools']} minWidth={650}>
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-4 text-xs font-black text-gray-400 uppercase tracking-widest">Nombre del Documento</th>
                <th className="px-6 py-4 text-xs font-black text-gray-400 uppercase tracking-widest">Observaciones</th>
                <th className="px-6 py-4 text-xs font-black text-gray-400 uppercase tracking-widest text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-20 text-center text-gray-500">
                    <div className="flex flex-col items-center">
                      <FileText size={48} className="text-gray-200 mb-4" />
                      <p className="text-lg font-bold text-gray-900 mb-1">No hay documentos cargados</p>
                      <p className="text-sm">Sube el registro civil, pasaporte, o cualquier otro documento importante.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                documents.map(doc => (
                  <tr key={doc.id} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-50 p-2 rounded-lg text-blue-600 shrink-0">
                          <FileText size={20} />
                        </div>
                        <div>
                          <p className="font-bold text-gray-900">{doc.title}</p>
                          <p className="text-xs text-gray-400 font-medium uppercase tracking-tighter">
                            {new Date(doc.uploadedAt).toLocaleDateString('es-CO')} • {users[doc.uploadedBy]?.displayName?.split(' ')[0]}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-600 line-clamp-1 max-w-xs">{doc.description || '-'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          onClick={() => setViewingDoc(doc)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-600 hover:text-white transition-all"
                        >
                          Ver
                        </Button>
                        <a
                          href={doc.url}
                          download={doc.title}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-600 rounded-lg text-xs font-bold hover:bg-green-600 hover:text-white transition-all"
                        >
                          Descargar
                        </a>
                        <Button
                          onClick={() => handleDelete(doc.id!)}
                          className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title="Archivar"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </TableFrame>
        </div>
      </div>

      {/* View Modal */}
      {viewingDoc && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-center justify-center p-4 md:p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl h-full flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <FileText size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{viewingDoc.title}</h3>
                  <p className="text-xs text-gray-500">Visualización de documento</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={viewingDoc.url}
                  download={viewingDoc.title}
                  className="hidden md:flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all"
                >
                  Descargar
                </a>
                <Button
                  onClick={() => setViewingDoc(null)}
                  className="p-2 hover:bg-gray-200 text-gray-500 rounded-full transition-colors"
                >
                  <X size={24} />
                </Button>
              </div>
            </div>

            <div className="flex-1 bg-gray-100 p-4 md:p-4 flex items-center justify-center overflow-auto">
              {viewingDoc.url.startsWith('data:application/pdf') ? (
                <PdfPreview url={viewingDoc.url} title={viewingDoc.title}/>
              ) : (
                <img
                  src={viewingDoc.url}
                  alt={viewingDoc.title}
                  className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-4 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-2xl font-black tracking-tight text-gray-900">Subir Documento</h3>
              <Button
                onClick={() => setIsAdding(false)}
                className="p-2 hover:bg-gray-100 text-gray-400 rounded-full transition-colors"
              >
                <X size={24} />
              </Button>
            </div>

            <Form onSubmit={handleCreate} className="space-y-6">
              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Título del Documento *</label>
                <InputControl required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full border border-gray-100 bg-gray-50 rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all" placeholder="Ej. Registro Civil, Pasaporte" />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Observaciones</label>
                <TextareaControl value={description} onChange={e => setDescription(e.target.value)} className="w-full border border-gray-100 bg-gray-50 rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none h-24" placeholder="Notas adicionales sobre el documento..." />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">Archivo *</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-200 bg-gray-50 rounded-2xl p-4 text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-all group"
                >
                  {isUploading ? (
                    <div className="text-blue-600 font-bold animate-pulse">Procesando archivo...</div>
                  ) : fileName ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center">
                        <FileText size={24} />
                      </div>
                      <p className="text-sm font-bold text-gray-900 truncate max-w-full px-4">{fileName}</p>
                      <span className="text-xs text-green-600 font-black uppercase tracking-widest">Archivo Listo</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-gray-400 group-hover:text-blue-500 transition-colors">
                      <Upload size={32} className="mb-3" />
                      <span className="font-bold text-sm">Seleccionar Archivo</span>
                      <span className="text-xs mt-1 font-medium opacity-60">PDF o Imagen (Máx 800KB)</span>
                    </div>
                  )}
                </div>
                <InputControl
                  required={!fileData}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
              </div>

              <div className="pt-4 flex gap-3">
                <Button type="button" onClick={() => setIsAdding(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-colors">Cancelar</Button>
                <Button type="submit" disabled={isUploading || !fileData} className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95">Subir</Button>
              </div>
            </Form>
          </div>
        </div>
      )}
    </SectionLayout>
  );
}

