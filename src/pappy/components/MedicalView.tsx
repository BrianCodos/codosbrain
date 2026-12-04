import {InputControl, SelectControl, TextareaControl} from '../../form-controls.tsx';
import { PdfPreview } from '../pdf-preview.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, orderBy, limit } from '../local-db.ts';
import { db } from '../local-db.ts';
import { Appointment, User, OperationType, Medication, MedicalExam } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Plus, Calendar, Clock, MapPin, User as UserIcon, FileText, Pill, Image as ImageIcon, Trash2, X, ChevronDown, ChevronUp, Info, Loader2, Stethoscope, Eye, LayoutGrid, ClipboardCheck, Activity, Search, Download, FileUp, Files } from 'lucide-react';
import { uuidv4 } from '../local-db.ts';
import { SectionLayout } from './SectionLayout.tsx';

// Extended type for appointments that store medications and photos inline
interface AppointmentWithDetails extends Appointment {
  medications?: Medication[];
}

export function MedicalView({ currentUser, childId, parentIds }: { currentUser: any, childId: string, parentIds:string[] }) {
  const [appointments, setAppointments] = useState<AppointmentWithDetails[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});
  const [activeMedicalTab, setActiveMedicalTab] = useState<'appointments' | 'exams'>('appointments');
  const [exams, setExams] = useState<MedicalExam[]>([]);
  const [isAddingApp, setIsAddingApp] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<{url: string, title: string} | null>(null);
  const [isAddingMed, setIsAddingMed] = useState(false);
  const [isCreatingMed, setIsCreatingMed] = useState(false);
  const [selectedApp, setSelectedApp] = useState<AppointmentWithDetails | null>(null);
  const [selectedExam, setSelectedExam] = useState<MedicalExam | null>(null);
  const [isAddingExam, setIsAddingExam] = useState(false);
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [expandedMedication, setExpandedMedication] = useState<string | null>(null);
  const [isResponsibleMenuOpen, setIsResponsibleMenuOpen] = useState(false);

  // Appointment Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [icon, setIcon] = useState('Stethoscope');
  const [responsibleId, setResponsibleId] = useState(currentUser.uid);

  // Exam Form state
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examClinic, setExamClinic] = useState('');
  const [examNotes, setExamNotes] = useState('');
  const [examFiles, setExamFiles] = useState<{url: string, name: string, type: string}[]>([]);
  const [sourceAppointment, setSourceAppointment] = useState<{id: string, title: string} | null>(null);

  const APPOINTMENT_ICONS = [
    { name: 'Stethoscope', icon: Stethoscope },
    { name: 'Pills', icon: Pill },
    { name: 'Calendar', icon: Calendar },
    { name: 'FileText', icon: FileText },
    { name: 'User', icon: UserIcon },
    { name: 'Info', icon: Info },
  ];

  // Medication Form state
  const [medName, setMedName] = useState('');
  const [medFrequency, setMedFrequency] = useState('');
  const [medEndDate, setMedEndDate] = useState('');
  const [medRecommendations, setMedRecommendations] = useState('');

  // Detail edit state
  const [doctorNotes, setDoctorNotes] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const examFileInputRef = useRef<HTMLInputElement>(null);

  // Load users, appointments and exams
  useEffect(() => {
    if (!childId) return;
    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const usersMap: Record<string, User> = {};
      snapshot.forEach(doc => {
        if(parentIds.includes(doc.id))usersMap[doc.id] = doc.data() as User;
      });
      setUsers(usersMap);
    });

    const qApps = query(
      collection(db, `children/${childId}/appointments`),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribeApps = onSnapshot(qApps, (snapshot) => {
      const newApps: AppointmentWithDetails[] = [];
      snapshot.forEach(doc => {
        newApps.push({ id: doc.id, ...doc.data() } as AppointmentWithDetails);
      });
      setAppointments(newApps);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/appointments`));

    const qExams = query(
      collection(db, `children/${childId}/exams`),
      orderBy('date', 'desc'),
      limit(50)
    );
    const unsubscribeExams = onSnapshot(qExams, (snapshot) => {
      const newExams: MedicalExam[] = [];
      snapshot.forEach(doc => {
        newExams.push({ id: doc.id, ...doc.data() } as MedicalExam);
      });
      setExams(newExams);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/exams`));

    return () => {
      unsubscribeUsers();
      unsubscribeApps();
      unsubscribeExams();
    };
  }, [childId]);

  // Keep selectedApp in sync with live data
  useEffect(() => {
    if (selectedApp && doctorNotes === (selectedApp.doctorNotes || '')) {
      const updated = appointments.find(a => a.id === selectedApp.id);
      if (updated) {
        setSelectedApp(updated);
        setDoctorNotes(updated.doctorNotes || '');
      }
    }
  }, [appointments]);

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = uuidv4();
    try {
      await setDoc(doc(db, `children/${childId}/appointments`, id), {
        title,
        description: description || '',
        date,
        time: time || '',
        location: location || '',
        responsibleId,
        icon,
        medications: [],
        photoUrls: [],
        doctorNotes: '',
        createdAt: new Date().toISOString()
      });
      setIsAddingApp(false);
      setTitle(''); setDescription(''); setDate(''); setTime(''); setLocation(''); setIcon('Stethoscope');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/appointments`);
    }
  };

  // Medications are stored as an array inside the appointment document
  const handleCreateMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp?.id || isCreatingMed) return;

    setIsCreatingMed(true);
    try {
      const newMed: Medication = {
        id: uuidv4(),
        name: medName,
        frequency: medFrequency,
        endDate: medEndDate,
        recommendations: medRecommendations || '',
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString()
      };
      const currentMeds = selectedApp.medications || [];
      await setDoc(doc(db, `children/${childId}/appointments`, selectedApp.id), {
        medications: [...currentMeds, newMed]
      }, { merge: true, version: selectedApp.__localVersion });
      setIsAddingMed(false);
      setMedName(''); setMedFrequency(''); setMedEndDate(''); setMedRecommendations('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
    } finally {
      setIsCreatingMed(false);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = uuidv4();
    setIsCreatingExam(true);
    try {
      await setDoc(doc(db, `children/${childId}/exams`, id), {
        title: examTitle,
        date: examDate,
        time: examTime || '',
        clinic: examClinic || '',
        notes: examNotes || '',
        files: examFiles,
        status: 'pending',
        appointmentId: sourceAppointment?.id || null,
        appointmentTitle: sourceAppointment?.title || null,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString()
      });
      setIsAddingExam(false);
      setExamTitle(''); setExamDate(''); setExamTime(''); setExamClinic(''); setExamNotes(''); setExamFiles([]); setSourceAppointment(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/exams`);
    } finally {
      setIsCreatingExam(false);
    }
  };

  const handleDeleteExam = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('¿Archivar este examen?')) {
      try {
        await deleteDoc(doc(db, `children/${childId}/exams`, id));
        if (selectedExam?.id === id) setSelectedExam(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `children/${childId}/exams/${id}`);
      }
    }
  };

  const handleExamFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const newFile = {
        url: base64,
        name: file.name,
        type: file.type
      };

      if (file.type === 'application/pdf') {
        // Just add the PDF, no processing
        setExamFiles(prev => [...prev, newFile]);
      } else if (file.type.startsWith('image/')) {
        // Process image to shrink it (reusing logic)
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_SIZE = 800;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; }
          } else {
            if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
          setExamFiles(prev => [...prev, { ...newFile, url: compressedBase64, type: 'image/jpeg' }]);
        };
        img.src = base64;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAppointment = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('¿Archivar esta cita?')) {
      try {
        await deleteDoc(doc(db, `children/${childId}/appointments`, id));
        if (selectedApp?.id === id) setSelectedApp(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `children/${childId}/appointments/${id}`);
      }
    }
  };

  const handleDeleteMedication = async (medId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedApp?.id) return;

    if (window.confirm('¿Archivar este medicamento?')) {
      try {
        const currentMeds = selectedApp.medications || [];
        const updatedMeds = currentMeds.filter(m => m.id !== medId);
        await setDoc(doc(db, `children/${childId}/appointments`, selectedApp.id), {
          medications: updatedMeds
        }, { merge: true, version: selectedApp.__localVersion });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
      }
    }
  };

  const handleUpdateNotes = async () => {
    if (!selectedApp?.id) return;
    try {
      await setDoc(doc(db, `children/${childId}/appointments`, selectedApp.id), {
        doctorNotes
      }, { merge: true, version: selectedApp.__localVersion });
      alert('Notas guardadas');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
    }
  };

  const handleUpdateResponsible = async (newId: string) => {
    if (!selectedApp || !newId) return;
    try {
      const appRef = doc(db, `children/${childId}/appointments`, selectedApp.id!);
      await setDoc(appRef, { responsibleId: newId }, { merge: true, version: selectedApp.__localVersion });
      setSelectedApp({ ...selectedApp, responsibleId: newId });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedApp?.id) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);

        try {
          const currentPhotos = selectedApp.photoUrls || [];
          await setDoc(doc(db, `children/${childId}/appointments`, selectedApp.id!), {
            photoUrls: [...currentPhotos, dataUrl]
          }, { merge: true, version: selectedApp.__localVersion });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = async (index: number) => {
    if (!selectedApp?.id || !selectedApp.photoUrls) return;
    if (window.confirm('¿Archivar esta foto?')) {
      const newPhotos = [...selectedApp.photoUrls];
      newPhotos.splice(index, 1);
      try {
        await setDoc(doc(db, `children/${childId}/appointments`, selectedApp.id), {
          photoUrls: newPhotos
        }, { merge: true, version: selectedApp.__localVersion });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `children/${childId}/appointments/${selectedApp.id}`);
      }
    }
  };

  // Get medications from the selected appointment document
  const medications = selectedApp?.medications || [];

  // --- Detail Panel (Exams) ---
  const examDetailPanel = selectedExam ? (
    <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm h-full flex flex-col">
      <div className="p-4 border-b border-gray-50 bg-linear-to-br from-white to-red-50/30">
        <div className="flex justify-between items-start gap-4 mb-4">
          <div className="flex-1">
            <h3 className="text-xl font-black text-gray-900 mb-1 leading-tight">{selectedExam.title}</h3>
            {selectedExam.appointmentTitle && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-lg w-fit mb-2">
                <Stethoscope size={12} /> Solicitado en: {selectedExam.appointmentTitle}
              </div>
            )}
            <p className="text-sm text-gray-500 font-medium">{selectedExam.clinic || 'Clínica no especificada'}</p>
          </div>
          <div className="bg-red-600 text-white px-3 py-1.5 rounded-xl text-center font-bold shadow-lg shadow-red-200 shrink-0">
            <span className="block text-lg leading-none">{new Date(selectedExam.date + 'T00:00:00').getDate()}</span>
            <span className="text-xs uppercase tracking-widest">{new Date(selectedExam.date + 'T00:00:00').toLocaleDateString('es-CO', { month: 'short' })}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white/80 p-3 rounded-xl border border-red-100">
            <div className="flex items-center gap-2 text-red-500 mb-1"><Calendar size={14} /><span className="text-xs font-black uppercase tracking-widest text-gray-400">Fecha</span></div>
            <div className="text-sm font-black text-gray-900">{new Date(selectedExam.date + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
          <div className="bg-white/80 p-3 rounded-xl border border-red-100">
            <div className="flex items-center gap-2 text-red-500 mb-1"><Clock size={14} /><span className="text-xs font-black uppercase tracking-widest text-gray-400">Hora</span></div>
            <div className="text-sm font-black text-gray-900">{selectedExam.time || 'Sin hora'}</div>
          </div>
        </div>
      </div>
      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        <section>
          <label className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest mb-3"><FileText size={14} />Notas Generales</label>
          <div className="w-full border border-gray-100 bg-gray-50/50 rounded-xl p-4 min-h-24 text-gray-700 font-medium text-sm">
            {selectedExam.notes || 'Sin notas adicionales.'}
          </div>
        </section>
        <section>
          <div className="flex justify-between items-center mb-4">
            <label className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest"><Files size={14} />Archivos y Resultados</label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {selectedExam.files?.map((file, idx) => (
              <div 
                key={idx} 
                onClick={() => {
                  setViewingPhoto({ url: file.url, title: file.name });
                }}
                className="relative group aspect-square rounded-2xl overflow-hidden border border-gray-100 shadow-sm bg-gray-50 cursor-pointer flex flex-col items-center justify-center p-2 text-center"
              >
                {file.type === 'application/pdf' ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="p-3 bg-red-100 text-red-600 rounded-xl"><FileText size={32} /></div>
                    <span className="text-xs font-bold text-gray-600 truncate w-full px-2">{file.name}</span>
                  </div>
                ) : (
                  <img src={file.url} alt={file.name} className="w-full h-full object-cover" />
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="bg-white/20 backdrop-blur-md p-2 rounded-xl text-white">
                    {file.type === 'application/pdf' ? <Eye size={20} /> : <Eye size={20} />}
                  </div>
                </div>
              </div>
            ))}
            {(!selectedExam.files || selectedExam.files.length === 0) && (
              <div className="col-span-full py-8 bg-white/50 border border-dashed border-gray-100 rounded-2xl flex flex-col items-center justify-center text-gray-400">
                <Files size={32} className="mb-2 opacity-10" />
                <p className="text-xs font-bold text-gray-400">No hay archivos adjuntos.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-3xl border border-dashed border-gray-200 flex flex-col items-center justify-center text-center p-10 h-64">
      <ClipboardCheck size={32} className="text-gray-300 mb-3" />
      <p className="text-sm font-bold text-gray-900 mb-1">Selecciona un Examen</p>
      <p className="text-xs text-gray-500 max-w-xs">Haz clic en un examen para ver resultados y notas.</p>
    </div>
  );

  // --- Detail Panel (Appointments) ---
  const detailPanel = selectedApp ? (
    <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm h-full flex flex-col">
      <div className="p-4 border-b border-gray-50 bg-linear-to-br from-white to-blue-50/30">
        <div className="flex justify-between items-start gap-4 mb-4">
          <div>
            <h3 className="text-xl font-black text-gray-900 mb-1 leading-tight">{selectedApp.title}</h3>
            <p className="text-sm text-gray-500 font-medium">{selectedApp.description || 'Sin descripción'}</p>
          </div>
          <div className="bg-blue-600 text-white px-3 py-1.5 rounded-xl text-center font-bold shadow-lg shadow-blue-200 shrink-0">
            <span className="block text-lg leading-none">{new Date(selectedApp.date + 'T00:00:00').getDate()}</span>
            <span className="text-xs uppercase tracking-widest">{new Date(selectedApp.date + 'T00:00:00').toLocaleDateString('es-CO', { month: 'short' })}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white/80 p-3 rounded-xl border border-blue-100">
            <div className="flex items-center gap-2 text-blue-500 mb-1"><Calendar size={14} /><span className="text-xs font-black uppercase tracking-widest text-gray-400">Fecha</span></div>
            <div className="text-sm font-black text-gray-900">{new Date(selectedApp.date + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
          <div className="bg-white/80 p-3 rounded-xl border border-blue-100">
            <div className="flex items-center gap-2 text-blue-500 mb-1"><Clock size={14} /><span className="text-xs font-black uppercase tracking-widest text-gray-400">Hora</span></div>
            <div className="text-sm font-black text-gray-900">{selectedApp.time || 'Sin hora'}</div>
          </div>
          <div className="col-span-2 bg-white/80 p-3 rounded-xl border border-blue-100">
            <div className="flex items-center gap-2 text-blue-500 mb-1"><MapPin size={14} /><span className="text-xs font-black uppercase tracking-widest text-gray-400">Ubicación</span></div>
            <div className="text-sm font-black text-gray-900">{selectedApp.location || 'No especificada'}</div>
          </div>
          <div className="col-span-2 flex gap-2">
            <Button
               onClick={() => {
                 setExamTitle(`Examen solicitado: ${selectedApp.title}`);
                 setSourceAppointment({ id: selectedApp.id!, title: selectedApp.title });
                 setExamDate(format(new Date(), 'yyyy-MM-dd'));
                 setActiveMedicalTab('exams');
                 setIsAddingExam(true);
               }}
               className="flex-1 bg-white border-2 border-red-500 text-red-600 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-red-50 transition-colors"
            >
              <Plus size={14} /> Solicitar Examen
            </Button>
            <div className="flex-[2] bg-blue-600 p-3 rounded-xl text-white relative">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2"><UserIcon size={14} /><span className="text-xs font-bold">Responsable</span></div>
                <Button 
                  onClick={() => setIsResponsibleMenuOpen(!isResponsibleMenuOpen)}
                  className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 px-2 py-1 rounded-lg transition-all text-xs font-black uppercase tracking-wider"
                >
                  Cambiar <ChevronDown size={12} className={cn("transition-transform", isResponsibleMenuOpen && "rotate-180")} />
                </Button>
              </div>
              
              <div className="flex items-center gap-3">
                {users[selectedApp.responsibleId]?.photoURL ? (
                  <img src={users[selectedApp.responsibleId].photoURL} alt="" className="w-8 h-8 rounded-full border-2 border-white/50 shadow-sm" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-xs font-black">
                    {users[selectedApp.responsibleId]?.displayName?.charAt(0) || '?'}
                  </div>
                )}
                <div className="font-black text-sm">{users[selectedApp.responsibleId]?.displayName || '...'}</div>
              </div>

              {isResponsibleMenuOpen && (
                <div className="absolute top-full left-0 mt-2 w-full bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-30 animate-in fade-in slide-in-from-top-2 duration-200">
                  {(Object.values(users) as User[]).map((u: User) => (
                    <Button
                      key={u.uid}
                      onClick={() => {
                        handleUpdateResponsible(u.uid);
                        setIsResponsibleMenuOpen(false);
                      }}
                      className={cn(
                        "w-full text-left px-4 py-3 text-sm font-bold flex items-center gap-3 hover:bg-gray-50 transition-colors",
                        u.uid === selectedApp.responsibleId ? "text-blue-600 bg-blue-50/50" : "text-gray-700"
                      )}
                    >
                      {u.photoURL ? (
                        <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full shadow-sm" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-black">
                          {u.displayName?.charAt(0)}
                        </div>
                      )}
                      <div className="flex flex-col">
                        <span>{u.displayName}</span>
                        <span className="text-xs font-medium opacity-50 uppercase tracking-tighter">Padre / Madre</span>
                      </div>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        {/* Notes */}
        <section>
          <div className="flex justify-between items-center mb-3">
            <label className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest"><FileText size={14} />Notas del Doctor</label>
            <Button onClick={handleUpdateNotes} className="text-xs font-black text-blue-600 hover:text-blue-700 uppercase tracking-widest">Guardar</Button>
          </div>
          <TextareaControl aria-label="Notas del doctor" value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)}
            className="w-full border border-gray-100 bg-gray-50/50 rounded-xl p-4 h-24 focus:border-blue-200 focus:bg-white outline-none transition-all resize-none text-gray-700 font-medium text-sm"
            placeholder="Diagnóstico o recomendaciones..." />
        </section>
        {/* Medications */}
        <section className="bg-gray-50/50 rounded-2xl p-4 border border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <label className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest"><Pill size={14} />Medicamentos</label>
            <Button onClick={() => setIsAddingMed(true)} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 flex items-center gap-1"><Plus size={12} />Nuevo</Button>
          </div>
          <div className="space-y-3">
            {medications.length === 0 ? (
              <div className="text-center py-6 bg-white/50 border border-dashed border-gray-100 rounded-xl">
                <Pill size={24} className="mx-auto mb-2 text-gray-200" />
                <p className="text-xs font-bold text-gray-400">Sin medicamentos</p>
              </div>
            ) : (
              medications.map(med => (
                <div key={med.id} className="bg-white rounded-xl border border-gray-50 p-3 shadow-sm">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3 cursor-pointer flex-1" onClick={() => setExpandedMedication(expandedMedication === med.id ? null : med.id!)}>
                      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600"><Pill size={14} /></div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm">{med.name}</h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs font-black text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded uppercase">{med.frequency}</span>
                          <span className="text-xs font-bold text-gray-400">Hasta: {new Date(med.endDate + 'T00:00:00').toLocaleDateString('es-CO')}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button onClick={(e) => handleDeleteMedication(med.id!, e)} className="p-1.5 text-gray-200 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"><Trash2 size={14} /></Button>
                      <div className="text-gray-300">{expandedMedication === med.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</div>
                    </div>
                  </div>
                  {expandedMedication === med.id && med.recommendations && (
                    <div className="mt-3 pt-3 border-t border-gray-50 text-xs text-gray-600 font-medium bg-gray-50/50 p-3 rounded-lg flex gap-2">
                      <Info size={14} className="text-blue-500 shrink-0 mt-0.5" />{med.recommendations}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
        {/* Photos */}
        <section>
          <div className="flex justify-between items-center mb-4">
            <label className="flex items-center gap-2 text-xs font-black text-gray-400 uppercase tracking-widest"><ImageIcon size={14} />Fotografías</label>
            <Button onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-bold hover:bg-black flex items-center gap-1"><Plus size={12} />Subir</Button>
            <InputControl type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {selectedApp.photoUrls?.map((url, idx) => (
              <div 
                key={idx} 
                onClick={() => setViewingPhoto({ url, title: `Foto ${idx + 1} - ${selectedApp.title}` })}
                className="relative group aspect-square rounded-2xl overflow-hidden border border-white shadow-md bg-gray-50 cursor-pointer"
              >
                <img src={url} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                  <div className="bg-white/20 backdrop-blur-md p-2 rounded-xl text-white">
                    <Eye size={20} />
                  </div>
                  <Button 
                    onClick={(e) => {
                      e.stopPropagation();
                      removePhoto(idx);
                    }} 
                    className="p-2 text-white hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            ))}
            {(!selectedApp.photoUrls || selectedApp.photoUrls.length === 0) && (
              <div className="col-span-full py-8 bg-white/50 border border-dashed border-gray-100 rounded-2xl flex flex-col items-center justify-center text-gray-400">
                <ImageIcon size={32} className="mb-2 opacity-10" />
                <p className="text-xs font-bold text-gray-400">No hay fotos adjuntas.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-3xl border border-dashed border-gray-200 flex flex-col items-center justify-center text-center p-10 h-64">
      <Calendar size={32} className="text-gray-300 mb-3" />
      <p className="text-sm font-bold text-gray-900 mb-1">Selecciona una Cita</p>
      <p className="text-xs text-gray-500 max-w-xs">Haz clic en una cita para ver notas, medicamentos y fotos.</p>
    </div>
  );

  return (
    <SectionLayout
      title="Salud"
      subtitle="Gestiona citas y exámenes médicos"
      headerAction={
        <div className="flex gap-2">
          {activeMedicalTab === 'appointments' ? (
            <Button onClick={() => setIsAddingApp(true)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-blue-100 active:scale-95">
              <Plus size={18} /> Nueva Cita
            </Button>
          ) : (
            <Button onClick={() => setIsAddingExam(true)} className="bg-red-600 text-white px-5 py-2.5 rounded-xl hover:bg-red-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-red-100 active:scale-95">
              <Plus size={18} /> Nuevo Examen
            </Button>
          )}
        </div>
      }
      detailPanel={activeMedicalTab === 'appointments' ? detailPanel : examDetailPanel}
    >
      <div className="flex gap-2 p-1 bg-gray-100 rounded-2xl mb-6 w-fit border border-gray-200">
        <Button 
          onClick={() => setActiveMedicalTab('appointments')}
          className={cn(
            "flex items-center gap-2 px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
            activeMedicalTab === 'appointments' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:bg-gray-50"
          )}
        >
          <Stethoscope size={16} /> Citas
        </Button>
        <Button 
          onClick={() => setActiveMedicalTab('exams')}
          className={cn(
            "flex items-center gap-2 px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
            activeMedicalTab === 'exams' ? "bg-white text-red-600 shadow-sm" : "text-gray-500 hover:bg-gray-50"
          )}
        >
          <Activity size={16} /> Exámenes
        </Button>
      </div>

      {/* Appointments List */}
      {activeMedicalTab === 'appointments' && (
        <div className="space-y-3">
            {appointments.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-gray-100 text-center text-gray-400">
                <Calendar size={48} className="mx-auto mb-4 opacity-20" />
                <p className="font-medium text-gray-500">No hay citas médicas registradas.</p>
              </div>
            ) : (
              appointments.map(app => {
                const AppIcon = APPOINTMENT_ICONS.find(i => i.name === app.icon)?.icon || Stethoscope;
                const appDate = new Date(app.date + 'T00:00:00');
                return (
                  <div
                    key={app.id}
                    onClick={() => {
                      setSelectedApp(app);
                      setDoctorNotes(app.doctorNotes || '');
                    }}
                    className={cn(
                      "bg-white p-4 rounded-3xl border-2 transition-all cursor-pointer group hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex items-center gap-5",
                      selectedApp?.id === app.id && activeMedicalTab === 'appointments' ? "border-blue-500 shadow-blue-50 shadow-lg" : "border-gray-50 hover:border-gray-200 shadow-sm"
                    )}
                  >
                    {/* Calendar Style Date Block */}
                    <div className={cn(
                      "w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 transition-all border-b-4",
                      selectedApp?.id === app.id && activeMedicalTab === 'appointments' ? "bg-blue-600 text-white border-blue-800" : "bg-gray-50 text-gray-900 border-gray-200 group-hover:bg-blue-50 group-hover:border-blue-100"
                    )}>
                      <span className="text-xs uppercase font-black tracking-widest">{appDate.toLocaleDateString('es-CO', { month: 'short' })}</span>
                      <span className="text-2xl font-black leading-none">{appDate.getDate()}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="font-black text-gray-900 text-lg leading-tight group-hover:text-blue-700 transition-colors truncate">{app.title}</h3>
                        <AppIcon size={18} className={cn("shrink-0", selectedApp?.id === app.id ? "text-blue-500" : "text-gray-300")} />
                      </div>
                      
                      <div className="flex items-center gap-2 text-xs text-gray-400 font-bold mb-3">
                        <Clock size={12} className="text-blue-400" />
                        {app.time || '--:--'}
                        <span className="mx-1">•</span>
                        <MapPin size={12} className="text-blue-400" />
                        <span className="truncate">{app.location || 'Sin ubicación'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {app.photoUrls && app.photoUrls.length > 0 && (
                          <div className="flex items-center gap-1 text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-lg font-black uppercase">
                            <ImageIcon size={10} /> {app.photoUrls.length}
                          </div>
                        )}
                        {app.medications && app.medications.length > 0 && (
                          <div className="flex items-center gap-1 text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg font-black uppercase">
                            <Pill size={10} /> {app.medications.length} med
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button onClick={(e) => handleDeleteAppointment(app.id!, e)} className="text-gray-200 hover:text-red-500 hover:bg-red-50 p-2 rounded-xl transition-all">
                        <Trash2 size={18} />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
        </div>
      )}

      {/* Exams List */}
      {activeMedicalTab === 'exams' && (
        <div className="space-y-3">
          {exams.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-gray-100 text-center text-gray-400">
              <ClipboardCheck size={48} className="mx-auto mb-4 opacity-20" />
              <p className="font-medium text-gray-500">No hay exámenes registrados.</p>
            </div>
          ) : (
            exams.map(exam => {
              const examDateObj = new Date(exam.date + 'T00:00:00');
              return (
                <div
                  key={exam.id}
                  onClick={() => setSelectedExam(exam)}
                  className={cn(
                    "bg-white p-4 rounded-3xl border-2 transition-all cursor-pointer group hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex items-center gap-5",
                    selectedExam?.id === exam.id && activeMedicalTab === 'exams' ? "border-red-500 shadow-red-50 shadow-lg" : "border-gray-50 hover:border-gray-200 shadow-sm"
                  )}
                >
                  <div className={cn(
                    "w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 transition-all border-b-4",
                    selectedExam?.id === exam.id && activeMedicalTab === 'exams' ? "bg-red-600 text-white border-red-800" : "bg-gray-50 text-gray-900 border-gray-200 group-hover:bg-red-50 group-hover:border-red-100"
                  )}>
                    <span className="text-xs uppercase font-black tracking-widest">{examDateObj.toLocaleDateString('es-CO', { month: 'short' })}</span>
                    <span className="text-2xl font-black leading-none">{examDateObj.getDate()}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-black text-gray-900 text-lg leading-tight group-hover:text-red-700 transition-colors truncate">{exam.title}</h3>
                      <Activity size={18} className={cn("shrink-0", selectedExam?.id === exam.id ? "text-red-500" : "text-gray-300")} />
                    </div>
                    {exam.clinic && (
                      <p className="text-xs text-gray-400 font-bold mb-2 flex items-center gap-1">
                        <MapPin size={12} className="text-red-400" /> {exam.clinic}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-xs text-gray-600 bg-gray-50 px-2 py-0.5 rounded-lg font-black uppercase">
                        <Files size={10} /> {exam.files?.length || 0} archivos
                      </div>
                      {exam.appointmentTitle && (
                        <div className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-lg font-black uppercase">
                          Cita: {exam.appointmentTitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button onClick={(e) => handleDeleteExam(exam.id!, e)} className="text-gray-200 hover:text-red-500 hover:bg-red-50 p-2 rounded-xl transition-all">
                      <Trash2 size={18} />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Photo View Modal */}
      {viewingPhoto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-60 flex items-center justify-center p-4 md:p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl h-full flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <ImageIcon size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 truncate max-w-[200px] md:max-w-md">{viewingPhoto.title}</h3>
                  <p className="text-xs text-gray-500">Visualización de fotografía médica</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={viewingPhoto.url}
                  download="fotografia_medica.jpg"
                  className="hidden md:flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all"
                >
                  Descargar
                </a>
                <Button
                  onClick={() => setViewingPhoto(null)}
                  className="p-2 hover:bg-gray-200 text-gray-500 rounded-full transition-colors"
                >
                  <X size={24} />
                </Button>
              </div>
            </div>

            <div className="flex-1 bg-gray-100 p-4 md:p-4 flex items-center justify-center overflow-auto">
              {viewingPhoto.url.startsWith('data:application/pdf') ? <PdfPreview url={viewingPhoto.url} title={viewingPhoto.title}/> : (<img
                src={viewingPhoto.url}
                alt="Vista previa"
                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
              />)}
            </div>
          </div>
        </div>
      )}

      {/* Add Appointment Modal */}
      {isAddingApp && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-4 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-3xl font-black text-gray-900 tracking-tight">Nueva Cita</h3>
              <Button onClick={() => setIsAddingApp(false)} className="p-2 hover:bg-gray-100 text-gray-400 rounded-full transition-colors">
                <X size={28} />
              </Button>
            </div>

            <Form onSubmit={handleCreateAppointment} className="space-y-6">
              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Especialidad / Título *</label>
                <InputControl required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. Pediatría, Urgencias" />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Descripción</label>
                <InputControl type="text" value={description} onChange={e => setDescription(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Motivo de la consulta" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Fecha *</label>
                  <InputControl required type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Hora</label>
                  <InputControl type="time" value={time} onChange={e => setTime(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Ubicación</label>
                <InputControl type="text" value={location} onChange={e => setLocation(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. Clínica San José" />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-3 px-1">Elegir Icono</label>
                <div className="flex flex-wrap gap-2 px-1">
                  {APPOINTMENT_ICONS.map((item) => (
                    <Button
                      key={item.name}
                      type="button"
                      onClick={() => setIcon(item.name)}
                      className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center transition-all border-2",
                        icon === item.name 
                          ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-100" 
                          : "bg-gray-50 text-gray-400 border-transparent hover:bg-gray-100"
                      )}
                    >
                      <item.icon size={20} />
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Padre Responsable *</label>
                <SelectControl required value={responsibleId} onChange={e => setResponsibleId(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all appearance-none cursor-pointer">
                  {Object.values(users).map((u: User) => (
                    <option key={u.uid} value={u.uid}>{u.displayName}</option>
                  ))}
                </SelectControl>
              </div>

              <div className="pt-4 flex gap-4">
                <Button type="button" onClick={() => setIsAddingApp(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Cancelar</Button>
                <Button type="submit" className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95">AGENDAR</Button>
              </div>
            </Form>
          </div>
        </div>
      )}

      {/* Add Exam Modal */}
      {isAddingExam && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-4 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-3xl font-black text-gray-900 tracking-tight">Nuevo Examen</h3>
                {sourceAppointment && (
                  <p className="text-xs text-red-600 font-bold uppercase tracking-widest mt-1 italic">Solicitado en: {sourceAppointment.title}</p>
                )}
              </div>
              <Button onClick={() => setIsAddingExam(false)} className="p-2 hover:bg-gray-100 text-gray-400 rounded-full transition-colors">
                <X size={28} />
              </Button>
            </div>

            <Form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Título del Examen *</label>
                <InputControl required type="text" value={examTitle} onChange={e => setExamTitle(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-red-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. Laboratorio de Sangre" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Fecha *</label>
                  <InputControl required type="date" value={examDate} onChange={e => setExamDate(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-red-200 focus:bg-white focus:ring-0 outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Hora</label>
                  <InputControl type="time" value={examTime} onChange={e => setExamTime(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-red-200 focus:bg-white focus:ring-0 outline-none transition-all" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Clínica / Laboratorio</label>
                <InputControl type="text" value={examClinic} onChange={e => setExamClinic(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-red-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. Laboratorio Clínico Central" />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Notas Generales</label>
                <TextareaControl value={examNotes} onChange={e => setExamNotes(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-red-200 focus:bg-white focus:ring-0 outline-none transition-all h-20 resize-none" placeholder="Observaciones adicionales..." />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Adjuntar Resultados (PDF o Imagen)</label>
                <div 
                  onClick={() => examFileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-gray-200 bg-gray-50 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-100 transition-all hover:border-red-200"
                >
                  <FileUp className="text-gray-300 mb-2" size={32} />
                  <span className="text-xs font-bold text-gray-500">Haz clic para subir archivos</span>
                  <InputControl type="file" accept="image/*,application/pdf" className="hidden" ref={examFileInputRef} onChange={handleExamFileUpload} />
                </div>
                {examFiles.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {examFiles.map((f, i) => (
                      <div key={i} className="bg-red-50 text-red-600 px-2 py-1 rounded-lg text-xs font-black uppercase flex items-center gap-1">
                        {f.type === 'application/pdf' ? <FileText size={10} /> : <ImageIcon size={10} />}
                        {f.name.length > 15 ? f.name.substring(0, 12) + '...' : f.name}
                        <Button onClick={() => setExamFiles(prev => prev.filter((_, idx) => idx !== i))}><X size={10} /></Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 flex gap-4">
                <Button type="button" onClick={() => setIsAddingExam(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Cancelar</Button>
                <Button type="submit" disabled={isCreatingExam} className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-black shadow-xl shadow-red-100 hover:bg-red-700 transition-all active:scale-95 disabled:opacity-50">
                  {isCreatingExam ? <Loader2 className="animate-spin mx-auto" size={24} /> : 'GUARDAR'}
                </Button>
              </div>
            </Form>
          </div>
        </div>
      )}

      {/* Add Medication Modal */}
      {isAddingMed && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-4 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center mb-10">
              <h3 className="text-3xl font-black text-gray-900 tracking-tight">Registrar medicamento</h3>
              <Button onClick={() => setIsAddingMed(false)} className="p-2 hover:bg-gray-100 text-gray-400 rounded-full transition-colors">
                <X size={28} />
              </Button>
            </div>

            <Form onSubmit={handleCreateMedication} className="space-y-6">
              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Medicamento *</label>
                <InputControl required type="text" value={medName} onChange={e => setMedName(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. Amoxicilina, Jarabe" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Frecuencia *</label>
                  <InputControl required type="text" value={medFrequency} onChange={e => setMedFrequency(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" placeholder="Ej. 8h" />
                </div>
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Fecha Fin *</label>
                  <InputControl required type="date" value={medEndDate} onChange={e => setMedEndDate(e.target.value)} className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Recomendaciones</label>
                <TextareaControl
                  value={medRecommendations}
                  onChange={e => setMedRecommendations(e.target.value)}
                  className="w-full border-2 border-gray-50 bg-gray-50 rounded-2xl p-4 text-sm font-bold focus:border-blue-200 focus:bg-white focus:ring-0 outline-none transition-all resize-none h-24"
                  placeholder="Instrucciones adicionales..."
                />
              </div>

              <div className="pt-4 flex gap-4">
                <Button type="button" onClick={() => setIsAddingMed(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Descartar</Button>
                <Button
                  type="submit"
                  disabled={isCreatingMed}
                  className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2"
                >
                  {isCreatingMed ? <Loader2 className="animate-spin" size={20} /> : 'AÑADIR'}
                </Button>
              </div>
            </Form>
          </div>
        </div>
      )}
    </SectionLayout>
  );
}

