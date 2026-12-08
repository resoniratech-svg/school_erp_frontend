'use client';

import { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  BookOpen,
  Briefcase,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  PartyPopper,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { useCalendarStore } from '@/stores/calendar.store';
import { EventType } from '@/types/calendar.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const EVENT_TYPE_META: Record<
  EventType,
  { label: string; color: string; bg: string; icon: React.ReactNode }
> = {
  holiday: {
    label: 'Holiday',
    color: 'text-red-600',
    bg: 'bg-red-500',
    icon: <PartyPopper className="w-4 h-4" />,
  },
  exam: {
    label: 'Examination',
    color: 'text-purple-600',
    bg: 'bg-purple-500',
    icon: <FileText className="w-4 h-4" />,
  },
  academic: {
    label: 'Academic',
    color: 'text-blue-600',
    bg: 'bg-blue-500',
    icon: <GraduationCap className="w-4 h-4" />,
  },
  event: {
    label: 'Event',
    color: 'text-green-600',
    bg: 'bg-green-500',
    icon: <BookOpen className="w-4 h-4" />,
  },
  meeting: {
    label: 'Meeting',
    color: 'text-orange-600',
    bg: 'bg-orange-500',
    icon: <Briefcase className="w-4 h-4" />,
  },
};

function formatTime(time?: string): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  const h = parseInt(hours, 10);
  if (Number.isNaN(h)) return time;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${minutes} ${ampm}`;
}

export default function StudentCalendarPage() {
  const { schoolId, schoolName } = useActiveTenant();
  const { allEvents } = useCalendarStore();

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [typeFilter, setTypeFilter] = useState<EventType | ''>('');

  const schoolEvents = useMemo(() => {
    return allEvents
      .filter((evt) => {
        if (!matchesTenantScope(evt, schoolId)) return false;
        if (typeFilter && evt.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [allEvents, schoolId, typeFilter]);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(monthEnd);

  const calendarDays = useMemo(() => {
    const list: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      list.push(d);
      d = addDays(d, 1);
    }
    return list;
  }, [gridStart, gridEnd]);

  const getEventsForDay = (day: Date) => {
    const dayStr = format(day, 'yyyy-MM-dd');
    return schoolEvents.filter((evt) => {
      const end = evt.endDate || evt.startDate;
      return dayStr >= evt.startDate && dayStr <= end;
    });
  };

  const monthPrefix = format(currentDate, 'yyyy-MM');
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const monthEvents = useMemo(() => {
    const monthStartStr = format(monthStart, 'yyyy-MM-dd');
    const monthEndStr = format(monthEnd, 'yyyy-MM-dd');
    return schoolEvents.filter((evt) => {
      const end = evt.endDate || evt.startDate;
      return evt.startDate <= monthEndStr && end >= monthStartStr;
    });
  }, [schoolEvents, monthStart, monthEnd]);

  const stats = useMemo(() => {
    return {
      total: schoolEvents.length,
      upcoming: schoolEvents.filter((e) => (e.endDate || e.startDate) >= todayStr)
        .length,
      holidays: monthEvents.filter((e) => e.type === 'holiday').length,
      exams: monthEvents.filter((e) => e.type === 'exam').length,
    };
  }, [schoolEvents, monthEvents, todayStr]);

  const visibleEvents = useMemo(() => {
    if (selectedDay) return getEventsForDay(selectedDay);
    return monthEvents;
  }, [selectedDay, monthEvents, schoolEvents]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Academic Calendar</h1>
          <p className="text-muted-foreground mt-1">
            School events, holidays, and exam schedules
            {schoolName ? ` for ${schoolName}` : ''}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setCurrentDate(new Date());
              setSelectedDay(null);
            }}
          >
            Today
          </Button>
          <select
            aria-label="Filter school events"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as EventType | '')}
            className="h-9 px-3 text-sm border rounded-lg bg-background font-medium"
          >
            <option value="">All Events</option>
            <option value="holiday">Holidays</option>
            <option value="exam">Examinations</option>
            <option value="academic">Academic</option>
            <option value="event">Events</option>
            <option value="meeting">Meetings</option>
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Total Events
            </p>
            <p className="text-2xl font-black mt-1">{stats.total}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Upcoming
            </p>
            <p className="text-2xl font-black mt-1 text-blue-600">{stats.upcoming}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Holidays ({format(currentDate, 'MMM')})
            </p>
            <p className="text-2xl font-black mt-1 text-red-600">{stats.holidays}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Exams ({format(currentDate, 'MMM')})
            </p>
            <p className="text-2xl font-black mt-1 text-purple-600">{stats.exams}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Calendar Grid */}
        <Card className="lg:col-span-2 border-none shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/20 border-b pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <h2 className="text-xl font-bold">
                  {format(currentDate, 'MMMM yyyy')}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>
              <span className="text-xs text-muted-foreground">
                {monthPrefix}
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div
                  key={d}
                  className="text-center text-xs font-bold uppercase text-muted-foreground py-2"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day) => {
                const inMonth = isSameMonth(day, currentDate);
                const dayEvents = getEventsForDay(day);
                const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;

                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() =>
                      setSelectedDay(isSelected ? null : day)
                    }
                    className={cn(
                      'aspect-square p-1 rounded-lg border-2 transition-all relative flex flex-col items-center justify-center',
                      !inMonth && 'opacity-35',
                      isToday(day)
                        ? 'bg-primary/10 border-primary'
                        : 'border-transparent hover:bg-muted/50',
                      isSelected && 'ring-2 ring-primary ring-offset-2'
                    )}
                  >
                    <span
                      className={cn(
                        'text-sm font-bold',
                        isToday(day) && 'text-primary'
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="absolute bottom-1 left-1 right-1 flex gap-0.5 justify-center">
                        {dayEvents.slice(0, 3).map((event, idx) => (
                          <div
                            key={idx}
                            className={`w-1.5 h-1.5 rounded-full ${EVENT_TYPE_META[event.type].bg}`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t">
              {Object.entries(EVENT_TYPE_META).map(([type, config]) => (
                <div key={type} className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${config.bg}`} />
                  <span className="text-xs font-medium text-muted-foreground">
                    {config.label}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* School Events List */}
        <Card className="border-none shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/20 border-b">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">
                  {selectedDay
                    ? format(selectedDay, 'dd MMM yyyy (EEEE)')
                    : `${format(currentDate, 'MMMM')} Events`}
                </CardTitle>
                <CardDescription>
                  {visibleEvents.length} event{visibleEvents.length === 1 ? '' : 's'}
                </CardDescription>
              </div>
              {selectedDay && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDay(null)}
                  className="text-xs"
                >
                  Show Month
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-[500px] overflow-y-auto">
            {visibleEvents.length === 0 ? (
              <div className="p-8 text-center">
                <CalendarIcon className="w-12 h-12 mx-auto text-muted-foreground/30" />
                <p className="mt-4 font-bold">No events</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedDay
                    ? 'No school events scheduled on this date.'
                    : 'No school events published for this month yet.'}
                </p>
              </div>
            ) : (
              <div className="divide-y">
                {visibleEvents.map((event) => {
                  const meta = EVENT_TYPE_META[event.type];
                  return (
                    <div key={event.id} className="p-4 space-y-2">
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${meta.bg}/10 ${meta.color}`}>
                          {meta.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <Badge className={`${meta.bg} text-white text-[10px] mb-1`}>
                            {meta.label}
                          </Badge>
                          <p className="font-bold text-sm">{event.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {format(parseISO(event.startDate), 'dd MMM yyyy')}
                            {event.endDate && event.endDate !== event.startDate
                              ? ` – ${format(parseISO(event.endDate), 'dd MMM yyyy')}`
                              : ''}
                          </p>
                          {event.description && (
                            <p className="text-xs text-muted-foreground mt-1.5">
                              {event.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {event.isAllDay
                                ? 'All Day'
                                : `${formatTime(event.startTime)} - ${formatTime(event.endTime)}`}
                            </span>
                            {event.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {event.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
