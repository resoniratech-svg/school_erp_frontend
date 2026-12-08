// Calendar State Management (Zustand)
// ====================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  CalendarEvent,
  CalendarEventFormData,
  CalendarFilters,
  CalendarSummary,
} from '@/types/calendar.types';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { useAuthStore } from '@/stores/auth.store';

interface CalendarState {
  // Persisted school-scoped events
  allEvents: CalendarEvent[];

  // Derived / filtered views
  events: CalendarEvent[];
  selectedEvent: CalendarEvent | null;
  selectedDate: string | null;
  dateEvents: CalendarEvent[];
  summary: CalendarSummary | null;

  // View state
  currentMonth: number;
  currentYear: number;

  // Loading states
  isLoading: boolean;
  isSubmitting: boolean;

  // Actions
  fetchEvents: (filters?: CalendarFilters) => Promise<void>;
  fetchEventsByDate: (date: string) => Promise<void>;
  fetchEventById: (id: string) => Promise<void>;
  fetchSummary: () => Promise<void>;
  createEvent: (data: CalendarEventFormData) => Promise<boolean>;
  updateEvent: (id: string, data: Partial<CalendarEventFormData>) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<boolean>;
  setSelectedDate: (date: string | null) => void;
  setMonth: (month: number, year: number) => void;
  clearSelectedEvent: () => void;
}

const today = new Date();

function getScopedEvents(allEvents: CalendarEvent[]): CalendarEvent[] {
  const { schoolId } = getActiveTenantScope();
  return allEvents.filter((evt) => matchesTenantScope(evt, schoolId));
}

function eventOccursOnDate(event: CalendarEvent, dateStr: string): boolean {
  const start = event.startDate;
  const end = event.endDate || event.startDate;
  return dateStr >= start && dateStr <= end;
}

function eventOverlapsMonth(
  event: CalendarEvent,
  month: number,
  year: number
): boolean {
  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  const start = event.startDate;
  const end = event.endDate || event.startDate;
  return start <= monthEnd && end >= monthStart;
}

function computeSummary(
  scopedEvents: CalendarEvent[],
  month: number,
  year: number
): CalendarSummary {
  const nowStr = new Date().toISOString().split('T')[0];
  const monthEvents = scopedEvents.filter((e) =>
    eventOverlapsMonth(e, month, year)
  );
  return {
    totalEvents: scopedEvents.length,
    upcomingEvents: scopedEvents.filter(
      (e) => (e.endDate || e.startDate) >= nowStr
    ).length,
    holidaysThisMonth: monthEvents.filter((e) => e.type === 'holiday').length,
    examsThisMonth: monthEvents.filter((e) => e.type === 'exam').length,
  };
}

export const useCalendarStore = create<CalendarState>()(
  persist(
    (set, get) => ({
      allEvents: [],
      events: [],
      selectedEvent: null,
      selectedDate: null,
      dateEvents: [],
      summary: {
        totalEvents: 0,
        upcomingEvents: 0,
        holidaysThisMonth: 0,
        examsThisMonth: 0,
      },
      currentMonth: today.getMonth(),
      currentYear: today.getFullYear(),
      isLoading: false,
      isSubmitting: false,

      fetchEvents: async (filters?: CalendarFilters) => {
        const { allEvents, currentMonth, currentYear } = get();
        const month = filters?.month ?? currentMonth;
        const year = filters?.year ?? currentYear;
        let scoped = getScopedEvents(allEvents);

        scoped = scoped.filter((e) => eventOverlapsMonth(e, month, year));
        if (filters?.type) {
          scoped = scoped.filter((e) => e.type === filters.type);
        }

        scoped.sort((a, b) => a.startDate.localeCompare(b.startDate));
        set({ events: scoped, isLoading: false });
      },

      fetchEventsByDate: async (date: string) => {
        const scoped = getScopedEvents(get().allEvents);
        const matching = scoped
          .filter((e) => eventOccursOnDate(e, date))
          .sort((a, b) => a.startDate.localeCompare(b.startDate));
        set({ dateEvents: matching, selectedDate: date });
      },

      fetchEventById: async (id: string) => {
        const scoped = getScopedEvents(get().allEvents);
        const found = scoped.find((e) => e.id === id) || null;
        set({ selectedEvent: found, isLoading: false });
      },

      fetchSummary: async () => {
        const { allEvents, currentMonth, currentYear } = get();
        const scoped = getScopedEvents(allEvents);
        set({ summary: computeSummary(scoped, currentMonth, currentYear) });
      },

      createEvent: async (data: CalendarEventFormData) => {
        set({ isSubmitting: true });
        try {
          const { schoolId } = getActiveTenantScope();
          const currentUser = useAuthStore.getState().user;
          const now = new Date().toISOString();

          const newEvent: CalendarEvent = {
            id: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tenantId: data.tenantId || schoolId || undefined,
            title: data.title.trim(),
            description: data.description.trim(),
            type: data.type,
            priority: data.priority || 'medium',
            startDate: data.startDate,
            endDate: data.endDate || data.startDate,
            startTime: data.isAllDay ? undefined : data.startTime,
            endTime: data.isAllDay ? undefined : data.endTime,
            isAllDay: data.isAllDay,
            location: data.location?.trim() || undefined,
            applicableTo: {
              roles: ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
              classes: data.applicableClasses,
            },
            createdBy: {
              id: currentUser?.id || 'school-admin',
              name: currentUser
                ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
                : 'School Admin',
            },
            createdAt: now,
            updatedAt: now,
          };

          set((state) => ({
            allEvents: [newEvent, ...state.allEvents],
            isSubmitting: false,
          }));

          await get().fetchEvents();
          await get().fetchSummary();
          if (get().selectedDate) {
            await get().fetchEventsByDate(get().selectedDate!);
          }
          return true;
        } catch (error) {
          console.error('Failed to create event:', error);
          set({ isSubmitting: false });
          return false;
        }
      },

      updateEvent: async (
        id: string,
        data: Partial<CalendarEventFormData>
      ) => {
        set({ isSubmitting: true });
        try {
          const now = new Date().toISOString();
          set((state) => ({
            allEvents: state.allEvents.map((e) =>
              e.id === id
                ? {
                    ...e,
                    title: data.title !== undefined ? data.title.trim() : e.title,
                    description:
                      data.description !== undefined
                        ? data.description.trim()
                        : e.description,
                    type: data.type ?? e.type,
                    priority: data.priority ?? e.priority,
                    startDate: data.startDate ?? e.startDate,
                    endDate: data.endDate ?? e.endDate,
                    startTime: data.startTime ?? e.startTime,
                    endTime: data.endTime ?? e.endTime,
                    isAllDay: data.isAllDay ?? e.isAllDay,
                    location: data.location ?? e.location,
                    updatedAt: now,
                  }
                : e
            ),
            isSubmitting: false,
          }));

          await get().fetchEvents();
          await get().fetchSummary();
          if (get().selectedDate) {
            await get().fetchEventsByDate(get().selectedDate!);
          }
          return true;
        } catch (error) {
          console.error('Failed to update event:', error);
          set({ isSubmitting: false });
          return false;
        }
      },

      deleteEvent: async (id: string) => {
        set((state) => ({
          allEvents: state.allEvents.filter((e) => e.id !== id),
          selectedEvent:
            state.selectedEvent?.id === id ? null : state.selectedEvent,
        }));
        await get().fetchEvents();
        await get().fetchSummary();
        if (get().selectedDate) {
          await get().fetchEventsByDate(get().selectedDate!);
        }
        return true;
      },

      setSelectedDate: (date: string | null) => {
        set({ selectedDate: date });
        if (date) {
          get().fetchEventsByDate(date);
        } else {
          set({ dateEvents: [] });
        }
      },

      setMonth: (month: number, year: number) => {
        set({ currentMonth: month, currentYear: year });
        get().fetchEvents();
        get().fetchSummary();
      },

      clearSelectedEvent: () => {
        set({ selectedEvent: null });
      },
    }),
    {
      name: 'school-erp-calendar',
      version: 1,
      partialize: (state) => ({
        allEvents: state.allEvents,
      }),
      storage: createJSONStorage(() => localStorage),
    }
  )
);
