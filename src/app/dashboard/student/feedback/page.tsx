'use client';

import { useMemo, useState } from 'react';
import {
  ThumbsUp,
  Lightbulb,
  ThumbsDown,
  MessageSquare,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { matchesTenantScope } from '@/stores/school.store';
import { useFeedbackStore } from '@/stores/feedback.store';
import { FeedbackCategory, FeedbackType } from '@/types/feedback.types';
import { Badge } from '@/components/ui/badge';

const CATEGORIES: { label: string; value: FeedbackCategory }[] = [
  { label: 'Academics', value: 'academics' },
  { label: 'Teachers', value: 'teachers' },
  { label: 'Facilities', value: 'facilities' },
  { label: 'Administration', value: 'administration' },
  { label: 'Transport', value: 'transport' },
  { label: 'Cafeteria', value: 'cafeteria' },
  { label: 'Other', value: 'other' },
];

export default function StudentFeedbackPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const { parentName, studentClass, studentName } = useParentStudentData();
  const { allFeedback, submitFeedback, isSubmitting } = useFeedbackStore();

  const [feedbackType, setFeedbackType] = useState<'positive' | 'suggestion' | 'concern' | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<FeedbackCategory>('academics');
  const [message, setMessage] = useState('');

  const MAX_CHARS = 1000;

  const mySubmittedFeedback = useMemo(() => {
    const uid = user?.id;
    return allFeedback
      .filter(
        (f) =>
          matchesTenantScope(f, schoolId) &&
          Boolean(uid) &&
          (f.authorId === uid || f.submittedBy?.id === uid)
      )
      .sort(
        (a, b) =>
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
  }, [allFeedback, schoolId, user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackType) {
      toast.error('Please select a feedback type');
      return;
    }
    if (!message.trim()) {
      toast.error('Please enter your feedback');
      return;
    }

    const mappedType: FeedbackType =
      feedbackType === 'positive'
        ? 'positive'
        : feedbackType === 'suggestion'
          ? 'neutral'
          : 'negative';

    const ok = await submitFeedback({
      tenantId: schoolId || undefined,
      type: mappedType,
      category: selectedCategory,
      message: message.trim(),
      isAnonymous: false,
      authorId: user?.id,
      submittedBy: {
        id: user?.id || `PAR-${Date.now()}`,
        name: parentName,
        role: user?.role === 'STUDENT' ? 'STUDENT' : 'PARENT',
        class: studentClass || undefined,
        studentName: studentName || undefined,
      },
    });

    if (ok) {
      toast.success('Thank you! Your feedback has been submitted successfully.');
      setMessage('');
      setFeedbackType(null);
      setSelectedCategory('academics');
    } else {
      toast.error('Failed to submit feedback. Please try again.');
    }
  };

  const handleCancel = () => {
    setMessage('');
    setFeedbackType(null);
    setSelectedCategory('academics');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-2 sm:p-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-6 rounded-2xl border border-blue-100 dark:border-blue-900">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/50 rounded-xl">
            <MessageSquare className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Feedback Form</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Share your thoughts{schoolName ? ` with ${schoolName}` : ' with the school'}.
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Form */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm">
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
          {/* Feedback Type Selection */}
          <div className="space-y-4">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
              What type of feedback is this?
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setFeedbackType('positive')}
                className={cn(
                  'flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md',
                  feedbackType === 'positive'
                    ? 'border-green-500 bg-green-50 dark:bg-green-950/30 shadow-lg shadow-green-100 dark:shadow-green-900/20'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-green-300 dark:hover:border-green-700'
                )}
              >
                <ThumbsUp
                  className={cn(
                    'w-8 h-8',
                    feedbackType === 'positive'
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-gray-400 dark:text-gray-500'
                  )}
                />
                <span
                  className={cn(
                    'text-sm font-semibold',
                    feedbackType === 'positive'
                      ? 'text-green-700 dark:text-green-400'
                      : 'text-gray-700 dark:text-gray-300'
                  )}
                >
                  Positive
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFeedbackType('suggestion')}
                className={cn(
                  'flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md',
                  feedbackType === 'suggestion'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30 shadow-lg shadow-blue-100 dark:shadow-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-300 dark:hover:border-blue-700'
                )}
              >
                <Lightbulb
                  className={cn(
                    'w-8 h-8',
                    feedbackType === 'suggestion'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-gray-400 dark:text-gray-500'
                  )}
                />
                <span
                  className={cn(
                    'text-sm font-semibold',
                    feedbackType === 'suggestion'
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300'
                  )}
                >
                  Suggestion
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFeedbackType('concern')}
                className={cn(
                  'flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md',
                  feedbackType === 'concern'
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 shadow-lg shadow-red-100 dark:shadow-red-900/20'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-red-300 dark:hover:border-red-700'
                )}
              >
                <ThumbsDown
                  className={cn(
                    'w-8 h-8',
                    feedbackType === 'concern'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-gray-400 dark:text-gray-500'
                  )}
                />
                <span
                  className={cn(
                    'text-sm font-semibold',
                    feedbackType === 'concern'
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-gray-700 dark:text-gray-300'
                  )}
                >
                  Concern
                </span>
              </button>
            </div>
          </div>

          {/* Category Selection */}
          <div className="space-y-4">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
              Category
            </label>
            <div className="flex flex-wrap gap-3">
              {CATEGORIES.map((category) => (
                <button
                  key={category.value}
                  type="button"
                  onClick={() => setSelectedCategory(category.value)}
                  className={cn(
                    'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                    selectedCategory === category.value
                      ? 'bg-primary text-white shadow-md'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                  )}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          {/* Feedback Message */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                Your Feedback
              </label>
              <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {message.length}/{MAX_CHARS}
              </span>
            </div>
            <textarea
              value={message}
              onChange={(e) => {
                if (e.target.value.length <= MAX_CHARS) {
                  setMessage(e.target.value);
                }
              }}
              className="w-full min-h-[160px] p-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 resize-none focus:ring-2 focus:ring-primary focus:border-primary focus:outline-none transition-all text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
              placeholder="Please share your detailed feedback here. Be specific about what worked well or what could be improved..."
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 py-3 px-6 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold rounded-xl border-2 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!feedbackType || !message.trim() || isSubmitting}
              className="flex-1 py-3 px-6 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30 disabled:shadow-none"
            >
              <Send className="w-5 h-5" />
              {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </div>
        </form>
      </div>

      {/* My Submitted Feedback History */}
      {mySubmittedFeedback.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-bold">My Submitted Feedback ({mySubmittedFeedback.length})</h2>
          <div className="space-y-3">
            {mySubmittedFeedback.map((item) => (
              <div key={item.id} className="rounded-xl border p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">
                      {item.type === 'neutral' ? 'Suggestion' : item.type}
                    </Badge>
                    <Badge variant="secondary" className="capitalize">
                      {item.category}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.submittedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <p className="text-sm text-foreground">{item.message}</p>
                {item.adminNotes && (
                  <p className="text-xs rounded-md bg-muted/50 px-3 py-2 text-muted-foreground">
                    <span className="font-semibold text-foreground">Admin Note:</span>{' '}
                    {item.adminNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
