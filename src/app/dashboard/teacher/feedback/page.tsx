'use client';

import { useMemo, useState } from 'react';
import {
  ThumbsUp,
  Lightbulb,
  ThumbsDown,
  MessageSquare,
  Search,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { useFeedbackStore } from '@/stores/feedback.store';
import { FeedbackCategory, FeedbackType } from '@/types/feedback.types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const categoryLabels: Record<FeedbackCategory, string> = {
  academics: 'Academics',
  facilities: 'Facilities',
  administration: 'Administration',
  teachers: 'Teachers',
  transport: 'Transport',
  cafeteria: 'Cafeteria',
  other: 'Other',
};

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export default function TeacherFeedbackPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const { allFeedback } = useFeedbackStore();

  const assignedClass = user?.assignedClass || '';
  const teacherClassKey = normalizeClassKey(assignedClass);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FeedbackType | ''>('');

  // Read-only list of parent/student feedback for this teacher's assigned class
  const classParentFeedback = useMemo(() => {
    return allFeedback
      .filter((f) => {
        if (!matchesTenantScope(f, schoolId)) return false;
        if (!f.submittedBy) return false;
        if (f.submittedBy.role !== 'PARENT' && f.submittedBy.role !== 'STUDENT') {
          return false;
        }
        if (assignedClass && f.submittedBy.class) {
          return normalizeClassKey(f.submittedBy.class) === teacherClassKey;
        }
        return !assignedClass;
      })
      .sort(
        (a, b) =>
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
  }, [allFeedback, schoolId, assignedClass, teacherClassKey]);

  const summary = useMemo(() => {
    return {
      total: classParentFeedback.length,
      positive: classParentFeedback.filter((f) => f.type === 'positive').length,
      suggestions: classParentFeedback.filter((f) => f.type === 'neutral').length,
      concerns: classParentFeedback.filter((f) => f.type === 'negative').length,
    };
  }, [classParentFeedback]);

  const filteredFeedback = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classParentFeedback.filter((item) => {
      if (typeFilter && item.type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.message.toLowerCase().includes(q) ||
        (item.submittedBy?.name || '').toLowerCase().includes(q) ||
        (item.submittedBy?.studentName || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [classParentFeedback, searchQuery, typeFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-3xl font-bold tracking-tight">Parent Feedback</h1>
            {assignedClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {assignedClass}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            View feedback submitted by parents for {assignedClass || 'your class'}
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          onClick={() => setTypeFilter('')}
          className={cn(
            'cursor-pointer transition-all hover:shadow-md',
            typeFilter === '' && 'border-primary ring-1 ring-primary/20'
          )}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Feedback
              </p>
              <p className="text-2xl font-bold mt-1">{summary.total}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <MessageSquare className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => setTypeFilter((prev) => (prev === 'positive' ? '' : 'positive'))}
          className={cn(
            'cursor-pointer transition-all hover:shadow-md',
            typeFilter === 'positive' && 'border-green-500 ring-1 ring-green-500/20'
          )}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Positive
              </p>
              <p className="text-2xl font-bold mt-1 text-green-600">{summary.positive}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-green-100 dark:bg-green-900/30 text-green-600">
              <ThumbsUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => setTypeFilter((prev) => (prev === 'neutral' ? '' : 'neutral'))}
          className={cn(
            'cursor-pointer transition-all hover:shadow-md',
            typeFilter === 'neutral' && 'border-blue-500 ring-1 ring-blue-500/20'
          )}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Suggestions
              </p>
              <p className="text-2xl font-bold mt-1 text-blue-600">{summary.suggestions}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600">
              <Lightbulb className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => setTypeFilter((prev) => (prev === 'negative' ? '' : 'negative'))}
          className={cn(
            'cursor-pointer transition-all hover:shadow-md',
            typeFilter === 'negative' && 'border-red-500 ring-1 ring-red-500/20'
          )}
        >
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Concerns
              </p>
              <p className="text-2xl font-bold mt-1 text-red-600">{summary.concerns}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600">
              <ThumbsDown className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Feedback List */}
      <Card>
        <CardHeader className="border-b bg-muted/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle>Submitted Parent Feedback</CardTitle>
              <CardDescription>
                Read-only view of feedback sent from the Parent Portal for {assignedClass || 'your class'}.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search parent, student, or message..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 text-sm border rounded-lg bg-background focus:ring-2 focus:ring-primary outline-none w-64"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as FeedbackType | '')}
                className="h-10 px-3 text-sm border rounded-lg bg-background focus:ring-2 focus:ring-primary outline-none font-medium"
              >
                <option value="">All Types</option>
                <option value="positive">Positive</option>
                <option value="neutral">Suggestions</option>
                <option value="negative">Concerns</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {filteredFeedback.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <MessageSquare className="w-12 h-12 mx-auto opacity-30 mb-3" />
              <p className="font-medium text-foreground">No parent feedback found</p>
              <p className="text-sm mt-1">
                Feedback submitted by parents in {assignedClass || 'your class'} will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFeedback.map((item) => {
                const isPositive = item.type === 'positive';
                const isSuggestion = item.type === 'neutral';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border p-4 sm:p-5 space-y-3 hover:bg-muted/20 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          'gap-1',
                          isPositive
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : isSuggestion
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                        )}
                      >
                        {isPositive ? (
                          <ThumbsUp className="w-3 h-3" />
                        ) : isSuggestion ? (
                          <Lightbulb className="w-3 h-3" />
                        ) : (
                          <ThumbsDown className="w-3 h-3" />
                        )}
                        {isPositive ? 'Positive' : isSuggestion ? 'Suggestion' : 'Concern'}
                      </Badge>
                      <Badge variant="secondary">
                        {categoryLabels[item.category] || item.category}
                      </Badge>
                    </div>

                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                      {item.message}
                    </p>

                    {item.adminNotes && (
                      <p className="text-xs rounded-md bg-muted/50 px-3 py-2 text-muted-foreground">
                        <span className="font-semibold text-foreground">Admin Note:</span>{' '}
                        {item.adminNotes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <User className="w-3.5 h-3.5 text-muted-foreground" />
                        {item.submittedBy?.name || 'Parent'}
                        {item.submittedBy?.studentName
                          ? ` • Parent of ${item.submittedBy.studentName}`
                          : ''}
                        {item.submittedBy?.class ? ` (${item.submittedBy.class})` : ''}
                      </span>
                      <span>
                        {new Date(item.submittedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
