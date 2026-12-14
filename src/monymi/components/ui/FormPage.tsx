import {ActionControl} from '../../../form-controls.tsx';
import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Card } from './Card.tsx';
import { PageToolbar } from '../../../page-toolbar.tsx';

interface FormPageProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onBack: () => void;
  children: React.ReactNode;
}

// Contenedor compartido para TODO formulario de creación/edición de la app -
// reemplaza los antiguos Modal (backdrop difuminado) para que cualquier
// acción que pida datos por formulario se vea igual que "Ingresar Gasto"
// (ExpenseView.tsx, la referencia visual): reemplaza el contenido normal de
// la vista en vez de superponerse encima, sin backdrop ni portal. El botón
// "Cancelar" que cada formulario ya trae sigue funcionando igual (llama al
// mismo onClose/onBack); "Volver" es solo una segunda salida en el mismo lugar
// en todas las vistas.
//
// Ancho SIEMPRE igual en todas las secciones (mismo `max-w-*` que
// ExpenseView.tsx) - no es configurable por el llamador a propósito, para que
// ningún formulario nuevo pueda quedar más angosto que el resto. Cada
// formulario usa un <form> en grid de 2 columnas (como ya hace ExpenseView)
// para aprovechar ese ancho en vez de apilar los campos verticalmente.
export const FormPage: React.FC<FormPageProps> = ({ title, onBack, children }) => {
  return (
    <div className="flex justify-center items-start h-full animate-fade-in">
      <div className="w-full max-w-lg lg:max-w-4xl xl:max-w-5xl transition-all duration-300">
        <PageToolbar label={title} context={title}><ActionControl
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <ArrowLeft size={16} /> Volver
        </ActionControl></PageToolbar>

        <Card className="monymi-form-card shadow-lg shadow-emerald-500/5 border-emerald-100 dark:border-slate-700">
          {children}
        </Card>
      </div>
    </div>
  );
};
