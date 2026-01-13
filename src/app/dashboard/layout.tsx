'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { usePreventBackNavigation } from '@/hooks/usePreventBackNavigation';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { Loader2 } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, fetchUser, user } = useAuthStore();

  // Prevent back navigation when authenticated
  usePreventBackNavigation(isAuthenticated);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // Use replace to prevent back navigation to protected pages
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  // Check if we are on the select-campus page
  const isSelectCampusPage = pathname === '/dashboard/select-campus';

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar - Hide on select-campus page */}
      {!isSelectCampusPage && <Sidebar />}

      {/* Main Content */}
      <div className={!isSelectCampusPage ? "lg:pl-64" : ""}>
        {/* Header - Always Show */}
        <Header />

        {/* Page Content */}
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
