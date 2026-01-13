'use client';

import { useState, useMemo } from 'react';
import {
    format,
    startOfMonth,
    endOfMonth,
    isSameMonth,
    isSameDay,
    addMonths,
    subMonths,
    startOfWeek,
    endOfWeek,
    addDays,
    isToday
} from 'date-fns';
import {
    ChevronLeft,
    ChevronRight,
    MapPin,
    Clock,
    Calendar as CalendarIcon,
    BookOpen,
    GraduationCap,
    FileText
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AcademicEvent {
    date: Date;
    title: string;
    type: 'Academic' | 'Examination' | 'Meeting' | 'Holiday';
    description?: string;
    time: string;
    location?: string;
}

const ACADEMIC_EVENTS: AcademicEvent[] = [
    // January 2026 Events
    { date: new Date(2026, 0, 9), title: 'Staff Training Workshop', type: 'Academic', time: '2:00 PM - 5:00 PM', location: 'Conference Room' },
    { date: new Date(2026, 0, 9), title: 'Unit Test - Mathematics (Class 10)', type: 'Examination', time: '9:00 AM - 11:00 AM', location: 'Examination Hall A' },
    { date: new Date(2026, 0, 9), title: 'Parent-Teacher Meeting', type: 'Meeting', time: '10:00 AM - 2:00 PM', location: 'School Auditorium' },
    { date: new Date(2026, 0, 10), title: 'Science Fair', type: 'Academic', time: '9:00 AM - 4:00 PM', location: 'Main Hall' },
    { date: new Date(2026, 0, 15), title: 'Annual Sports Day', type: 'Academic', time: '8:00 AM - 5:00 PM', location: 'Sports Ground' },
    { date: new Date(2026, 0, 20), title: 'Mid-Term Exams Begin', type: 'Examination', time: '9:00 AM - 12:00 PM', location: 'All Exam Halls' },
    { date: new Date(2026, 0, 26), title: 'Republic Day', type: 'Holiday', time: 'All Day', location: 'School Campus' },

    // More events
    { date: new Date(2026, 1, 14), title: 'Valentine\'s Day Celebration', type: 'Academic', time: '2:00 PM - 4:00 PM' },
    { date: new Date(2026, 1, 28), title: 'Science Exhibition', type: 'Academic', time: '10:00 AM - 3:00 PM', location: 'Science Block' },
];

export default function StudentCalendarPage() {
    const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 1)); // January 2026
    const [selectedFilter, setSelectedFilter] = useState<string>('All Events');

    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    // Generate days for current month
    const calendarDays = [];
    let day = startDate;
    while (day <= endDate) {
        calendarDays.push(day);
        day = addDays(day, 1);
    }

    // Generate days for next month
    const nextMonthDate = addMonths(currentDate, 1);
    const nextMonthStart = startOfMonth(nextMonthDate);
    const nextMonthEnd = endOfMonth(nextMonthDate);
    const nextStartDate = startOfWeek(nextMonthStart);
    const nextEndDate = endOfWeek(nextMonthEnd);

    const nextCalendarDays = [];
    let nextDay = nextStartDate;
    while (nextDay <= nextEndDate) {
        nextCalendarDays.push(nextDay);
        nextDay = addDays(nextDay, 1);
    }

    const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
    const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
    const goToToday = () => setCurrentDate(new Date(2026, 0, 9)); // Set to Jan 9, 2026 for demo

    const getEventsForDay = (date: Date) => {
        return ACADEMIC_EVENTS.filter(e => isSameDay(e.date, date));
    };

    // Calculate statistics
    const currentMonthEvents = ACADEMIC_EVENTS.filter(e =>
        e.date.getMonth() === currentDate.getMonth() &&
        e.date.getFullYear() === currentDate.getFullYear()
    );

    const stats = {
        totalEvents: currentMonthEvents.length,
        upcoming: currentMonthEvents.filter(e => e.date >= new Date(2026, 0, 9)).length,
        holidays: currentMonthEvents.filter(e => e.type === 'Holiday').length,
        exams: currentMonthEvents.filter(e => e.type === 'Examination').length,
    };

    const upcomingEvents = ACADEMIC_EVENTS
        .filter(e => e.date >= new Date(2026, 0, 9))
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .slice(0, 10);

    const getEventIcon = (type: string) => {
        switch (type) {
            case 'Academic':
                return <BookOpen className="w-4 h-4" />;
            case 'Examination':
                return <FileText className="w-4 h-4" />;
            case 'Meeting':
                return <GraduationCap className="w-4 h-4" />;
            default:
                return <CalendarIcon className="w-4 h-4" />;
        }
    };

    const getEventColor = (type: string) => {
        switch (type) {
            case 'Academic':
                return 'bg-blue-500';
            case 'Examination':
                return 'bg-purple-500';
            case 'Meeting':
                return 'bg-orange-500';
            case 'Holiday':
                return 'bg-red-500';
            default:
                return 'bg-gray-500';
        }
    };

    const getEventBadgeColor = (type: string) => {
        switch (type) {
            case 'Academic':
                return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
            case 'Examination':
                return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
            case 'Meeting':
                return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
            case 'Holiday':
                return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
            default:
                return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
        }
    };

    return (
        <div className="space-y-6 p-6 max-w-[1600px] mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Academic Calendar</h1>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        View and manage school events, holidays, and examinations
                    </p>
                </div>
                <button
                    onClick={goToToday}
                    className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                    Today
                </button>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800">
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                        Total Events
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">{stats.totalEvents}</p>
                </div>
                <div className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800">
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide mb-2">
                        Upcoming
                    </p>
                    <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{stats.upcoming}</p>
                </div>
                <div className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800">
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wide mb-2">
                        Holidays This Month
                    </p>
                    <p className="text-3xl font-bold text-red-600 dark:text-red-400">{stats.holidays}</p>
                </div>
                <div className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800">
                    <p className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wide mb-2">
                        Exams This Month
                    </p>
                    <p className="text-3xl font-bold text-purple-600 dark:text-purple-400">{stats.exams}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Calendar Section */}
                <div className="lg:col-span-2 space-y-4">
                    {/* Month Navigation and Filter Row */}
                    <div className="flex items-center justify-between gap-4">
                        {/* Month Navigation */}
                        <div className="flex items-center gap-2 bg-white dark:bg-gray-900 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-800">
                            <button
                                onClick={prevMonth}
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <h2 className="text-lg font-bold px-4">{format(currentDate, 'MMMM yyyy')}</h2>
                            <button
                                onClick={nextMonth}
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Filter Dropdown */}
                        <select
                            value={selectedFilter}
                            onChange={(e) => setSelectedFilter(e.target.value)}
                            className="px-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                            <option>All Events</option>
                            <option>Academic</option>
                            <option>Examination</option>
                            <option>Meeting</option>
                            <option>Holiday</option>
                        </select>
                    </div>

                    {/* Calendar Grid */}
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                        {/* Month Title */}
                        <div className="py-4 text-center border-b border-gray-200 dark:border-gray-800">
                            <h3 className="text-xl font-bold">{format(currentDate, 'MMMM yyyy')}</h3>
                        </div>

                        {/* Day Headers */}
                        <div className="grid grid-cols-7 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                                <div key={day} className="py-3 text-center text-sm font-bold text-gray-900 dark:text-gray-100">
                                    {day}
                                </div>
                            ))}
                        </div>

                        {/* Calendar Days */}
                        <div className="grid grid-cols-7">
                            {calendarDays.map((date, idx) => {
                                const dayEvents = getEventsForDay(date);
                                const isCurrentMonth = isSameMonth(date, monthStart);
                                const isSelected = isSameDay(date, new Date(2026, 0, 9));

                                return (
                                    <div
                                        key={idx}
                                        className={cn(
                                            "min-h-[100px] border-r border-b border-gray-200 dark:border-gray-800 p-2 transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50",
                                            !isCurrentMonth && "bg-gray-50/50 dark:bg-gray-900/50 opacity-40",
                                            isSelected && "bg-blue-50 dark:bg-blue-950/30 ring-2 ring-inset ring-blue-500"
                                        )}
                                    >
                                        <div className="flex justify-center items-center mb-1">
                                            <span className={cn(
                                                "text-sm font-semibold",
                                                isToday(date) && "w-7 h-7 bg-blue-600 text-white rounded-full flex items-center justify-center",
                                                !isToday(date) && isCurrentMonth && "text-gray-900 dark:text-gray-100",
                                                !isCurrentMonth && "text-gray-400 dark:text-gray-600"
                                            )}>
                                                {format(date, 'd')}
                                            </span>
                                        </div>
                                        {dayEvents.length > 0 && (
                                            <div className="flex justify-center gap-1">
                                                {dayEvents.slice(0, 3).map((e, i) => (
                                                    <div
                                                        key={i}
                                                        className={cn("w-1.5 h-1.5 rounded-full", getEventColor(e.type))}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Upcoming Events Sidebar */}
                <div className="space-y-4">
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                        <h3 className="text-lg font-bold mb-4">Upcoming Events</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                            Select a date to view events
                        </p>

                        <div className="space-y-4 max-h-[600px] overflow-y-auto">
                            {upcomingEvents.map((event, i) => (
                                <div key={i} className="flex gap-3 group hover:bg-gray-50 dark:hover:bg-gray-800/50 p-3 rounded-lg transition-colors -mx-3">
                                    <div className={cn(
                                        "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                                        getEventBadgeColor(event.type)
                                    )}>
                                        {getEventIcon(event.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1">
                                            {event.title}
                                        </h4>
                                        <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400 mb-1">
                                            <Clock className="w-3 h-3" />
                                            <span>{event.time}</span>
                                        </div>
                                        {event.location && (
                                            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                                                <MapPin className="w-3 h-3" />
                                                <span>{event.location}</span>
                                            </div>
                                        )}
                                    </div>
                                    <span className={cn(
                                        "px-2 py-1 rounded-md text-[10px] font-semibold uppercase h-fit",
                                        getEventBadgeColor(event.type)
                                    )}>
                                        {event.type}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
