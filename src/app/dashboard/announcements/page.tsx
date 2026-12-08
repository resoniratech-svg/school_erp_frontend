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
import { useAuthStore, useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import {
  AnnouncementPriority,
  AnnouncementRecord,
  isAnnouncementVisibleToParents,
  normalizeAnnouncementClassKey,
  useAnnouncementStore,
} from '@/stores/announcement.store';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { Badge } from '@/components/ui/badge';

export default function AnnouncementsPage() {
  const { user } = useAuthStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { allClasses } = useClassStore();
  const { announcements: allAnnouncements, addAnnouncement, deleteAnnouncement } =
    useAnnouncementStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [parentFilter, setParentFilter] = useState<'ALL' | 'WITH_PARENTS' | 'WITHOUT_PARENTS'>('ALL');
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    content: '',
    category: 'Event',
    customCategory: '',
    priority: 'Medium' as AnnouncementPriority,
    targetClass: 'ALL',
    includeParents: true,
  });

  const availableClasses = useMemo(() => {
    const list: string[] = [...TEACHER_CLASS_OPTIONS];
    const seen = new Set(list.map((c) => normalizeAnnouncementClassKey(c)));
    const customClasses = allClasses.filter((c) => matchesTenantScope(c, schoolId));
    for (const c of customClasses) {
      const key = normalizeAnnouncementClassKey(c.name);
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c.name);
      }
    }
    return list;
  }, [allClasses, schoolId]);

  const schoolAnnouncements = useMemo(() => {
    return allAnnouncements
      .filter((a) => matchesTenantScope(a, schoolId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [allAnnouncements, schoolId]);

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schoolAnnouncements.filter((item) => {
      const hasParents = isAnnouncementVisibleToParents(item);
      if (parentFilter === 'WITH_PARENTS' && !hasParents) return false;
      if (parentFilter === 'WITHOUT_PARENTS' && hasParents) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        (item.targetClass || '').toLowerCase().includes(q)
      );
    });
  }, [schoolAnnouncements, searchQuery, parentFilter]);

  const thisWeekCount = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return schoolAnnouncements.filter((a) => {
      const ts = new Date(a.createdAt || a.date).getTime();
      return !Number.isNaN(ts) && ts >= sevenDaysAgo;
    }).length;
  }, [schoolAnnouncements]);

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }
    if (!newAnnouncement.title.trim() || !newAnnouncement.content.trim()) {
      toast.error('Please enter both title and content.');
      return;
    }

    const resolvedCategory =
      newAnnouncement.category === 'Custom'
        ? newAnnouncement.customCategory.trim()
        : newAnnouncement.category;

    if (!resolvedCategory) {
      toast.error('Please enter a custom category.');
      return;
    }

    const authorName = user
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'School Admin'
      : 'School Admin';

    addAnnouncement({
      tenantId: schoolId,
      title: newAnnouncement.title.trim(),
      content: newAnnouncement.content.trim(),
      category: resolvedCategory,
      priority: newAnnouncement.priority,
      audience: newAnnouncement.includeParents ? 'All' : 'Teachers',
      targetClass: newAnnouncement.targetClass,
      includeParents: newAnnouncement.includeParents,
      authorId: user?.id,
      author: authorName,
      authorRole: 'SCHOOL_ADMIN',
      date: new Date().toISOString().split('T')[0],
    });

    setShowAddModal(false);
    setNewAnnouncement({
      title: '',
      content: '',
      category: 'Event',
      customCategory: '',
      priority: 'Medium',
      targetClass: 'ALL',
      includeParents: true,
    });
    toast.success('Announcement published successfully!');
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
        : item.targetClass;
    const parentLabel = isAnnouncementVisibleToParents(item)
      ? 'With Parent Portal'
      : 'Without Parent Portal';
    return `${clsLabel} • ${parentLabel}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Announcements</h1>
          <p className="text-muted-foreground mt-1">
            Broadcast notices by class and choose whether they appear in the Parent Portal
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
        {!isSuperAdmin && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Announcement</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-2xl font-bold mt-1">{schoolAnnouncements.length}</p>
            </div>
            <div className="w-11 h-11 bg-primary/10 rounded-lg flex items-center justify-center">
              <Bell className="w-5 h-5 text-primary" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">High Priority</p>
              <p className="text-2xl font-bold mt-1 text-red-600">
                {schoolAnnouncements.filter((a) => a.priority === 'High').length}
              </p>
            </div>
            <div className="w-11 h-11 bg-red-100 rounded-lg flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">This Week</p>
              <p className="text-2xl font-bold mt-1">{thisWeekCount}</p>
            </div>
            <div className="w-11 h-11 bg-blue-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">With Parent Portal</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">
                {schoolAnnouncements.filter((a) => isAnnouncementVisibleToParents(a)).length}
              </p>
            </div>
            <div className="w-11 h-11 bg-emerald-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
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
          value={parentFilter}
          onChange={(e) =>
            setParentFilter(
              e.target.value as 'ALL' | 'WITH_PARENTS' | 'WITHOUT_PARENTS'
            )
          }
          className="px-3 py-2 border rounded-lg bg-background text-sm font-medium"
        >
          <option value="ALL">All Notices</option>
          <option value="WITH_PARENTS">With Parent Portal</option>
          <option value="WITHOUT_PARENTS">Without Parent Portal</option>
        </select>
      </div>

      {/* Announcements List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="bg-card rounded-xl border p-12 text-center">
          <Megaphone className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
          <p className="font-semibold text-foreground">No announcements published yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            {isSuperAdmin
              ? 'No announcements found for this school.'
              : 'Click "New Announcement" to publish class-wise announcements with or without Parent Portal access.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((announcement) => (
            <div
              key={announcement.id}
              className="bg-card rounded-xl border p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${getPriorityColor(announcement.priority)}`}
                    >
                      {announcement.priority}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                      {getCategoryIcon(announcement.category)}
                      {announcement.category}
                    </span>
                    <Badge variant="outline" className="text-xs gap-1">
                      <Users className="w-3 h-3" />
                      {renderTargetBadge(announcement)}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-semibold mb-1.5">{announcement.title}</h3>
                  <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                    {announcement.content}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-muted-foreground">
                    <span>
                      By {announcement.author} (
                      {announcement.authorRole === 'TEACHER' ? 'Teacher' : 'School Admin'})
                    </span>
                    <span>•</span>
                    <span>{announcement.date}</span>
                  </div>
                </div>
                {!isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(announcement.id)}
                    className="p-2 hover:bg-destructive/10 text-destructive rounded-lg transition-colors shrink-0"
                    title="Delete announcement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-lg overflow-hidden border max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-xl font-bold">New Announcement</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Choose target class and whether this notice appears in the Parent Portal.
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
            <form onSubmit={handleAddAnnouncement} className="p-6 space-y-4 overflow-y-auto">
              {/* Target Audience Box */}
              <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                  Target Audience
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="adminAnnClass" className="text-sm font-medium">
                      Select Class *
                    </label>
                    <select
                      id="adminAnnClass"
                      value={newAnnouncement.targetClass}
                      onChange={(e) =>
                        setNewAnnouncement({
                          ...newAnnouncement,
                          targetClass: e.target.value,
                        })
                      }
                      className="w-full p-2 border rounded-md bg-background text-sm"
                    >
                      <option value="ALL">All Classes</option>
                      {availableClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Parent Portal Access</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setNewAnnouncement({
                            ...newAnnouncement,
                            includeParents: true,
                          })
                        }
                        className={`py-2 px-2.5 rounded-md border text-xs font-semibold transition-colors ${
                          newAnnouncement.includeParents
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        With Parent Portal
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setNewAnnouncement({
                            ...newAnnouncement,
                            includeParents: false,
                          })
                        }
                        className={`py-2 px-2.5 rounded-md border text-xs font-semibold transition-colors ${
                          !newAnnouncement.includeParents
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        Without Parent Portal
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Title *</label>
                <input
                  required
                  type="text"
                  value={newAnnouncement.title}
                  onChange={(e) =>
                    setNewAnnouncement({ ...newAnnouncement, title: e.target.value })
                  }
                  placeholder="Announcement title"
                  className="w-full p-2.5 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Content *</label>
                <textarea
                  required
                  rows={4}
                  value={newAnnouncement.content}
                  onChange={(e) =>
                    setNewAnnouncement({ ...newAnnouncement, content: e.target.value })
                  }
                  placeholder="Announcement content..."
                  className="w-full p-2.5 border rounded-md bg-background text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Category</label>
                  <select
                    value={newAnnouncement.category}
                    onChange={(e) =>
                      setNewAnnouncement({ ...newAnnouncement, category: e.target.value })
                    }
                    className="w-full p-2 border rounded-md bg-background text-sm"
                  >
                    <option value="Event">Event</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Administrative">Administrative</option>
                    <option value="Academic">Academic</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Priority</label>
                  <select
                    value={newAnnouncement.priority}
                    onChange={(e) =>
                      setNewAnnouncement({
                        ...newAnnouncement,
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

              {newAnnouncement.category === 'Custom' && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Custom Category *</label>
                  <input
                    required
                    type="text"
                    value={newAnnouncement.customCategory}
                    onChange={(e) =>
                      setNewAnnouncement({
                        ...newAnnouncement,
                        customCategory: e.target.value,
                      })
                    }
                    placeholder="e.g., Sports, Notice, Reminder"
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
