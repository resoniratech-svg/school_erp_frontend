'use client';

import { useMemo, useState } from 'react';
import {
  Bell,
  Plus,
  Calendar,
  Users,
  Trash2,
  X,
  Megaphone,
  AlertCircle,
  Info,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { formatClassWithYear, useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import {
  AnnouncementPriority,
  AnnouncementRecord,
  isAnnouncementVisibleToParents,
  useAnnouncementStore,
} from '@/stores/announcement.store';
import { Badge } from '@/components/ui/badge';

export default function TeacherAnnouncementsPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { assignedClass, assignedClassWithYear, matchesClass } = useResolvedTeacherClass();
  const assignedClassLabel = assignedClassWithYear || assignedClass;
  const { announcements: allAnnouncements, addAnnouncement, deleteAnnouncement } =
    useAnnouncementStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [formState, setFormState] = useState({
    title: '',
    content: '',
    category: 'Academic',
    customCategory: '',
    priority: 'Medium' as AnnouncementPriority,
  });

  // Teachers see their own announcements + School Admin announcements for All Classes or their assigned class
  const visibleAnnouncements = useMemo(() => {
    return allAnnouncements
      .filter((a) => {
        if (!matchesTenantAndYearScope(a, schoolId, academicYear)) return false;
        if (a.authorId && a.authorId === user?.id) return true;
        if (a.authorRole === 'TEACHER') {
          return (
            Boolean(assignedClass) &&
            matchesClass(a.targetClass, assignedClass)
          );
        }
        if (!a.targetClass || a.targetClass === 'ALL') return true;
        return (
          Boolean(assignedClass) &&
          matchesClass(a.targetClass, assignedClass)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [allAnnouncements, schoolId, academicYear, user?.id, assignedClass, matchesClass]);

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

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast.error('No active school found.');
      return;
    }
    if (!assignedClass) {
      toast.error('No class is assigned to your teacher account.');
      return;
    }
    if (!formState.title.trim() || !formState.content.trim()) {
      toast.error('Please enter both title and announcement content.');
      return;
    }

    const resolvedCategory =
      formState.category === 'Custom'
        ? formState.customCategory.trim()
        : formState.category;

    if (!resolvedCategory) {
      toast.error('Please enter a custom category.');
      return;
    }

    const teacherName = user
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Teacher'
      : 'Teacher';

    addAnnouncement({
      tenantId: schoolId,
      title: formState.title.trim(),
      content: formState.content.trim(),
      category: resolvedCategory,
      priority: formState.priority,
      audience: 'Parents',
      targetClass: assignedClass,
      includeParents: true,
      authorId: user?.id,
      author: teacherName,
      authorRole: 'TEACHER',
      date: new Date().toISOString().split('T')[0],
    });

    setShowAddModal(false);
    setFormState({
      title: '',
      content: '',
      category: 'Academic',
      customCategory: '',
      priority: 'Medium',
    });
    toast.success(`Announcement sent to ${assignedClass} Parent Portal`);
  };

  const handleDelete = (id: string) => {
    deleteAnnouncement(id);
    toast.success('Announcement deleted');
  };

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

  const renderTargetBadge = (item: AnnouncementRecord) => {
    const clsLabel =
      !item.targetClass || item.targetClass === 'ALL'
        ? 'All Classes'
        : formatClassWithYear(item.targetClass, item.academicYear || academicYear);
    const parentLabel = isAnnouncementVisibleToParents(item)
      ? 'With Parent Portal'
      : 'Without Parent Portal';
    return `${clsLabel} • ${parentLabel}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">Announcements</h1>
            {assignedClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {assignedClassLabel}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Publish announcements for {assignedClassLabel || 'your class'} parents and view school notices
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 text-sm font-medium self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Announcement</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border p-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Total Visible</p>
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
            <p className="text-sm text-muted-foreground">My Announcements</p>
            <p className="text-2xl font-bold mt-1 text-blue-600">
              {visibleAnnouncements.filter((a) => a.authorId === user?.id).length}
            </p>
          </div>
          <div className="w-11 h-11 bg-blue-100 rounded-lg flex items-center justify-center">
            <Megaphone className="w-5 h-5 text-blue-600" />
          </div>
        </div>
      </div>

      {/* Search & Priority Filter */}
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

      {/* List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="bg-card rounded-xl border p-12 text-center">
          <Megaphone className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
          <p className="font-semibold text-foreground">No announcements yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Notices from School Admin and announcements you send to {assignedClass || 'your class'}{' '}
            parents will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((item) => {
            const isOwn = Boolean(item.authorId && item.authorId === user?.id);
            return (
              <div
                key={item.id}
                className="bg-card rounded-xl border p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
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
                      <Badge variant="outline" className="text-xs gap-1">
                        <Users className="w-3 h-3" />
                        {renderTargetBadge(item)}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-semibold mb-1.5">{item.title}</h3>
                    <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                      {item.content}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-muted-foreground">
                      <span>
                        By {item.author} ({item.authorRole === 'TEACHER' ? 'Teacher' : 'School Admin'})
                      </span>
                      <span>•</span>
                      <span>{item.date}</span>
                    </div>
                  </div>
                  {isOwn && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-2 hover:bg-destructive/10 text-destructive rounded-lg transition-colors shrink-0"
                      title="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Announcement Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-lg overflow-hidden border">
            <div className="p-6 border-b flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">New Class Announcement</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Published exclusively to {assignedClassLabel || 'your assigned class'} with Parent Portal
                  access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 hover:bg-muted rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePublish} className="p-6 space-y-4">
              <div className="rounded-xl border bg-muted/30 p-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span>Target Audience</span>
                </div>
                <Badge variant="secondary" className="text-xs font-semibold">
                  {assignedClassLabel || 'Assigned Class'} • With Parent Portal
                </Badge>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Title *</label>
                <input
                  required
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder="e.g., Unit Test Reminder"
                  className="w-full p-2.5 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Content *</label>
                <textarea
                  required
                  rows={4}
                  value={formState.content}
                  onChange={(e) => setFormState({ ...formState, content: e.target.value })}
                  placeholder="Announcement details..."
                  className="w-full p-2.5 border rounded-md bg-background text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="w-full p-2 border rounded-md bg-background text-sm"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Event">Event</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Administrative">Administrative</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Priority</label>
                  <select
                    value={formState.priority}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        priority: e.target.value as AnnouncementPriority,
                      })
                    }
                    className="w-full p-2 border rounded-md bg-background text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              {formState.category === 'Custom' && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Custom Category *</label>
                  <input
                    required
                    type="text"
                    value={formState.customCategory}
                    onChange={(e) =>
                      setFormState({ ...formState, customCategory: e.target.value })
                    }
                    placeholder="e.g., Homework, Field Trip, Reminder"
                    className="w-full p-2.5 border rounded-md bg-background text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border rounded-lg hover:bg-muted text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 text-sm font-medium"
                >
                  Publish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
