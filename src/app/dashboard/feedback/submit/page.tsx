'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MessageSquare, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function FeedbackSubmitRedirectPage() {
  const router = useRouter();
  const { user } = useAuthStore();

  useEffect(() => {
    if (user?.role === 'PARENT' || user?.role === 'STUDENT') {
      router.replace('/dashboard/student/feedback');
    } else if (user?.role === 'TEACHER') {
      router.replace('/dashboard/teacher/feedback');
    } else if (user?.role === 'SCHOOL_ADMIN' || user?.role === 'SUPER_ADMIN') {
      router.replace('/dashboard/feedback');
    }
  }, [user?.role, router]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full text-center">
        <CardContent className="pt-8 pb-6 space-y-4">
          <MessageSquare className="w-10 h-10 mx-auto text-primary" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Feedback Submission</h2>
            <p className="text-sm text-muted-foreground">
              Only parents can submit feedback through the Parent Portal. School Admins and Teachers
              have read-only access to review parent feedback.
            </p>
          </div>
          <Link href="/dashboard/feedback">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Back to Feedback
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
