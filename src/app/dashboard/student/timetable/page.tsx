'use client';

import { useMemo } from 'react';
import { Clock, MapPin, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import {
  normalizeTimetableClassKey,
  TIMETABLE_DAYS,
  useTimetableStore,
} from '@/stores/timetable.store';
import { mockTimeTable } from '@/data/student-mock';

export default function StudentTimetablePage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const { timetables } = useTimetableStore();

  const studentClass = user?.assignedClass || '';
  const liveTimetable = useMemo(() => {
    if (!schoolId || !studentClass) return null;
    const expectedId = `${schoolId}::${normalizeTimetableClassKey(studentClass)}`;
    return timetables.find((t) => t.id === expectedId) || null;
  }, [timetables, schoolId, studentClass]);

  // If logged into a tenant school with a class, show live class timetable (or empty notice if not set yet)
  if (schoolId && studentClass) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Class Timetable</h1>
          <p className="text-muted-foreground">
            Weekly schedule for {studentClass}
            {schoolName ? ` (${schoolName})` : ''}
          </p>
        </div>

        {!liveTimetable ? (
          <div className="bg-card rounded-xl border shadow-sm p-10 text-center space-y-2">
            <Clock className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <p className="font-medium">No timetable published for {studentClass} yet</p>
            <p className="text-sm text-muted-foreground">
              Once the class teacher sets the timetable for {studentClass}, it will appear here.
            </p>
          </div>
        ) : (
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-primary/5">
                  <tr>
                    <th className="px-6 py-4 text-left font-semibold text-primary min-w-[130px]">
                      Day / Time
                    </th>
                    {liveTimetable.timeSlots.map((time) => (
                      <th
                        key={time}
                        className="px-4 py-4 text-center font-medium text-muted-foreground min-w-[150px]"
                      >
                        <div className="flex flex-col items-center gap-1">
                          <Clock className="w-4 h-4 text-primary" />
                          <span>{time}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {TIMETABLE_DAYS.map((day) => (
                    <tr key={day} className="hover:bg-muted/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-primary">{day}</td>
                      {liveTimetable.timeSlots.map((timeSlot) => {
                        const cell = liveTimetable.grid[day]?.[timeSlot] || {
                          type: 'FREE',
                          subject: 'Free Period',
                        };
                        const isBreak = cell.type === 'BREAK';
                        const isFree = cell.type === 'FREE';

                        return (
                          <td key={timeSlot} className="p-2">
                            <div
                              className={cn(
                                'flex flex-col items-center justify-center p-3 rounded-lg text-center min-h-[72px]',
                                isBreak
                                  ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                                  : isFree
                                    ? 'bg-muted/40 text-muted-foreground italic'
                                    : 'bg-secondary/50'
                              )}
                            >
                              <span className="font-semibold">
                                {isBreak
                                  ? 'Break Time'
                                  : isFree
                                    ? 'Free Period'
                                    : cell.subject}
                              </span>
                              {!isBreak && !isFree && (cell.room || cell.teacherName) && (
                                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground mt-1">
                                  {cell.room && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <MapPin className="w-3 h-3" />
                                      {cell.room}
                                    </span>
                                  )}
                                  {cell.teacherName && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <User className="w-3 h-3" />
                                      {cell.teacherName}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Fallback mock timetable when not linked to a tenant school/class
  const hours = ['09:00', '10:00', '11:00', '12:00', '01:00', '02:00', '03:00'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Class Timetable</h1>
        <p className="text-muted-foreground">Weekly schedule for Class 10-A</p>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-primary/5">
              <tr>
                <th className="px-6 py-4 text-left font-semibold text-primary">Day / Time</th>
                {hours.map((time, i) => (
                  <th
                    key={i}
                    className="px-6 py-4 text-center font-medium text-muted-foreground min-w-[120px]"
                  >
                    <div className="flex flex-col items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{time}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {Object.entries(mockTimeTable).map(([day, subjects]) => (
                <tr key={day} className="hover:bg-muted/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-primary">{day}</td>
                  {subjects.map((subject, index) => (
                    <td key={index} className="px-6 py-4 p-2">
                      <div
                        className={`
                          flex flex-col items-center justify-center p-3 rounded-lg text-center h-full
                          ${
                            subject === 'Break'
                              ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                              : subject === 'Sports' || subject === 'Games'
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30'
                                : subject === 'Library'
                                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30'
                                  : 'bg-secondary/50 hover:bg-secondary'
                          }
                        `}
                      >
                        <span className="font-semibold">{subject}</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
