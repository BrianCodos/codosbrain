import { PanelToggle, SidebarNavItem } from './panel-controls.tsx';
import { CreditCard, Users, UserRound, Stethoscope, Utensils, FileSignature, ContactRound, Bell, LayoutDashboard, MessageSquare, Terminal, Activity, Wallet, ArrowLeftRight, Landmark, HandCoins, CalendarClock, ChartNoAxesCombined, Archive, CalendarDays, ListTodo, Receipt, CalendarPlus, Link, BookOpen, Plus, History, Library, Info, Settings2, Brain, ShieldCheck, Database, type LucideIcon } from 'lucide-react';
import type { FinanceData } from './finance-ui.tsx';
import {Image,AudioLines,FileText} from 'lucide-react';
export const contextual = {
  'Mi espacio': ['Resumen', 'Conversación'],
  'Mis finanzas': ['Resumen', 'Presupuestos', 'Movimientos', 'Cuentas', 'Mis tarjetas', 'Deudas', 'Inversiones', 'Archivados'],
  Calendario: ['Calendario', 'Calendario de pagos', 'Agenda', 'Mis eventos', 'Archivados', 'Configuración'],
  Suscripciones: ['Activas', 'Facturas', 'Suscripciones', 'Archivadas'],
  Pappy: ['Resumen', 'Perfil', 'Calendario', 'Salud', 'Historia clínica', 'Comidas', 'Recordatorios', 'Documentos', 'Acuerdos', 'Contactos', 'Archivados', 'Configuración'],
  Salud: ['Info', 'Historia clínica', 'Citas médicas', 'Exámenes'],
  Memoria: ['Conversaciones', 'Todas', 'Crear', 'Procedencia'],
  Notas: ['Todas', 'Texto', 'Imágenes', 'Audio', 'Archivadas'],
  Documentos: ['Biblioteca'],
  Notificaciones: ['Bandeja'],
  Configuración: ['General', 'Bot', 'Apps conectadas', 'Mi cerebro', 'Memoria', 'Comandos', 'Actividad', 'Privacidad', 'Almacenamiento'],
} as const;
export type Section = keyof typeof contextual;
export const sectionDescriptions: Record<Section, string> = {
  Notificaciones: 'Revisa vencimientos, eventos y preferencias de avisos.',
  Salud: 'Tu agenda médica y los resultados de tus exámenes.',
  Pappy: 'Organiza el cuidado, la salud y los acuerdos de tu familia.',
  'Mi espacio': 'Tus conversaciones, finanzas y recuerdos, en un solo lugar.',
  'Mis finanzas': 'Organiza tu dinero y consulta cada movimiento.',
  Calendario: 'Organiza tu agenda con Google Calendar y tus eventos propios.',
  Suscripciones: 'Tus servicios, precios y fechas de renovación.',
  Memoria: 'Tú eliges qué recordar, corregir y conservar.',
  Notas: 'Tus ideas, imágenes y audios guardados desde la web o Telegram.',
  Documentos: 'Tus archivos originales y la información que guardas desde el chat.',
  Configuración: 'Conoce cómo funciona tu espacio y dónde se guardan tus datos.',
};
const iconPaths: Record<Section, string> = {
  Notificaciones:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  Salud: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  Pappy: 'M20 8c0 5-8 12-8 12S4 13 4 8a4 4 0 0 1 8-1 4 4 0 0 1 8 1Z',
  'Mi espacio': 'm3 10 9-7 9 7v10H3Zm6 10v-7h6v7',
  'Mis finanzas': 'M3 5h17v15H3Zm0 4h17m-5 4h6v4h-6Z',
  Calendario: 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16m-12 4h2m4 0h2m-8 3h2',
  Suscripciones: 'M20 7h-5m5 0V2M4 17h5m-5 0v5M5 8a8 8 0 0 1 13-3l2 2M4 17l2 2a8 8 0 0 0 13-3',
  Memoria: 'M6 3h12v18l-6-4-6 4Z',
  Notas: 'M4 3h16v13l-5 5H4Zm11 18v-5h5M8 8h8m-8 4h6',
  Documentos: 'M5 3h9l5 5v13H5Zm9 0v6h5M8 13h8m-8 4h6',
  Configuración: 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',
};
export function SectionIcon({ section }: { section: Section }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={iconPaths[section]} />
  </svg>;
}
export const sectionLabel = (section: Section) => section === 'Pappy' ? 'Hijos' : section === 'Suscripciones' ? 'Suscripciones y facturas' : section;
export const sections = Object.keys(contextual).filter(section => section !== 'Memoria') as Section[];
export type Selection = Record<Section, string>;
export const initialSelection = Object.fromEntries((Object.keys(contextual) as Section[]).map(section => [section, contextual[section][0]])) as Selection;
export function selectPage(previous: Selection, section: Section, page: string): Selection {
  if (!(contextual[section] as readonly string[]).includes(page)) return previous;
  return { ...previous, [section]: page };
}
const pageIcons: Record<string, LucideIcon> = {
  'Citas médicas': Stethoscope, Exámenes: FileText,
  Texto:FileText, Imágenes:Image, Audio:AudioLines,
  Perfil: UserRound, Salud: Stethoscope, 'Historia clínica': FileText, Comidas: Utensils, Acuerdos: FileSignature, Contactos: ContactRound, Recordatorios: Bell, Documentos: Library, Configuración: Settings2,
  Bot: MessageSquare,
  Información: Library, 'Apps conectadas': Link,
  Activas: Receipt, Archivadas: Archive,
  Resumen: LayoutDashboard, Conversación: MessageSquare, Comandos: Terminal, Actividad: Activity,
  Presupuestos: Wallet, Movimientos: ArrowLeftRight, Cuentas: Landmark, 'Mis tarjetas': CreditCard, Deudas: HandCoins,
  'Calendario de pagos': CalendarClock, Inversiones: ChartNoAxesCombined, Archivados: Archive,
  Calendario: CalendarDays, Agenda: ListTodo, 'Pago de facturas': Receipt, 'Mis eventos': CalendarPlus,
  'Google Calendar': Link, Memoria: BookOpen, Todas: BookOpen, Crear: Plus, Procedencia: History,
  Biblioteca: Library, Capacidades: Info, General: Settings2, 'Mi cerebro': Brain, Privacidad: ShieldCheck, Almacenamiento: Database,
};
export function PageIcon({ page }: { page: string }) { const Icon = pageIcons[page] ?? Info; return <Icon className="nav-icon" strokeWidth={1.6} aria-hidden="true" focusable="false" />; }

export function contextualNote(section: Section, page: string, finance?: FinanceData): string {
  if (page === 'Historia clínica' && (section === 'Salud'||section === 'Pappy')) return 'Originales médicos y resumen con citas, separados por persona.';
  if (section === 'Salud') return page === 'Info' ? 'Tu cobertura médica, contactos de emergencia y datos de salud.' : page === 'Exámenes' ? 'Fechas de exámenes, indicaciones y resultados.' : 'Fechas, lugares y notas de tus consultas médicas.';
  if (section === 'Notas') return 'Guarda texto con /nota o pide guardar imágenes y audio desde el chat o Telegram. Conserva y consulta tus originales aquí.';
  if (section === 'Pappy') return ({ Resumen: 'Un vistazo a su cuidado y lo próximo en familia.', Perfil: 'Datos personales, escolares y medidas.', Calendario: 'Días con cada responsable, citas y recordatorios.', Salud: 'Citas, medicamentos, exámenes y resultados.', Comidas: 'Menú familiar y recetario.', Recordatorios: 'Tareas, responsables y seguimiento.', Documentos: 'Archivos familiares guardados en este equipo.', Acuerdos: 'Propuestas, aceptaciones y anexos.', Contactos: 'Personas de referencia para su cuidado.', Archivados: 'Consulta y recupera registros conservados.', Configuración: 'Responsables y almacenamiento del espacio familiar.' } as Record<string,string>)[page] ?? '';
  if (section === 'Suscripciones') return page === 'Archivadas' ? 'Registros conservados. Archivarlos no cancela el servicio.' : 'Servicios y renovaciones registrados por ti.';
  if (section === 'Mis finanzas') {
    const count = (kind: string) => finance ? String((finance[kind] ?? []).length) : '—';
    return ({ Resumen: 'Una vista de tus cuentas, deudas y portafolio.', Movimientos: `${count('movements')} movimientos registrados. Filtra por cuenta, fecha o presupuesto.`,
      Cuentas: `${count('accounts')} cuentas locales. Sus saldos se calculan desde los movimientos.`, Deudas: 'Condiciones del crédito, plan de cuotas e historial de abonos.',
      'Calendario de pagos': 'Facturas, obligaciones y vencimientos. No ejecuta pagos.',
      Inversiones: `${count('investments')} posiciones. ${finance?.investments?.some(row => row.marketEnabled) ? 'Precios públicos cada 5 min con el servidor encendido.' : 'Valora y revisa tus posiciones.'}`,
      Archivados: 'Presupuestos conservados con su historial. Puedes restaurarlos.' } as Record<string, string>)[page] ?? '';
  }
  return ({ Bot: 'Identidad, credenciales y acceso personal de tu bot de Telegram.', Información: 'Información extraída del correo, con procedencia y revisión de casos ambiguos.', 'Apps conectadas': 'Gmail, análisis con Gemini y controles del procesamiento automático.', Resumen: 'Lo próximo en tu agenda y un vistazo a tus finanzas.', Conversación: 'Consulta tu información y organiza tus datos con el agente central.',
    Comandos: 'Consultas locales explícitas para navegar y revisar tus datos.', Actividad: 'Historial de comandos, movimientos y memorias.',
    Calendario: 'Eventos por fecha, con un color para cada tipo.', 'Calendario de pagos': 'Facturas, obligaciones y vencimientos.', Agenda: 'Tus próximos eventos en orden cronológico.', 'Pago de facturas': 'Calendario de facturas. No se realizan pagos.',
    'Mis eventos': 'Eventos propios guardados en este equipo.', Configuración: 'Integraciones del calendario y conexión con Google Calendar.', Archivados: 'Eventos archivados que puedes consultar y recuperar.',
    Todas: 'Recuerdos guardados por ti, visibles y corregibles.', Crear: 'Guarda un recuerdo e indica su procedencia.', Procedencia: 'Revisa de dónde viene cada recuerdo.',
    Biblioteca: 'Archivos originales e información guardados desde la conversación.', Capacidades: 'Consulta qué funciones están disponibles y cuáles están pendientes.',
    General: 'Preferencias y estado del espacio local.', 'Mi cerebro': 'Configuración del agente y sus conexiones disponibles.', Privacidad: 'Alcance local y tratamiento de tus datos.', Almacenamiento: 'Persistencia, ubicación y límites del almacenamiento local.' } as Record<string, string>)[page] ?? '';
}
export function ContextSidebar({ section, selected, busy, onSelect, budgets, selectedBudget, onBudgetSelect, collapsed = false, focused = false, onToggle, finance }: {
  section: Section; selected: string; busy: boolean; onSelect: (page: string) => void;
  budgets?: { id: string; name?: string }[]; selectedBudget?: string; onBudgetSelect?: (id: string) => void;
  collapsed?: boolean; focused?: boolean; onToggle?: () => void; finance?: FinanceData;
}) {
  return <aside id="context-sidebar" className="context-sidebar" inert={focused} aria-label="Menú contextual">
    <div className="context-heading"><h2>{sectionLabel(section)}</h2><PanelToggle collapsed={collapsed} context onClick={() => onToggle?.()} /></div>
    <nav aria-label="Navegación contextual">
      {contextual[section].map(page => <SidebarNavItem key={page} label={page} icon={<PageIcon page={page} />} collapsed={collapsed} disabled={busy}
        aria-current={selected === page ? 'page' : undefined} onClick={() => onSelect(page)} />)}
    </nav>
    {section === 'Mis finanzas' && selected === 'Presupuestos' ? <div className="budget-sidebar-list contextual-detail"><h3>Mis presupuestos</h3>
      <nav aria-label="Tus presupuestos">{budgets?.map(row => <SidebarNavItem key={row.id} label={row.name ?? 'Presupuesto'} icon={<PageIcon page="Presupuestos" />} disabled={busy}
        aria-current={selected === 'Presupuestos' && selectedBudget === row.id ? 'page' : undefined}
        onClick={() => onBudgetSelect?.(row.id)} />)}</nav>
      {!budgets?.length && <small>Aún no hay presupuestos.</small>}
    </div> : <section className="contextual-detail" aria-label={`Contexto de ${selected}`}><h3>{selected}</h3><p>{contextualNote(section, selected, finance)}</p></section>}
  </aside>;
}
