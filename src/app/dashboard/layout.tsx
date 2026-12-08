'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/auth.store';
import { usePreventBackNavigation } from '@/hooks/usePreventBackNavigation';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { getModuleKeyForPath, ALL_SCHOOL_MODULES, useSchoolStore } from '@/stores/school.store';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { Loader2, Eye, ArrowLeft, Sliders } from 'lucide-react';
import { toast } from 'sonner';

const SUPER_ADMIN_WRITE_ONLY_PATHS = [
  '/dashboard/academics/classes/new',
  '/dashboard/teachers/new',
  '/dashboard/examinations/marks-entry',
  '/dashboard/feedback/submit',
  '/dashboard/library/manage',
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, fetchUser } = useAuthStore();
  const { isModuleEnabled, schoolName, schoolId, isSuperAdmin, isPlatformOverview } = useActiveTenant();
  const { selectSchool } = useSchoolStore();

  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const checkHydrated = () =>
      useAuthStore.persist.hasHydrated() && useSchoolStore.persist.hasHydrated();

    if (checkHydrated()) {
      setIsHydrated(true);
      return;
    }

    const unsubAuth = useAuthStore.persist.onFinishHydration(() => {
      if (checkHydrated()) setIsHydrated(true);
    });
    const unsubSchool = useSchoolStore.persist.onFinishHydration(() => {
      if (checkHydrated()) setIsHydrated(true);
    });

    if (checkHydrated()) {
      setIsHydrated(true);
    }

    return () => {
      unsubAuth();
      unsubSchool();
    };
  }, []);

  // Prevent back navigation when authenticated
  usePreventBackNavigation(isHydrated && isAuthenticated);

  useEffect(() => {
    if (!isHydrated) return;
    fetchUser();
  }, [isHydrated, fetchUser]);

  useEffect(() => {
    if (isHydrated && !isLoading && !isAuthenticated) {
      // Use replace to prevent back navigation to protected pages
      router.replace('/login');
    }
  }, [isHydrated, isLoading, isAuthenticated, router]);

  const activeModuleKey = getModuleKeyForPath(pathname);
  const isModuleBlocked =
    isAuthenticated &&
    !isPlatformOverview &&
    !!activeModuleKey &&
    !isModuleEnabled(activeModuleKey);

  const isSchoolRouteWithoutSelection =
    isAuthenticated &&
    isSuperAdmin &&
    isPlatformOverview &&
    pathname !== '/dashboard' &&
    pathname !== '/dashboard/schools' &&
    pathname !== '/dashboard/profile';

  const isWriteRouteBlocked =
    isAuthenticated &&
    isSuperAdmin &&
    SUPER_ADMIN_WRITE_ONLY_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );

  useEffect(() => {
    if (!isHydrated) return;

    if (isSchoolRouteWithoutSelection) {
      toast.info('Select a school first to view its School Admin portal');
      router.replace('/dashboard/schools');
      return;
    }

    if (isModuleBlocked && activeModuleKey) {
      const mod = ALL_SCHOOL_MODULES.find((m) => m.key === activeModuleKey);
      toast.error(
        `${mod?.label || 'This module'} is disabled for ${schoolName || 'this school'}`
      );
      router.replace('/dashboard');
      return;
    }

    if (isWriteRouteBlocked) {
      toast.error('Read-only mode: Super Admin cannot modify school data');
      router.replace('/dashboard');
    }
  }, [
    isHydrated,
    isSchoolRouteWithoutSelection,
    isModuleBlocked,
    isWriteRouteBlocked,
    activeModuleKey,
    schoolName,
    router,
  ]);

  if (!isHydrated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || isModuleBlocked || isSchoolRouteWithoutSelection || isWriteRouteBlocked) {
    return null;
  }

  const showReadOnlyBanner =
    isSuperAdmin && !!schoolId && pathname !== '/dashboard/schools';

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Header */}
        <Header />

        {/* Super Admin Read-Only Banner when inspecting a School Admin Portal */}
        {showReadOnlyBanner && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              <Eye className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>
                <strong>Read-Only View:</strong> Inspecting{' '}
                <strong>{schoolName}</strong> School Admin Portal (allowed modules only)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push('/dashboard/schools')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-amber-300 dark:border-amber-700 bg-background hover:bg-muted transition-colors"
              >
                <Sliders className="w-3.5 h-3.5" />
                Schools &amp; Modules
              </button>
              <button
                onClick={() => {
                  selectSchool(null);
                  router.push('/dashboard/schools');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-700 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Exit School View
              </button>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
