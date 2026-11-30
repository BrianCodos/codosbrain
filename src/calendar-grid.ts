// Builds a month view as full weeks (Monday-first), including the leading/
// trailing days from adjacent months needed to complete the first/last row -
// no date library in this project (see TrashBudgetsView.tsx's day-diffing),
// so this is plain Date math.
export interface CalendarDay {
    date: Date;
    isCurrentMonth: boolean;
    isToday: boolean;
}

const toDateKey = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const dateKey = toDateKey;

export const getMonthGrid = (year: number, month: number): CalendarDay[][] => {
    const firstOfMonth = new Date(year, month, 1);
    // getDay(): 0=Sunday..6=Saturday - convert to Monday-first offset (0=Mon..6=Sun)
    const mondayFirstOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = mondayFirstOffset + daysInMonth;
    const numWeeks = Math.ceil(totalCells / 7);

    const gridStart = new Date(year, month, 1 - mondayFirstOffset);
    const todayKey = toDateKey(new Date());

    const weeks: CalendarDay[][] = [];
    const cursor = new Date(gridStart);

    for (let w = 0; w < numWeeks; w++) {
        const week: CalendarDay[] = [];
        for (let i = 0; i < 7; i++) {
            week.push({
                date: new Date(cursor),
                isCurrentMonth: cursor.getMonth() === month,
                isToday: toDateKey(cursor) === todayKey,
            });
            cursor.setDate(cursor.getDate() + 1);
        }
        weeks.push(week);
    }

    return weeks;
};
