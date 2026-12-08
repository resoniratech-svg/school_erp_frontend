'use client';

// Academic Calendar View
// ======================

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Plus,
  Clock,
  MapPin,
  X,
  GraduationCap,
  PartyPopper,
  FileText,
  Briefcase,
  Trash2,
} from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCalendarStore } from '@/stores/calendar.store';
import { EventPriority, EventType } from '@/types/calendar.types';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';

const eventTypeConfig: Record<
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
    icon: <CalendarIcon className="w-4 h-4" />,
  },
  meeting: {
    label: 'Meeting',
    color: 'text-orange-600',
    bg: 'bg-orange-500',
    icon: <Briefcase className="w-4 h-4" />,
  },
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatTime(time?: string): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  const h = parseInt(hours, 10);
  if (Number.isNaN(h)) return time;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${minutes} ${ampm}`;
}

export default function CalendarPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const {
    allEvents,
    events,
    summary,
    currentMonth,
    currentYear,
    selectedDate,
    dateEvents,
    isLoading,
    isSubmitting,
    fetchEvents,
    fetchSummary,
    createEvent,
    deleteEvent,
    setMonth,
    setSelectedDate,
  } = useCalendarStore();

  // Only School Admin can add or delete Academic Calendar events
  const canManageEvents = user?.role === 'SCHOOL_ADMIN';
  const [typeFilter, setTypeFilter] = useState<EventType | ''>('');

  // Add Event Modal
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: '',
    type: 'event' as EventType,
    priority: 'medium' as EventPriority,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    isAllDay: true,
    startTime: '09:00',
    endTime: '16:00',
    location: '',
    description: '',
  });

  useEffect(() => {
    fetchEvents({ type: typeFilter || undefined });
    fetchSummary();
  }, [fetchEvents, fetchSummary, schoolId, typeFilter, allEvents.length]);

  const filteredEvents = useMemo(() => {
    if (!typeFilter) return events;
    return events.filter((e) => e.type === typeFilter);
  }, [events, typeFilter]);

  const filteredDateEvents = useMemo(() => {
    if (!typeFilter) return dateEvents;
    return dateEvents.filter((e) => e.type === typeFilter);
  }, [dateEvents, typeFilter]);

  const getDaysInMonth = (month: number, year: number) =>
    new Date(year, month + 1, 0).getDate();

  const getFirstDayOfMonth = (month: number, year: number) =>
    new Date(year, month, 1).getDay();

  const generateCalendarDays = () => {
    const daysInMonth = getDaysInMonth(currentMonth, currentYear);
    const firstDay = getFirstDayOfMonth(currentMonth, currentYear);
    const days: (number | null)[] = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const getEventsForDay = (day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return filteredEvents.filter((event) => {
      const start = event.startDate;
      const end = event.endDate || event.startDate;
      return dateStr >= start && dateStr <= end;
    });
  };

  const handlePrevMonth = () => {
    const newMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const newYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    setMonth(newMonth, newYear);
  };

  const handleNextMonth = () => {
    const newMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const newYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    setMonth(newMonth, newYear);
  };

  const handleDateClick = (day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(dateStr);
  };

  const today = new Date();
  const isToday = (day: number) =>
    day === today.getDate() &&
    currentMonth === today.getMonth() &&
    currentYear === today.getFullYear();

  const calendarDays = generateCalendarDays();

  const openAddEventModal = () => {
    if (!canManageEvents) return;
    const baseDate = selectedDate || format(new Date(), 'yyyy-MM-dd');
    setEventForm({
      title: '',
      type: 'event',
      priority: 'medium',
      startDate: baseDate,
      endDate: baseDate,
      isAllDay: true,
      startTime: '09:00',
      endTime: '16:00',
      location: '',
      description: '',
    });
    setShowAddDialog(true);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageEvents) return;
    if (!eventForm.title.trim() || !eventForm.startDate) {
      toast.error('Please enter an event title and start date.');
      return;
    }

    const endDate =
      eventForm.endDate && eventForm.endDate >= eventForm.startDate
        ? eventForm.endDate
        : eventForm.startDate;

    const ok = await createEvent({
      tenantId: schoolId || undefined,
      title: eventForm.title.trim(),
      description: eventForm.description.trim(),
      type: eventForm.type,
      priority: eventForm.priority,
      startDate: eventForm.startDate,
      endDate,
      isAllDay: eventForm.isAllDay,
      startTime: eventForm.isAllDay ? undefined : eventForm.startTime,
      endTime: eventForm.isAllDay ? undefined : eventForm.endTime,
      location: eventForm.location.trim() || undefined,
      applicableRoles: ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
      applicableClasses: [],
    });

    if (ok) {
      toast.success(`Added "${eventForm.title.trim()}" to Academic Calendar`);
      setShowAddDialog(false);
    } else {
      toast.error('Failed to add event');
    }
  };

  const handleDeleteEvent = async (
    e: React.MouseEvent,
    eventId: string,
    title: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canManageEvents) return;
    await deleteEvent(eventId);
    toast.success(`Removed "${title}" from calendar`);
  };

  const sidebarEvents = selectedDate
    ? filteredDateEvents
    : filteredEvents.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Academic Calendar</h1>
          <p className="text-muted-foreground mt-1 font-medium">
            {canManageEvents
              ? `Add and manage school events, holidays, and examinations${schoolName ? ` at ${schoolName}` : ''}`
              : `School events, holidays, and examination dates${schoolName ? ` at ${schoolName}` : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setMonth(today.getMonth(), today.getFullYear());
              setSelectedDate(null);
            }}
          >
            Today
          </Button>
          {canManageEvents && (
            <Button className="gap-2" onClick={openAddEventModal}>
              <Plus className="w-4 h-4" />
              Add Event
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Total Events
            </p>
            <p className="text-2xl font-black mt-1">{summary?.totalEvents || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Upcoming
            </p>
            <p className="text-2xl font-black mt-1 text-blue-600">
              {summary?.upcomingEvents || 0}
            </p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Holidays This Month
            </p>
            <p className="text-2xl font-black mt-1 text-red-600">
              {summary?.holidaysThisMonth || 0}
            </p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-bold uppercase text-muted-foreground">
              Exams This Month
            </p>
            <p className="text-2xl font-black mt-1 text-purple-600">
              {summary?.examsThisMonth || 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <Card className="lg:col-span-2 border-none shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/20 border-b pb-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <h2 className="text-xl font-bold">
                  {MONTHS[currentMonth]} {currentYear}
                </h2>
                <Button variant="ghost" size="icon" onClick={handleNextMonth}>
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>
              <select
                aria-label="Filter calendar events by type"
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
          </CardHeader>
          <CardContent className="p-4">
            {/* Day headers */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {DAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-bold uppercase text-muted-foreground py-2"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return <div key={`empty-${index}`} className="aspect-square" />;
                }

                const dayEvents = getEventsForDay(day);
                const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = selectedDate === dateStr;

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleDateClick(day)}
                    className={`aspect-square p-1 rounded-lg border-2 transition-all hover:border-primary/50 relative
                      ${isToday(day) ? 'bg-primary/10 border-primary' : 'border-transparent hover:bg-muted/50'}
                      ${isSelected ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                  >
                    <span className={`text-sm font-bold ${isToday(day) ? 'text-primary' : ''}`}>
                      {day}
                    </span>
                    {dayEvents.length > 0 && (
                      <div className="absolute bottom-1 left-1 right-1 flex gap-0.5 justify-center">
                        {dayEvents.slice(0, 3).map((event, i) => (
                          <div
                            key={i}
                            className={`w-1.5 h-1.5 rounded-full ${eventTypeConfig[event.type].bg}`}
                          />
                        ))}
                        {dayEvents.length > 3 && (
                          <span className="text-[8px] font-bold text-muted-foreground">
                            +{dayEvents.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t">
              {Object.entries(eventTypeConfig).map(([type, config]) => (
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

        {/* Events Sidebar */}
        <Card className="border-none shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/20 border-b">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">
                  {selectedDate
                    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })
                    : `${MONTHS[currentMonth]} Events`}
                </CardTitle>
                <CardDescription>
                  {selectedDate
                    ? `${filteredDateEvents.length} event(s)`
                    : `${filteredEvents.length} event(s) this month`}
                </CardDescription>
              </div>
              {selectedDate && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedDate(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-[500px] overflow-y-auto">
            {isLoading ? (
              <div className="p-8 text-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : sidebarEvents.length === 0 ? (
              <div className="p-8 text-center">
                <CalendarIcon className="w-12 h-12 mx-auto text-muted-foreground/30" />
                <p className="mt-4 font-bold">No events</p>
                <p className="text-sm text-muted-foreground">
                  {selectedDate
                    ? 'No events scheduled on this date'
                    : canManageEvents
                      ? 'Click "+ Add Event" to add a school event'
                      : 'No events scheduled for this month'}
                </p>
              </div>
            ) : (
              <div className="divide-y">
                {sidebarEvents.map((event) => (
                  <Link
                    key={event.id}
                    href={`/dashboard/calendar/${event.id}`}
                    className="block p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-lg ${eventTypeConfig[event.type].bg}/10 ${eventTypeConfig[event.type].color}`}
                      >
                        {eventTypeConfig[event.type].icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <Badge
                            className={`${eventTypeConfig[event.type].bg} text-white text-[10px]`}
                          >
                            {eventTypeConfig[event.type].label}
                          </Badge>
                          {canManageEvents && (
                            <button
                              type="button"
                              onClick={(e) =>
                                handleDeleteEvent(e, event.id, event.title)
                              }
                              className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600"
                              title="Delete Event"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="font-bold text-sm truncate">{event.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {event.startDate}
                          {event.endDate && event.endDate !== event.startDate
                            ? ` to ${event.endDate}`
                            : ''}
                        </p>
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
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Event Modal (School Admin Only) */}
      {canManageEvents && (
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Academic Calendar Event</DialogTitle>
              <DialogDescription>
                This event will appear in the Academic Calendar module for your school&apos;s
                Teachers and Parents.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="calEventTitle">Event Title *</Label>
                <Input
                  id="calEventTitle"
                  required
                  placeholder="e.g. Annual Sports Day, Winter Holiday"
                  value={eventForm.title}
                  onChange={(e) =>
                    setEventForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="calEventType">Event Type *</Label>
                  <select
                    id="calEventType"
                    value={eventForm.type}
                    onChange={(e) =>
                      setEventForm((prev) => ({
                        ...prev,
                        type: e.target.value as EventType,
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="event">Event</option>
                    <option value="holiday">Holiday</option>
                    <option value="exam">Examination</option>
                    <option value="academic">Academic</option>
                    <option value="meeting">Meeting</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="calEventLocation">Location (Optional)</Label>
                  <Input
                    id="calEventLocation"
                    placeholder="e.g. School Auditorium"
                    value={eventForm.location}
                    onChange={(e) =>
                      setEventForm((prev) => ({
                        ...prev,
                        location: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="calEventStart">Start Date *</Label>
                  <Input
                    id="calEventStart"
                    type="date"
                    required
                    value={eventForm.startDate}
                    onChange={(e) =>
                      setEventForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                        endDate:
                          prev.endDate < e.target.value
                            ? e.target.value
                            : prev.endDate,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calEventEnd">End Date *</Label>
                  <Input
                    id="calEventEnd"
                    type="date"
                    required
                    min={eventForm.startDate}
                    value={eventForm.endDate}
                    onChange={(e) =>
                      setEventForm((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={eventForm.isAllDay}
                  onChange={(e) =>
                    setEventForm((prev) => ({
                      ...prev,
                      isAllDay: e.target.checked,
                    }))
                  }
                  className="rounded border-input"
                />
                All Day Event
              </label>

              {!eventForm.isAllDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="calStartTime">Start Time</Label>
                    <Input
                      id="calStartTime"
                      type="time"
                      value={eventForm.startTime}
                      onChange={(e) =>
                        setEventForm((prev) => ({
                          ...prev,
                          startTime: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="calEndTime">End Time</Label>
                    <Input
                      id="calEndTime"
                      type="time"
                      value={eventForm.endTime}
                      onChange={(e) =>
                        setEventForm((prev) => ({
                          ...prev,
                          endTime: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="calEventDesc">Description (Optional)</Label>
                <textarea
                  id="calEventDesc"
                  rows={3}
                  placeholder="Details about the event..."
                  value={eventForm.description}
                  onChange={(e) =>
                    setEventForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddDialog(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Event'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
