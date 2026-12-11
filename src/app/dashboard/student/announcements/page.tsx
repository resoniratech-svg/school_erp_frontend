'use client';

import { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Megaphone,
  AlertCircle,
  Info,
  Users,
  Search,
} from 'lucide-react';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import {
  isAnnouncementVisibleToParents,
  useAnnouncementStore,
} from '@/stores/announcement.store';
import { Badge } from '@/components/ui/badge';

export default function StudentAnnouncementsPage() {
  const {
    schoolId,
    schoolName,
    studentAcademicYear,
    studentClass,
    studentClassWithYear,
    studentName,
  } = useParentStudentData();
  const { matchesClass } = useSchoolClasses(studentAcademicYear);
  const { announcements: allAnnouncements } = useAnnouncementStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  const visibleAnnouncements = useMemo(() => {
    return allAnnouncements
      .filter((a) => {
        if (!matchesTenantAndYearScope(a, schoolId, studentAcademicYear)) return false;

        // Strictly respect Parent Portal toggle (With Parent Portal vs Without Parent Portal)
        if (!isAnnouncementVisibleToParents(a)) return false;

        // Match All Classes or child's class
        if (!a.targetClass || a.targetClass === 'ALL') return true;
        if (!studentClass) return false;
        return matchesClass(a.targetClass, studentClass);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [allAnnouncements, schoolId, studentAcademicYear, studentClass, matchesClass]);

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleAnnouncements.filter((item) => {
      if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q)
      );
    });
  }, [visibleAnnouncements, searchQuery, priorityFilter]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      case 'Medium':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'Low':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Holiday':
        return <Calendar className="w-4 h-4" />;
      case 'Event':
        return <Megaphone className="w-4 h-4" />;
      case 'Meeting':
        return <Users className="w-4 h-4" />;
      case 'Administrative':
        return <Info className="w-4 h-4" />;
      default:
        return <Bell className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight">Announcements</h1>
          {studentClass && (
            <Badge variant="secondary" className="text-xs font-semibold">
              {studentClassWithYear}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground mt-1">
          Latest school and class announcements for {studentName}
          {schoolName ? ` at ${schoolName}` : ''}.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border p-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Total Announcements</p>
            <p className="text-2xl font-bold mt-1">{visibleAnnouncements.length}</p>
          </div>
          <div className="w-11 h-11 bg-primary/10 rounded-lg flex items-center justify-center">
            <Bell className="w-5 h-5 text-primary" />
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">High Priority</p>
            <p className="text-2xl font-bold mt-1 text-red-600">
              {visibleAnnouncements.filter((a) => a.priority === 'High').length}
            </p>
          </div>
          <div className="w-11 h-11 bg-red-100 rounded-lg flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-red-600" />
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Class Specific</p>
            <p className="text-2xl font-bold mt-1 text-blue-600">
              {
                visibleAnnouncements.filter(
                  (a) => a.targetClass && a.targetClass !== 'ALL'
                ).length
              }
            </p>
          </div>
          <div className="w-11 h-11 bg-blue-100 rounded-lg flex items-center justify-center">
            <Megaphone className="w-5 h-5 text-blue-600" />
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search announcements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border rounded-lg bg-background text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          />
        </div>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg bg-background text-sm font-medium"
        >
          <option value="ALL">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
      </div>

      {/* Announcements List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="bg-card rounded-xl border p-12 text-center">
          <Megaphone className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
          <p className="font-semibold text-foreground">No announcements yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Announcements shared with your class and the Parent Portal will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((item) => (
            <div
              key={item.id}
              className="bg-card rounded-xl border p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${getPriorityColor(item.priority)}`}
                >
                  {item.priority}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                  {getCategoryIcon(item.category)}
                  {item.category}
                </span>
                <Badge variant="secondary" className="text-xs">
                  {!item.targetClass || item.targetClass === 'ALL'
                    ? 'All Classes'
                    : formatClassWithYear(item.targetClass, item.academicYear || studentAcademicYear)}
                </Badge>
              </div>
              <h3 className="text-lg font-semibold mb-1.5">{item.title}</h3>
              <p className="text-muted-foreground text-sm whitespace-pre-wrap">{item.content}</p>
              <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-muted-foreground">
                <span>
                  By {item.author} ({item.authorRole === 'TEACHER' ? 'Class Teacher' : 'School Admin'})
                </span>
                <span>•</span>
                <span>{item.date}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
