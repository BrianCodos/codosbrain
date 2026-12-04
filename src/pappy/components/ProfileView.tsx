import {InputControl, SelectControl} from '../../form-controls.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useRef, useEffect } from 'react';
import { doc, updateDoc } from '../local-db.ts';
import { db } from '../local-db.ts';
import { Child, OperationType } from '../types.ts';
import { handleFirestoreError } from '../lib/utils.ts';
import { User, Camera, Save, School, Heart, FileText, MapPin, Calendar, Hash, Loader2, Ruler, Weight, Shirt, Footprints } from 'lucide-react';
import { cn } from '../lib/utils.ts';
import { SectionLayout } from './SectionLayout.tsx';

export function ProfileView({ child }: { child: Child }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<Partial<Child>>({
    __localVersion: child.__localVersion,
    name: child.name,
    photoUrl: child.photoUrl || '',
    age: child.age || 0,
    birthDate: child.birthDate || '',
    birthPlace: child.birthPlace || '',
    bloodType: child.bloodType || '',
    socialSecurity: child.socialSecurity || '',
    documentType: child.documentType || '',
    documentNumber: child.documentNumber || '',
    schoolName: child.schoolName || '',
    schoolGrade: child.schoolGrade || '',
    studentCode: child.studentCode || '',
    weight: (child as any).weight || '',
    height: (child as any).height || '',
    clothingSize: (child as any).clothingSize || '',
    shoeSize: (child as any).shoeSize || '',
  });

  useEffect(() => {
    if(isEditing)return;
    setFormData({
      __localVersion: child.__localVersion,
    name: child.name,
      photoUrl: child.photoUrl || '',
      age: child.age || 0,
      birthDate: child.birthDate || '',
      birthPlace: child.birthPlace || '',
      bloodType: child.bloodType || '',
      socialSecurity: child.socialSecurity || '',
      documentType: child.documentType || '',
      documentNumber: child.documentNumber || '',
      schoolName: child.schoolName || '',
      schoolGrade: child.schoolGrade || '',
      studentCode: child.studentCode || '',
      weight: (child as any).weight || '',
      height: (child as any).height || '',
      clothingSize: (child as any).clothingSize || '',
      shoeSize: (child as any).shoeSize || '',
    });
  }, [child,isEditing]);

  // ── Image compression to stay under Firestore 1MB limit ───────
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressing(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        // Max dimension 600px — keeps base64 well under 500KB
        const MAX_SIZE = 600;
        let w = img.width;
        let h = img.height;

        if (w > h) {
          if (w > MAX_SIZE) { h *= MAX_SIZE / w; w = MAX_SIZE; }
        } else {
          if (h > MAX_SIZE) { w *= MAX_SIZE / h; h = MAX_SIZE; }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);

        // JPEG at 0.5 quality — produces ~100-300KB base64
        const compressed = canvas.toDataURL('image/jpeg', 0.5);
        setFormData(prev => ({ ...prev, photoUrl: compressed }));
        setIsCompressing(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!child.id) return;

    setLoading(true);
    try {
      const childRef = doc(db, 'children', child.id);
      await updateDoc(childRef, {
        ...formData,
        age: Number(formData.age)
      });
      setIsEditing(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `children/${child.id}`);
    } finally {
      setLoading(false);
    }
  };

  const InfoCard = ({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number | undefined, color: string }) => (
    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-start gap-4">
      <div className={cn("p-3 rounded-xl", color)}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</p>
        <p className="text-sm font-bold text-gray-900">{value || 'No registrado'}</p>
      </div>
    </div>
  );

  const DataRow = ({ label, value, highlight }: { label: string; value?: string | number; highlight?: boolean }) => (
    <div>
      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">{label}</p>
      <p className={cn(
        "text-sm font-bold",
        value ? (highlight ? "text-red-600" : "text-gray-900") : "text-gray-300"
      )}>
        {value || '—'}
      </p>
    </div>
  );

  return (
    <SectionLayout
      title="Perfil del Niño/a"
      subtitle="Información detallada y documentos escolares"
      headerAction={
        !isEditing ? (
          <Button onClick={() => setIsEditing(true)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-all flex items-center gap-2 font-bold shadow-lg shadow-blue-100 active:scale-95">
            Editar Perfil
          </Button>
        ) : undefined
      }
      fullWidth
    >
      {/* Half-width wrapper for desktop only */}
      <div className="w-full md:w-1/2">

      {isEditing ? (
        <Form onSubmit={handleSubmit} className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xl space-y-8 animate-in fade-in zoom-in-95 duration-300">
          {/* Photo Upload */}
          <div className="flex flex-col items-center gap-4">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-32 h-32 rounded-full bg-gray-100 border-4 border-white shadow-lg flex items-center justify-center cursor-pointer overflow-hidden group relative"
            >
              {isCompressing ? (
                <Loader2 className="animate-spin text-blue-500" size={32} />
              ) : formData.photoUrl ? (
                <img src={formData.photoUrl} alt="Preview" className="w-full h-full object-cover group-hover:opacity-50 transition-opacity" />
              ) : (
                <User className="text-gray-300" size={48} />
              )}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                <Camera className="text-white" size={24} />
              </div>
            </div>
            <InputControl type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
            <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Cambiar Fotografía</p>
          </div>

          {/* Basic Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <User size={16} /> Datos Básicos
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Nombre Completo</label>
                <InputControl
                  required
                  type="text" 
                  value={formData.name} 
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Edad</label>
                <InputControl
                  type="number" 
                  value={formData.age} 
                  onChange={e => setFormData(prev => ({ ...prev, age: Number(e.target.value) }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Fecha Nacimiento</label>
                <InputControl
                  type="date" 
                  value={formData.birthDate} 
                  onChange={e => setFormData(prev => ({ ...prev, birthDate: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Lugar Nacimiento</label>
                <InputControl
                  type="text" 
                  value={formData.birthPlace} 
                  onChange={e => setFormData(prev => ({ ...prev, birthPlace: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  placeholder="Ciudad, País"
                />
              </div>
            </div>
          </div>

          {/* Health & ID */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <Heart size={16} /> Salud e Identidad
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Tipo de Sangre</label>
                <SelectControl
                  value={formData.bloodType} 
                  onChange={e => setFormData(prev => ({ ...prev, bloodType: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                >
                  <option value="">Seleccionar</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </SelectControl>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Seguridad Social (EPS)</label>
                <InputControl
                  type="text" 
                  value={formData.socialSecurity} 
                  onChange={e => setFormData(prev => ({ ...prev, socialSecurity: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Tipo Documento</label>
                <SelectControl
                  value={formData.documentType} 
                  onChange={e => setFormData(prev => ({ ...prev, documentType: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                >
                  <option value="">Seleccionar</option>
                  <option value="RC">Registro Civil</option>
                  <option value="TI">Tarjeta Identidad</option>
                  <option value="CE">Cédula Extranjería</option>
                  <option value="PA">Pasaporte</option>
                </SelectControl>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Número Documento</label>
                <InputControl
                  type="text" 
                  value={formData.documentNumber} 
                  onChange={e => setFormData(prev => ({ ...prev, documentNumber: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
            </div>
          </div>

          {/* Body Measurements */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <Ruler size={16} /> Medidas y Tallas
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Peso (kg)</label>
                <InputControl
                  type="text" 
                  value={(formData as any).weight} 
                  onChange={e => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  placeholder="Ej. 25"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Estatura (cm)</label>
                <InputControl
                  type="text" 
                  value={(formData as any).height} 
                  onChange={e => setFormData(prev => ({ ...prev, height: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  placeholder="Ej. 120"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Talla de Ropa</label>
                <InputControl
                  type="text" 
                  value={(formData as any).clothingSize} 
                  onChange={e => setFormData(prev => ({ ...prev, clothingSize: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  placeholder="Ej. 8, M, 10"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Talla de Zapatos</label>
                <InputControl
                  type="text" 
                  value={(formData as any).shoeSize} 
                  onChange={e => setFormData(prev => ({ ...prev, shoeSize: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  placeholder="Ej. 32, 33"
                />
              </div>
            </div>
          </div>

          {/* School Info */}
          <div className="space-y-4 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
              <School size={16} /> Información Escolar
            </h3>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Colegio / Institución</label>
                <InputControl
                  type="text" 
                  value={formData.schoolName} 
                  onChange={e => setFormData(prev => ({ ...prev, schoolName: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Grado / Año</label>
                  <InputControl
                    type="text" 
                    value={formData.schoolGrade} 
                    onChange={e => setFormData(prev => ({ ...prev, schoolGrade: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                    placeholder="Ej. 3ro Primaria"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1 ml-1">Código Estudiante</label>
                  <InputControl
                    type="text" 
                    value={formData.studentCode} 
                    onChange={e => setFormData(prev => ({ ...prev, studentCode: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-4 pt-6">
            <Button 
              type="button" 
              onClick={() => setIsEditing(false)}
              className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
            >
              Cancelar
            </Button>
            <Button 
              type="submit"
              disabled={loading || isCompressing}
              className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
              Guardar Cambios
            </Button>
          </div>
        </Form>
      ) : (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

          {/* ── Header: 3 columns ──────────────────────────────── */}
          <div className="pappy-profile-card bg-white rounded-3xl border border-gray-100 overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-100">

              {/* Col 1 — Foto + Nombre */}
              <div className="p-4 flex flex-col items-center justify-center gap-4">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-blue-50 shadow-inner shrink-0">
                  {child.photoUrl ? (
                    <img src={child.photoUrl} alt={child.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-blue-50 flex items-center justify-center">
                      <User size={48} className="text-blue-200" />
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <h3 className="text-2xl font-black tracking-tight text-gray-900">{child.name}</h3>
                  <p className="text-xs text-gray-400 font-bold mt-1 uppercase tracking-widest">
                    {child.age || '?'} años
                  </p>
                </div>
              </div>

              {/* Col 2 — Datos Personales */}
              <div className="p-4 space-y-4">
                <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><Heart size={14} /> Datos Personales</h4>
                <DataRow label="Edad" value={child.age ? `${child.age} años` : undefined} />
                <DataRow label="Tipo de Sangre" value={child.bloodType} highlight />
                <DataRow label="Documento" value={child.documentType && child.documentNumber ? `${child.documentType} ${child.documentNumber}` : undefined} />
                <DataRow label="Seguridad Social" value={child.socialSecurity} />
              </div>

              {/* Col 3 — Tallas y Medidas */}
              <div className="p-4 space-y-4">
                <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><Ruler size={14} /> Tallas y Medidas</h4>
                <DataRow label="Peso" value={(child as any).weight ? `${(child as any).weight} kg` : undefined} />
                <DataRow label="Estatura" value={(child as any).height ? `${(child as any).height} cm` : undefined} />
                <DataRow label="Talla de Ropa" value={(child as any).clothingSize} />
                <DataRow label="Talla de Zapatos" value={(child as any).shoeSize} />
              </div>
            </div>
          </div>

          {/* ── Nacimiento ─────────────────────────────────────── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><Calendar size={14} /> Nacimiento</h4>
            <div className="grid grid-cols-2 gap-x-8 gap-y-3">
              <DataRow label="Fecha" value={child.birthDate} />
              <DataRow label="Lugar" value={child.birthPlace} />
            </div>
          </div>

          {/* ── Información Escolar ────────────────────────────── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><School size={14} /> Información Escolar</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-8 gap-y-3">
              <DataRow label="Colegio" value={child.schoolName} />
              <DataRow label="Grado" value={child.schoolGrade} />
              <DataRow label="Código Estudiante" value={child.studentCode} />
            </div>
          </div>

        </div>
      )}

      </div>
    </SectionLayout>
  );
}

