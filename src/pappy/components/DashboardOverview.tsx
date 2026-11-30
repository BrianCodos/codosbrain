import { MonthCalendar } from '../../month-calendar.tsx';
import { familyDayItems } from '../calendar-items.ts';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, getDocs, query, where, limit, orderBy } from '../local-db.ts';
import { db } from '../local-db.ts';
import { DayAssignment, Appointment, Agreement, Reminder, User, Meal, OperationType } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Calendar, CheckSquare, Stethoscope, FileSignature, Clock, AlertCircle, Users, Utensils, Bot, Coffee, Flag, User as UserIcon, X, CheckCircle2, BookUser } from 'lucide-react';
import { SectionLayout } from './SectionLayout.tsx';
import { isHoliday } from '../constants/holidays.ts';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, isAfter, isSameDay, subDays } from 'date-fns';
import { es } from 'date-fns/locale';

const COLORS = ['var(--color-primary)', 'var(--color-primary)', 'var(--color-primary)', 'var(--color-primary)', 'var(--color-primary)'];

const PARENT_COLORS = [
  'bg-blue-50 border-blue-100',
  'bg-green-50 border-green-100',
  'bg-purple-50 border-purple-100',
  'bg-orange-50 border-orange-100',
  'bg-pink-50 border-pink-100'
];

export function DashboardOverview({ currentUser, childId, parentIds, setActiveTab }: { currentUser: any, childId: string, parentIds: string[], setActiveTab: (tab: string) => void }) {
  const [days, setDays] = useState<Record<string, DayAssignment>>({});
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});

  useEffect(() => {
    if (!childId) return;

    const fetchUsers = async () => {
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        const usersMap: Record<string, User> = {};
        usersSnap.forEach(doc => {
          if (parentIds.includes(doc.id)) {
            usersMap[doc.id] = doc.data() as User;
          }
        });
        setUsers(usersMap);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'users');
      }
    };
    fetchUsers();

    // Optimization: Only fetch days for the current month
    const monthStartStr = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const monthEndStr = format(endOfMonth(new Date()), 'yyyy-MM-dd');
    
    const qDays = query(
      collection(db, `children/${childId}/days`),
      where('date', '>=', monthStartStr),
      where('date', '<=', monthEndStr)
    );

    const unsubscribeDays = onSnapshot(qDays, (snapshot) => {
      const newDays: Record<string, DayAssignment> = {};
      snapshot.forEach(doc => {
        newDays[doc.id] = doc.data() as DayAssignment;
      });
      setDays(newDays);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/days`));

    // Optimization: Only fetch upcoming appointments or from the last 30 days
    const thirtyDaysAgo = format(subDays(new Date(), 30), 'yyyy-MM-dd');
    const qApps = query(
      collection(db, `children/${childId}/appointments`),
      where('date', '>=', thirtyDaysAgo),
      orderBy('date', 'asc'),
      limit(20)
    );

    const unsubscribeAppointments = onSnapshot(qApps, (snapshot) => {
      const newApps: Appointment[] = [];
      snapshot.forEach(doc => {
        newApps.push({ id: doc.id, ...doc.data() } as Appointment);
      });
      setAppointments(newApps);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/appointments`));

    // Optimization: Limit agreements to the most recent 20
    const qAgreements = query(
      collection(db, `children/${childId}/agreements`),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubscribeAgreements = onSnapshot(qAgreements, (snapshot) => {
      const newAgreements: Agreement[] = [];
      snapshot.forEach(doc => {
        newAgreements.push({ id: doc.id, ...doc.data() } as Agreement);
      });
      setAgreements(newAgreements);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/agreements`));

    // Optimization: Only fetch pending reminders or recently completed ones
    const qReminders = query(
      collection(db, `children/${childId}/reminders`),
      where('dueDate', '>=', thirtyDaysAgo),
      orderBy('dueDate', 'asc'),
      limit(30)
    );

    const unsubscribeReminders = onSnapshot(qReminders, (snapshot) => {
      const newReminders: Reminder[] = [];
      snapshot.forEach(doc => {
        newReminders.push({ id: doc.id, ...doc.data() } as Reminder);
      });
      setReminders(newReminders);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/reminders`));

    // Optimization: Only fetch meals for the current month
    const qMeals = query(
      collection(db, `children/${childId}/meals`),
      where('date', '>=', monthStartStr),
      where('date', '<=', monthEndStr)
    );

    const unsubscribeMeals = onSnapshot(qMeals, (snapshot) => {
      const newMeals: Meal[] = [];
      snapshot.forEach(doc => {
        newMeals.push({ id: doc.id, ...doc.data() } as Meal);
      });
      setMeals(newMeals);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/meals`));

    return () => {
      unsubscribeDays();
      unsubscribeAppointments();
      unsubscribeAgreements();
      unsubscribeReminders();
      unsubscribeMeals();
    };
  }, [childId, parentIds]);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewingAgreement, setViewingAgreement] = useState<Agreement | null>(null);

  const userColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    Object.keys(users).sort().forEach((uid, index) => {
      map[uid] = PARENT_COLORS[index % PARENT_COLORS.length];
    });
    return map;
  }, [users]);

  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  
  const parentSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    daysInMonth.forEach(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const assignedTo = days[dateStr]?.assignedTo;
      if (assignedTo) {
        counts[assignedTo] = (counts[assignedTo] || 0) + 1;
      }
    });
    
    // Get unique parents from days or current user
    const parentIds = new Set([...Object.keys(counts), currentUser.uid]);
    return Array.from(parentIds).map(uid => ({
      uid,
      name: users[uid]?.displayName || 'Padre/Madre',
      photoURL: users[uid]?.photoURL,
      count: counts[uid] || 0
    }));
  }, [days, users, daysInMonth, currentUser.uid]);

  const upcomingAppointments = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return appointments
      .filter(a => !isAfter(today, new Date(a.date + 'T12:00:00')))
      .sort((a, b) => new Date(a.date + 'T12:00:00').getTime() - new Date(b.date + 'T12:00:00').getTime())
      .slice(0, 3);
  }, [appointments]);

  const pendingReminders = useMemo(() => {
    return reminders
      .filter(t => t.status === 'pending')
      .sort((a, b) => new Date(a.dueDate + 'T12:00:00').getTime() - new Date(b.dueDate + 'T12:00:00').getTime())
      .slice(0, 3);
  }, [reminders]);

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  const selectedDayAssignment = days[selectedDateStr];
  const selectedDayAppointments = appointments.filter(a => a.date === selectedDateStr);
  const selectedDayReminders = reminders.filter(r => r.dueDate === selectedDateStr);
  const selectedDayMeals = meals.filter(m => m.date === selectedDateStr);
  const selectedAssignedUser = selectedDayAssignment?.assignedTo ? users[selectedDayAssignment.assignedTo] : null;

  return (
    <SectionLayout title="Resumen General" fullWidth>
      <div className="space-y-4">

      <nav className="pappy-shortcuts" aria-label="Accesos de familia">
        {[[Calendar,'Calendario','calendar'],[UserIcon,'Perfil','profile'],[CheckSquare,'Recordatorios','reminders'],[Utensils,'Comidas','meals'],[Stethoscope,'Salud','medical'],[FileSignature,'Acuerdos','agreements'],[BookUser,'Contactos','contacts']].map(([Icon,label,id])=>{const ActionIcon=Icon as typeof Calendar;return <Button key={String(id)} onClick={()=>setActiveTab(String(id))}><ActionIcon size={18}/>{String(label)}</Button>;})}
      </nav>
      {/* Row 1: Appointments, Tasks, Agreements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Upcoming Appointments */}
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black text-gray-900">Próximas Citas</h3>
            <Stethoscope size={20} className="text-gray-400" />
          </div>
          <div className="space-y-4">
            {upcomingAppointments.length > 0 ? (
              upcomingAppointments.map(app => (
                <div key={app.id} className="flex gap-3 items-start p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="bg-white p-2 rounded-lg shadow-sm text-center min-w-12">
                    <div className="text-xs font-bold text-red-500 uppercase">{format(new Date(app.date + 'T12:00:00'), 'MMM', { locale: es })}</div>
                    <div className="text-lg font-bold text-gray-900">{format(new Date(app.date + 'T12:00:00'), 'd')}</div>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">{app.title}</h4>
                    <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                      <Clock size={12} /> {app.time || 'Sin hora'}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-gray-500 text-sm">
                No hay citas próximas
              </div>
            )}
          </div>
        </div>

        {/* Pending Reminders List */}
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black text-gray-900">Recordatorios Pendientes</h3>
            <CheckSquare size={20} className="text-gray-400" />
          </div>
          <div className="space-y-3">
            {pendingReminders.length > 0 ? (
              pendingReminders.map(reminder => (
                <div key={reminder.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
                  <div className="w-2 h-2 rounded-full bg-orange-400"></div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 text-sm truncate">{reminder.title}</h4>
                    <p className="text-xs text-gray-500">Para: {reminder.dueDate}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-gray-500 text-sm">
                No hay recordatorios pendientes
              </div>
            )}
          </div>
        </div>

        {/* Agreements List */}
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black text-gray-900">Acuerdos</h3>
            <FileSignature size={20} className="text-gray-400" />
          </div>
          <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
            {agreements.length > 0 ? (
              agreements.map(agreement => (
                <div 
                  key={agreement.id} 
                  onClick={() => setViewingAgreement(agreement)}
                  className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer group"
                >
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    agreement.status === 'accepted' ? "bg-green-500" : "bg-orange-400"
                  )}></div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 text-sm truncate group-hover:text-blue-600 transition-colors">{agreement.title}</h4>
                    <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">
                      {agreement.status === 'accepted' ? 'Aceptado' : 'Pendiente'}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-gray-400 text-sm italic">
                No hay acuerdos registrados
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Agreement Modal */}
      {viewingAgreement && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-300">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-3xl">
              <div>
                <h3 className="text-2xl font-black text-gray-900">{viewingAgreement.title}</h3>
                <div className="flex items-center gap-2 mt-1">
                  {viewingAgreement.status === 'accepted' ? (
                    <span className="flex items-center gap-1 text-green-600 font-bold text-xs uppercase tracking-widest bg-green-50 px-2 py-0.5 rounded-full border border-green-100">
                      <CheckCircle2 size={12} /> Aceptado
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-orange-600 font-bold text-xs uppercase tracking-widest bg-orange-50 px-2 py-0.5 rounded-full border border-orange-100">
                      <Clock size={12} /> Pendiente
                    </span>
                  )}
                </div>
              </div>
              <Button onClick={() => setViewingAgreement(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors text-gray-400">
                <X size={24} />
              </Button>
            </div>
            
            <div className="p-4 overflow-y-auto flex-1 space-y-8">
              <div className="prose max-w-none text-gray-800 whitespace-pre-wrap font-medium leading-relaxed">
                {viewingAgreement.content}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-gray-100">
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Fecha de Creación</p>
                  <p className="text-sm font-bold text-gray-900">
                    {viewingAgreement.createdAt ? format(new Date(viewingAgreement.createdAt), "d 'de' MMMM, yyyy", { locale: es }) : 'N/A'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Propuesto por: {users[viewingAgreement.proposedBy]?.displayName || 'Padre/Madre'}
                  </p>
                </div>

                {viewingAgreement.status === 'accepted' && (
                  <div className="bg-green-50 p-4 rounded-2xl border border-green-100">
                    <p className="text-xs font-black text-green-600 uppercase tracking-widest mb-1">Fecha de Aceptación</p>
                    <p className="text-sm font-bold text-green-700">
                      {viewingAgreement.acceptedAt ? format(new Date(viewingAgreement.acceptedAt), "d 'de' MMMM, yyyy", { locale: es }) : 'Aceptado por ambos'}
                    </p>
                    <div className="flex -space-x-2 mt-2">
                      {viewingAgreement.acceptedBy?.map(uid => (
                        <div key={uid} className="w-6 h-6 rounded-full border-2 border-white overflow-hidden" title={users[uid]?.displayName}>
                          {users[uid]?.photoURL ? (
                            <img src={users[uid].photoURL} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                              {users[uid]?.displayName?.charAt(0)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50/50 rounded-b-3xl">
              <Button 
                onClick={() => setViewingAgreement(null)}
                className="w-full py-4 bg-white border border-gray-200 text-gray-700 rounded-2xl font-bold hover:bg-gray-100 transition-all shadow-sm"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Row 2: Mini Calendar + Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-black text-gray-900">Vista Rápida del Calendario</h3>
            <div className="text-sm font-black text-gray-500 capitalize tracking-tight">{format(new Date(), 'MMMM yyyy', { locale: es })}</div>
          </div>
          <MonthCalendar month={format(new Date(),'yyyy-MM')} selectedDay={selectedDateStr}
            onSelectDay={date=>setSelectedDate(new Date(date+'T12:00:00'))}
            itemsForDay={date=>familyDayItems(date,{days,users,parentIds,appointments,reminders,meals})} footer={<span>Selecciona un día para ver su detalle.</span>}/>
        </div>

        {/* Selected Day Details */}
        <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-black tracking-tight text-gray-900 mb-4 flex items-center gap-2">
            <Calendar size={20} className="text-blue-500" />
            {format(selectedDate, 'd MMM yyyy', { locale: es })}
          </h3>

          {isHoliday(selectedDateStr) && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2 text-red-700">
              <Flag size={16} />
              <span className="text-xs font-bold">{isHoliday(selectedDateStr)?.name}</span>
            </div>
          )}
          
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase mb-2">Asignación</p>
              {selectedAssignedUser ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
                  {selectedAssignedUser.photoURL ? (
                    <img src={selectedAssignedUser.photoURL} alt="" className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-200 text-blue-700 flex items-center justify-center font-bold text-sm">
                      {selectedAssignedUser.displayName?.charAt(0)}
                    </div>
                  )}
                  <span className="text-sm font-bold text-blue-700">{selectedAssignedUser.displayName}</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-sm text-gray-500 italic">
                  Sin asignar
                </div>
              )}
            </div>

            {selectedDayAppointments.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase mb-2">Citas Médicas</p>
                <div className="space-y-2">
                  {selectedDayAppointments.map(app => (
                    <div key={app.id} className="p-3 rounded-xl bg-red-50 border border-red-100">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-red-700">{app.title}</p>
                        <Stethoscope size={14} className="text-red-400" />
                      </div>
                      <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                        <Clock size={12} /> {app.time || 'Sin hora'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDayReminders.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase mb-2">Recordatorios</p>
                <div className="space-y-2">
                  {selectedDayReminders.map(reminder => (
                    <div key={reminder.id} className={cn(
                      "p-3 rounded-xl border",
                      reminder.status === 'completed' ? "bg-gray-50 border-gray-200 opacity-60" : "bg-purple-50 border-purple-100"
                    )}>
                      <div className="flex items-center justify-between">
                        <p className={cn("text-sm font-bold", reminder.status === 'completed' ? "text-gray-500 line-through" : "text-purple-700")}>
                          {reminder.title}
                        </p>
                        <CheckSquare size={14} className={reminder.status === 'completed' ? "text-gray-400" : "text-purple-400"} />
                      </div>
                      {reminder.time && (
                        <p className="text-xs text-purple-600 mt-1 flex items-center gap-1">
                          <Clock size={12} /> {reminder.time}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDayMeals.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase mb-2">Comidas Planeadas</p>
                <div className="space-y-2">
                  {selectedDayMeals.map(meal => (
                    <div key={meal.id} className="p-3 rounded-xl bg-green-50 border border-green-100">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-green-700 capitalize">{meal.type}</p>
                        <Utensils size={14} className="text-green-400" />
                      </div>
                      <p className="text-xs text-green-700 mt-1 line-clamp-1">{meal.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDayAssignment?.notes && (
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase mb-2">Notas</p>
                <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-100 text-sm text-gray-700 leading-relaxed">
                  {selectedDayAssignment.notes}
                </div>
              </div>
            )}

            {!selectedAssignedUser && selectedDayAppointments.length === 0 && selectedDayReminders.length === 0 && selectedDayMeals.length === 0 && !selectedDayAssignment?.notes && (
              <div className="text-center py-8 text-gray-400 text-sm italic">
                No hay información registrada para este día.
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </SectionLayout>
  );
}

