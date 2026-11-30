import type { CalendarItem } from '../month-calendar.tsx';
import type { Appointment, DayAssignment, Meal, MedicalExam, Reminder, User } from './types.ts';
import { isHoliday } from './constants/holidays.ts';
export function familyDayItems(date:string,{days,users,parentIds,appointments,reminders,meals=[],exams=[]}:{days:Record<string,DayAssignment>;users:Record<string,User>;parentIds:string[];appointments:Appointment[];reminders:Reminder[];meals?:Meal[];exams?:MedicalExam[]}):CalendarItem[] {
  const assignment=days[date],holiday=isHoliday(date),items:CalendarItem[]=[];
  if(assignment?.assignedTo)items.push({id:'care-'+date,title:users[assignment.assignedTo]?.displayName??'Responsable',typeLabel:'Cuidado',color:parentIds.indexOf(assignment.assignedTo)%2?'var(--color-success)':'var(--color-info)'});
  if(holiday)items.push({id:'holiday-'+date,title:holiday.name,typeLabel:'Festivo',color:'var(--color-warning)'});
  if(assignment?.notes)items.push({id:'notes-'+date,title:'Notas del día',typeLabel:'Notas',color:'var(--color-muted)'});
  items.push(...appointments.filter(r=>r.date===date).map(r=>({id:'appointment-'+r.id,title:r.title,typeLabel:'Cita',color:'var(--color-medical)'})));
  items.push(...exams.filter(r=>r.date===date).map(r=>({id:'exam-'+r.id,title:r.title,typeLabel:'Examen',color:'var(--color-medical)',completed:r.status==='completed'})));
  items.push(...reminders.filter(r=>r.dueDate===date&&r.status==='pending').map(r=>({id:'reminder-'+r.id,title:r.title,typeLabel:'Recordatorio',color:'var(--color-reminder)'})));
  items.push(...meals.filter(r=>r.date===date).map(r=>({id:'meal-'+r.id,title:r.description,typeLabel:r.type,color:'var(--color-success)'})));
  return items;
}
