'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { BookOpen, Calendar, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { matchesAcademicYearScope } from '@/stores/school.store';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { useSchoolClasses } from '@/hooks/useSchoolClasses';
import { useHomeworkStore } from '@/stores/homework.store';
import { Badge } from '@/components/ui/badge';

export default function StudentDiaryPage() {
  const {
    schoolName,
    studentAcademicYear,
    studentName,
    studentClass,
    studentClassWithYear,
    rollNo,
    classSubjects,
  } = useParentStudentData();
  const { matchesClass } = useSchoolClasses(studentAcademicYear);
  const { homeworks } = useHomeworkStore();
  const [selectedDate, setSelectedDate] = useState(
    format(new Date(), 'yyyy-MM-dd')
  );

  const diaryEntries = useMemo(() => {
    const matchingHomework = homeworks.filter(
      (hw) =>
        hw.date === selectedDate &&
        matchesAcademicYearScope(hw, studentAcademicYear) &&
        (!studentClass || matchesClass(hw.class, studentClass))
    );

    if (matchingHomework.length > 0) {
      return matchingHomework;
    }

    return [];
  }, [homeworks, selectedDate, studentAcademicYear, studentClass, matchesClass]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-primary/10 to-transparent p-6 rounded-2xl border">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Daily Class Diary
            </h1>
            {studentClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {studentName} • {studentClassWithYear}
                {rollNo ? ` • Roll #${rollNo}` : ''}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Homework and class updates for {studentClassWithYear || 'your class'}
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-background px-3 py-2 rounded-xl border shadow-sm">
          <Calendar className="w-4 h-4 text-primary" />
          <input
            type="date"
            aria-label="Class diary date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="bg-transparent text-sm font-semibold focus:outline-none"
          />
        </div>
      </div>

      {diaryEntries.length === 0 ? (
        <div className="bg-card rounded-2xl border p-12 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <div>
            <p className="font-semibold">
              No homework posted for {studentClassWithYear || 'this class'} on{' '}
              {format(new Date(selectedDate), 'dd MMM yyyy')}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {classSubjects.length > 0
                ? `Subjects configured: ${classSubjects.map((s) => s.name).join(', ')}`
                : 'Any homework assigned by your class teacher will appear here.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {diaryEntries.map((item) => (
            <div
              key={item.id}
              className="bg-card p-6 rounded-2xl border border-l-4 border-l-primary shadow-sm"
            >
              <div className="flex flex-col md:flex-row gap-4 justify-between">
                <div className="flex gap-4 items-start">
                  <div
                    className={cn(
                      'p-3 rounded-xl flex items-center justify-center shrink-0',
                      item.type === 'Homework'
                        ? 'bg-purple-100 text-purple-600'
                        : 'bg-blue-100 text-blue-600'
                    )}
                  >
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 mb-1">
                      <h3 className="font-bold text-lg">{item.subject}</h3>
                      <Badge variant="outline" className="text-[11px]">
                        {item.type}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-foreground/80 mb-1">
                      {item.title}
                    </p>
                    {item.teacherName && (
                      <p className="text-xs text-muted-foreground mb-1">
                        Assigned by: <span className="font-medium">{item.teacherName}</span>
                      </p>
                    )}
                    <p className="text-sm text-foreground">{item.content}</p>
                    {item.dueDate && (
                      <p className="text-xs text-red-600 font-semibold mt-2">
                        Due: {format(new Date(item.dueDate), 'dd MMM yyyy')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1 self-start">
                  <Calendar className="w-3.5 h-3.5" />
                  {format(new Date(item.date), 'dd MMM yyyy')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
