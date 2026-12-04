import {InputControl, TextareaControl} from '../../form-controls.tsx';
import { MonthCalendar } from '../../month-calendar.tsx';
import { familyDayItems } from '../calendar-items.ts';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect, useMemo } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek, addWeeks, addDays, isBefore, isAfter } from 'date-fns';
import { es } from 'date-fns/locale';
import { collection, onSnapshot, doc, setDoc, getDocs, writeBatch, query, where } from '../local-db.ts';
import { db } from '../local-db.ts';
import { DayAssignment, Appointment, User, OperationType, Reminder, MedicalExam } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, Users, Stethoscope, CheckSquare, RefreshCw, Flag, ChevronRight as ChevronRightIcon, Plus } from 'lucide-react';
import { SectionLayout } from './SectionLayout.tsx';
import { isHoliday } from '../constants/holidays.ts';

const PARENT_COLORS = [
  'bg-blue-50 border-blue-100',
  'bg-green-50 border-green-100',
  'bg-purple-50 border-purple-100',
  'bg-orange-50 border-orange-100',
  'bg-pink-50 border-pink-100'
];

export function CalendarView({ currentUser, childId, parentIds }: { currentUser: any, childId: string, parentIds: string[] }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [days, setDays] = useState<Record<string, DayAssignment>>({});
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [exams, setExams] = useState<MedicalExam[]>([]);
  const [users, setUsers] = useState<Record<string, User>>({});
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [activePanelView, setActivePanelView] = useState<'upcoming' | 'details'>('upcoming');
  const [notes, setNotes] = useState('');
  const [notesVersion,setNotesVersion]=useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly' | 'biweekly'>('none');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<string>(format(addMonths(new Date(), 3), 'yyyy-MM-dd'));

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
  }, [childId, parentIds]);

  useEffect(() => {
    if (selectedDate) {
      setActivePanelView('details');
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!childId) return;

    // Optimization: Only fetch data for the current month view (including buffer for start/end of week)
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    
    const startStr = format(startDate, 'yyyy-MM-dd');
    const endStr = format(endDate, 'yyyy-MM-dd');

    const qDays = query(
      collection(db, `children/${childId}/days`),
      where('date', '>=', startStr),
      where('date', '<=', endStr)
    );

    const unsubscribeDays = onSnapshot(qDays, (snapshot) => {
      const newDays: Record<string, DayAssignment> = {};
      snapshot.forEach(doc => {
        newDays[doc.id] = doc.data() as DayAssignment;
      });
      setDays(newDays);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/days`));

    const qApps = query(
      collection(db, `children/${childId}/appointments`),
      where('date', '>=', startStr),
      where('date', '<=', endStr)
    );

    const unsubscribeAppointments = onSnapshot(qApps, (snapshot) => {
      const newApps: Appointment[] = [];
      snapshot.forEach(doc => {
        newApps.push({ id: doc.id, ...doc.data() } as Appointment);
      });
      setAppointments(newApps);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/appointments`));

    const qReminders = query(
      collection(db, `children/${childId}/reminders`),
      where('dueDate', '>=', startStr),
      where('dueDate', '<=', endStr)
    );

    const unsubscribeReminders = onSnapshot(qReminders, (snapshot) => {
      const newReminders: Reminder[] = [];
      snapshot.forEach(doc => {
        newReminders.push({ id: doc.id, ...doc.data() } as Reminder);
      });
      setReminders(newReminders);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/reminders`));

    const qExams = query(
      collection(db, `children/${childId}/exams`),
      where('date', '>=', startStr),
      where('date', '<=', endStr)
    );

    const unsubscribeExams = onSnapshot(qExams, (snapshot) => {
      const newExams: MedicalExam[] = [];
      snapshot.forEach(doc => {
        newExams.push({ id: doc.id, ...doc.data() } as MedicalExam);
      });
      setExams(newExams);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/exams`));

    return () => {
      unsubscribeDays();
      unsubscribeAppointments();
      unsubscribeReminders();
      unsubscribeExams();
    };
  }, [childId, currentDate]);

  const userColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    Object.keys(users).sort().forEach((uid, index) => {
      map[uid] = PARENT_COLORS[index % PARENT_COLORS.length];
    });
    return map;
  }, [users]);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const dateFormat = "yyyy-MM-dd";

  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const handleAssignDay = async (date: Date, assignedTo: string | undefined) => {
    const batch = writeBatch(db);
    let current = date;
    const endLimit = recurrence === 'none' ? date : new Date(recurrenceEndDate + 'T12:00:00');
    
    const dateStr = format(date, dateFormat);
    
    try {
      if (recurrence === 'none') {
        const dayRef = doc(db, `children/${childId}/days`, dateStr);
        await setDoc(dayRef, {
          date: dateStr,
          assignedTo: assignedTo || null,
          notes: days[dateStr]?.notes || ''
        }, { merge: true });
      } else {
        while (isBefore(current, endLimit) || isSameDay(current, endLimit)) {
          const dStr = format(current, dateFormat);
          const dayRef = doc(db, `children/${childId}/days`, dStr);
          batch.set(dayRef, {
            date: dStr,
            assignedTo: assignedTo || null,
            notes: days[dStr]?.notes || ''
          }, { merge: true });
          
          if (recurrence === 'daily') current = addDays(current, 1);
          else if (recurrence === 'weekly') current = addWeeks(current, 1);
          else if (recurrence === 'biweekly') current = addWeeks(current, 2);
          else break;
          
          // Safety break to prevent infinite loops if dates are weird
          if (isAfter(current, addMonths(date, 24))) break;
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `children/${childId}/days`);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedDate) return;
    const dateStr = format(selectedDate, dateFormat);
    const dayRef = doc(db, `children/${childId}/days`, dateStr);
    try {
      const saved=await setDoc(dayRef, {
        date: dateStr,
        assignedTo: days[dateStr]?.assignedTo || null,
        notes
      }, { merge: true, version:notesVersion });
      setNotesVersion(saved.version);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `children/${childId}/days/${dateStr}`);
    }
  };

  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const parentCounts: Record<string, number> = {};
  daysInMonth.forEach(day => {
    const dateStr = format(day, dateFormat);
    const assignedTo = days[dateStr]?.assignedTo;
    if (assignedTo) {
      parentCounts[assignedTo] = (parentCounts[assignedTo] || 0) + 1;
    }
  });

  const selectedDateStr = selectedDate ? format(selectedDate, dateFormat) : null;
  const selectedDayAssignment = selectedDateStr ? days[selectedDateStr] : null;
  const selectedAssignedUser = selectedDayAssignment?.assignedTo ? users[selectedDayAssignment.assignedTo] : null;
  const selectedDayAppointments = selectedDateStr ? appointments.filter(a => a.date === selectedDateStr) : [];
  const selectedDayExams = selectedDateStr ? exams.filter(e => e.date === selectedDateStr) : [];

  const upcomingEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = format(today, dateFormat);

    const apps = appointments
      .filter(a => a.date >= todayStr)
      .map(a => ({ id: a.id, title: a.title, date: a.date, type: 'appointment', time: a.time }));
    
    const rems = reminders
      .filter(r => r.dueDate >= todayStr && r.status === 'pending')
      .map(r => ({ id: r.id, title: r.title, date: r.dueDate, type: 'reminder', time: r.time }));

    const exms = exams
      .filter(e => e.date >= todayStr)
      .map(e => ({ id: e.id, title: e.title, date: e.date, type: 'exam', time: e.time }));

    return [...apps, ...rems, ...exms]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 8);
  }, [appointments, reminders, exams]);

  return (
    <SectionLayout
      title="Calendario de Custodia"
      subtitle={`Resumen de días para ${format(currentDate, 'MMMM yyyy', { locale: es })}`}
    >
      <div className="space-y-6">
        {/* Parent Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
          {(Object.values(users) as User[]).map((parent, idx) => (
            <div key={parent.uid} className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4 transition-all hover:shadow-md">
              <div className="relative">
                {parent.photoURL ? (
                  <img src={parent.photoURL} alt={parent.displayName} className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xl border-2 border-white shadow-sm">
                    {parent.displayName?.charAt(0)}
                  </div>
                )}
                <div className={cn(
                  "absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white",
                  idx === 0 ? 'bg-blue-500' : 'bg-emerald-500'
                )}></div>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Padre/Madre</p>
                <h4 className="font-bold text-gray-900 truncate">{parent.displayName}</h4>
                <p className="text-sm font-semibold text-blue-600">{parentCounts[parent.uid] || 0} días este mes</p>
              </div>
            </div>
          ))}
        </div>
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Left Column: Calendar */}
        <div className="w-full lg:w-2/3 bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <Button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <ChevronLeft size={20} />
            </Button>
            <h3 className="text-xl font-black tracking-tight text-gray-900 capitalize">
              {format(currentDate, 'MMMM yyyy', { locale: es })}
            </h3>
            <Button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <ChevronRight size={20} />
            </Button>
          </div>

          <MonthCalendar month={format(currentDate,'yyyy-MM')} selectedDay={selectedDate?format(selectedDate,'yyyy-MM-dd'):undefined}
            onSelectDay={date=>{setSelectedDate(new Date(date+'T12:00:00'));setNotes(days[date]?.notes??'');setIsMenuOpen(false);}}
            itemsForDay={date=>familyDayItems(date,{days,users,parentIds,appointments,reminders,exams})} footer={<span>Cuidado, citas, exámenes y recordatorios</span>}/>
        </div>

        {/* Right Column: Toggleable Panel */}
        <div className="w-full lg:w-1/3">
          <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden sticky top-6">
            {/* Toggle Header */}
            <div className="p-2 border-b border-gray-100 flex gap-2">
              <Button
                onClick={() => setActivePanelView('upcoming')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all",
                  activePanelView === 'upcoming' 
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-100" 
                    : "text-gray-500 hover:bg-gray-50"
                )}
              >
                <Clock size={16} /> Próximos
              </Button>
              <Button
                onClick={() => setActivePanelView('details')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all",
                  activePanelView === 'details' 
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-100" 
                    : "text-gray-500 hover:bg-gray-50",
                  !selectedDate && "opacity-30 cursor-not-allowed"
                )}
                disabled={!selectedDate}
              >
                <Flag size={16} /> Detalles
                {selectedDate && activePanelView !== 'details' && (
                  <span className="flex h-2 w-2 rounded-full bg-blue-300">
                    <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-blue-400 opacity-75"></span>
                  </span>
                )}
              </Button>
            </div>

            <div className="p-4">
              <>
                {activePanelView === 'upcoming' ? (
                  <div
                    key="upcoming"
                    className="space-y-6"
                  >
                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                      <Clock className="text-blue-500" size={24} />
                      Eventos Cercanos
                    </h3>
                    
                    <div className="space-y-4">
                      {upcomingEvents.length > 0 ? (
                        upcomingEvents.map((event) => (
                          <div 
                            key={`${event.type}-${event.id}`}
                            onClick={() => setSelectedDate(new Date(event.date + 'T12:00:00'))}
                            className="group flex gap-4 p-4 rounded-2xl bg-gray-50 border border-transparent hover:border-blue-200 hover:bg-blue-50/50 transition-all cursor-pointer"
                          >
                            <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-110",
                              event.type === 'appointment' ? "bg-purple-100 text-purple-600" : 
                              event.type === 'exam' ? "bg-red-100 text-red-600" : "bg-orange-100 text-orange-600"
                            )}>
                              {event.type === 'appointment' ? <Stethoscope size={24} /> : 
                               event.type === 'exam' ? <Plus size={24} /> : <CheckSquare size={24} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex justify-between items-start mb-1">
                                <p className="text-xs font-black uppercase tracking-widest text-gray-400">
                                  {format(new Date(event.date + 'T12:00:00'), "d 'de' MMM", { locale: es })}
                                </p>
                                {event.time && (
                                  <span className="text-xs font-bold text-gray-500 flex items-center gap-1">
                                    <Clock size={10} /> {event.time}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-bold text-gray-900 group-hover:text-blue-700 transition-colors truncate">
                                {event.title}
                              </h4>
                            </div>
                            <ChevronRightIcon size={16} className="text-gray-300 group-hover:text-blue-400 self-center" />
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                          <CalendarIcon size={40} className="mx-auto mb-3 opacity-20" />
                          <p className="text-sm font-medium">No hay eventos próximos</p>
                        </div>
                      )}
                    </div>
                    
                    <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                      <p className="text-xs text-blue-700 text-center font-medium">
                        Toca cualquier día en el calendario para gestionar su custodia y notas.
                      </p>
                    </div>
                  </div>
                ) : selectedDate && (
                  <div
                    key="details"
                  >
                    <h3 className="text-xl font-black text-gray-900 mb-6 capitalize flex items-center gap-2">
                      <CalendarIcon className="text-blue-500" size={24} />
                      {format(selectedDate, 'EEEE, d MMMM yyyy', { locale: es })}
                    </h3>
                    
                    {isHoliday(selectedDateStr!) && (
                      <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-3 text-red-700">
                        <Flag size={20} className="shrink-0" />
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider">Día Festivo (Colombia)</p>
                          <p className="font-bold">{isHoliday(selectedDateStr!)?.name}</p>
                        </div>
                      </div>
                    )}
                    
                    <div className="mb-6">
                      <label className="block text-sm font-black text-gray-400 uppercase tracking-widest mb-3">Custodia</label>
                      <div className="flex flex-col gap-3">
                        <div className="relative">
                          <Button 
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className={cn(
                              "flex items-center gap-2 px-4 py-3 rounded-2xl border text-sm font-bold transition-all w-full justify-between shadow-sm",
                              selectedAssignedUser ? userColorMap[selectedAssignedUser.uid] : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              {selectedAssignedUser ? (
                                <>
                                  {selectedAssignedUser.photoURL ? (
                                    <img src={selectedAssignedUser.photoURL} alt="" className="w-7 h-7 rounded-full shadow-sm" referrerPolicy="no-referrer" />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-white/50 flex items-center justify-center text-xs font-black">
                                      {selectedAssignedUser.displayName?.charAt(0)}
                                    </div>
                                  )}
                                  {selectedAssignedUser.displayName}
                                </>
                              ) : (
                                "Sin asignar"
                              )}
                            </div>
                            <ChevronRightIcon size={16} className={cn("transition-transform", isMenuOpen && "rotate-90")} />
                          </Button>

                          {isMenuOpen && (
                            <div className="absolute top-full left-0 mt-2 w-full bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-20">
                              <Button
                                onClick={() => { handleAssignDay(selectedDate, undefined); setIsMenuOpen(false); }}
                                className="w-full text-left px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <div className="w-7 h-7 rounded-full bg-gray-100 border border-gray-200 border-dashed" />
                                Sin asignar
                              </Button>
                              {(Object.values(users) as User[]).map((u: User) => (
                                <Button
                                  key={u.uid}
                                  onClick={() => { handleAssignDay(selectedDate, u.uid); setIsMenuOpen(false); }}
                                  className="w-full text-left px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                >
                                  {u.photoURL ? (
                                    <img src={u.photoURL} alt="" className="w-7 h-7 rounded-full shadow-sm" referrerPolicy="no-referrer" />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs font-black">
                                      {u.displayName?.charAt(0)}
                                    </div>
                                  )}
                                  {u.displayName}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button 
                            onClick={() => setRecurrence('none')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all",
                              recurrence === 'none' ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                            )}
                          >
                            No repetir
                          </Button>
                          <Button 
                            onClick={() => setRecurrence('weekly')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all flex items-center gap-1.5",
                              recurrence === 'weekly' ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                            )}
                          >
                            <RefreshCw size={12} /> Semanal
                          </Button>
                          <Button 
                            onClick={() => setRecurrence('biweekly')}
                            className={cn(
                              "px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all flex items-center gap-1.5",
                              recurrence === 'biweekly' ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                            )}
                          >
                            <RefreshCw size={12} /> 15 días
                          </Button>
                        </div>
                        
                        {recurrence !== 'none' && (
                          <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 space-y-3">
                            <div className="flex items-center gap-2 text-blue-700 font-black text-xs uppercase tracking-wider">
                              <RefreshCw size={14} /> Configurar Repetición
                            </div>
                            <div className="space-y-2">
                              <label className="block text-xs font-bold text-blue-600 uppercase tracking-wider">Hasta el día:</label>
                              <InputControl
                                type="date" 
                                value={recurrenceEndDate}
                                onChange={(e) => setRecurrenceEndDate(e.target.value)}
                                className="w-full bg-white border border-blue-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                              />
                            </div>
                            <p className="text-xs text-blue-500 italic font-medium">
                              Se repetirá {recurrence === 'weekly' ? 'cada semana' : 'cada 15 días'} hasta el {format(new Date(recurrenceEndDate + 'T12:00:00'), 'd/MM/yyyy')}.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mb-6">
                      <label className="block text-sm font-black text-gray-400 uppercase tracking-widest mb-3">Notas</label>
                      <TextareaControl
                        aria-label="Notas del día" value={notes} onFocus={()=>setNotesVersion(selectedDateStr ? days[selectedDateStr]?.__localVersion??0 : 0)}
                        onChange={(e) => setNotes(e.target.value)}
                        onBlur={handleSaveNotes}
                        className="w-full bg-gray-50 border-0 rounded-2xl p-4 h-32 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all outline-none resize-none text-sm font-medium"
                        placeholder="Escribe notas sobre este día..."
                      />
                    </div>

                    {(selectedDayAppointments.length > 0 || selectedDayExams.length > 0) && (
                      <div className="space-y-6">
                        {selectedDayAppointments.length > 0 && (
                          <div>
                            <label className="block text-sm font-black text-gray-400 uppercase tracking-widest mb-3">Citas Médicas</label>
                            <div className="space-y-3">
                              {selectedDayAppointments.map(app => (
                                <div key={app.id} className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                                  <div className="font-bold text-blue-700 text-sm mb-1 uppercase tracking-tight">{app.title}</div>
                                  <div className="flex flex-wrap gap-4">
                                    {app.time && (
                                      <div className="flex items-center gap-1 text-xs text-blue-600 font-medium">
                                        <Clock size={14} /> {app.time}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedDayExams.length > 0 && (
                          <div>
                            <label className="block text-sm font-black text-gray-400 uppercase tracking-widest mb-3">Exámenes Médicos</label>
                            <div className="space-y-3">
                              {selectedDayExams.map(exam => (
                                <div key={exam.id} className="bg-red-50 border border-red-100 rounded-2xl p-4">
                                  <div className="flex justify-between items-start mb-1">
                                    <div className="font-bold text-red-700 text-sm uppercase tracking-tight">{exam.title}</div>
                                    <Plus size={14} className="text-red-400" />
                                  </div>
                                  <div className="flex flex-wrap gap-4">
                                    {exam.time && (
                                      <div className="flex items-center gap-1 text-xs text-red-600 font-medium">
                                        <Clock size={14} /> {exam.time}
                                      </div>
                                    )}
                                    {exam.clinic && (
                                      <div className="flex items-center gap-1 text-xs text-red-600 font-medium italic">
                                        <MapPin size={14} /> {exam.clinic}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            </div>
          </div>
        </div>
      </div>
    </div>
  </SectionLayout>
);
}

