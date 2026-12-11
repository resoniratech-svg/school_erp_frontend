// ===========================================
// 🔐 AUTH STORE
// Zustand store for authentication state
// ===========================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import Cookies from 'js-cookie';
import apiClient, { ApiResponse } from '@/lib/api';
import { useSchoolStore } from '@/stores/school.store';
import { getTeacherPrimaryClassEntry, useTeacherStore } from '@/stores/teacher.store';
import { useStudentStore } from '@/stores/student.store';

// ===========================================
// 📋 TYPES
// ===========================================

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT' | 'STUDENT';
  tenantId: string | null;
  assignedClass?: string | null;
  studentId?: string | null;
  studentName?: string | null;
  rollNo?: string | null;
  permissions: string[];
  isEmailVerified: boolean;
  phone?: string;
  tenant?: {
    id: string;
    name: string;
    code: string;
    isActive: boolean;
  } | null;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchUser: () => Promise<void>;
  setUser: (user: User | null) => void;
  clearError: () => void;
}

// ===========================================
// 🏪 AUTH STORE
// ===========================================

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      // State
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      // Actions
      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });

        try {
          const normalizedEmail = email.trim().toLowerCase();

          // Support built-in Super Admin credentials via login form
          if (normalizedEmail === 'superadmin@schoolerp.com' && password === 'superadmin123') {
            useSchoolStore.getState().selectSchool(null);
            set({
              user: {
                id: 'SUPER001',
                email: 'superadmin@schoolerp.com',
                firstName: 'Super',
                lastName: 'Admin',
                role: 'SUPER_ADMIN',
                tenantId: null,
                permissions: ['*'],
                isEmailVerified: true,
                phone: '+91 99999 99999',
                tenant: null,
              },
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return;
          }

          // Check Super Admin-created School Admin accounts in local school store
          const localAdminExists = useSchoolStore
            .getState()
            .schoolAdmins.some((a) => a.email.toLowerCase() === normalizedEmail);

          if (localAdminExists) {
            const { account, school } = useSchoolStore
              .getState()
              .authenticateSchoolAdmin(email, password);

            set({
              user: {
                id: account.id,
                email: account.email,
                firstName: account.firstName,
                lastName: account.lastName,
                role: 'SCHOOL_ADMIN',
                tenantId: school.id,
                permissions: ['school:*'],
                isEmailVerified: true,
                phone: account.phone,
                tenant: {
                  id: school.id,
                  name: school.name,
                  code: school.code,
                  isActive: school.isActive,
                },
              },
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return;
          }

          // Check School Admin-created Teacher accounts in local teacher store
          const teacher = useTeacherStore
            .getState()
            .allTeachers.find((t) => t.email.toLowerCase() === normalizedEmail);

          if (teacher) {
            if (!teacher.password || teacher.password !== password) {
              throw new Error('Invalid email or password');
            }
            if (teacher.status === 'INACTIVE') {
              throw new Error('Your Teacher account is deactivated. Contact School Admin.');
            }
            const school = useSchoolStore
              .getState()
              .schools.find((s) => s.id === teacher.tenantId);
            if (!school) {
              throw new Error('Assigned school not found');
            }
            if (!school.isActive) {
              throw new Error(`${school.name} is currently inactive. Contact Super Admin.`);
            }

            const primaryClassEntry = getTeacherPrimaryClassEntry(teacher);
            if (primaryClassEntry?.academicYear) {
              useSchoolStore
                .getState()
                .setSelectedAcademicYear(primaryClassEntry.academicYear, school.id);
            }

            set({
              user: {
                id: teacher.id,
                email: teacher.email,
                firstName: teacher.firstName,
                lastName: teacher.lastName,
                role: 'TEACHER',
                tenantId: school.id,
                assignedClass: primaryClassEntry?.className || teacher.assignedClass || null,
                permissions: [],
                isEmailVerified: true,
                phone: teacher.phone,
                tenant: {
                  id: school.id,
                  name: school.name,
                  code: school.code,
                  isActive: school.isActive,
                },
              },
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return;
          }

          // Check Teacher/Admin-created Parent accounts in local student store
          const studentForParent = useStudentStore
            .getState()
            .students.find((s) => (s.parentEmail || '').trim().toLowerCase() === normalizedEmail);

          if (studentForParent) {
            if (!studentForParent.parentPassword || studentForParent.parentPassword !== password) {
              throw new Error('Invalid email or password');
            }
            if (studentForParent.status === 'Inactive') {
              throw new Error('Parent/Student account is inactive. Contact your teacher or School Admin.');
            }
            const school = useSchoolStore
              .getState()
              .schools.find((sc) => sc.id === studentForParent.tenantId);
            if (!school) {
              throw new Error('Assigned school not found');
            }
            if (!school.isActive) {
              throw new Error(`${school.name} is currently inactive. Contact Super Admin.`);
            }

            const rawParentName =
              studentForParent.parentName ||
              studentForParent.fatherName ||
              studentForParent.guardianName ||
              studentForParent.motherName ||
              'Parent';
            const nameParts = rawParentName.trim().split(/\s+/);
            const firstName = nameParts[0] || 'Parent';
            const lastName = nameParts.slice(1).join(' ');

            const studentYear =
              studentForParent.academicYear || undefined;
            if (studentYear) {
              useSchoolStore
                .getState()
                .setSelectedAcademicYear(studentYear, school.id);
            }

            set({
              user: {
                id: `PAR-${studentForParent.id}`,
                email: studentForParent.parentEmail || normalizedEmail,
                firstName,
                lastName,
                role: 'PARENT',
                tenantId: school.id,
                assignedClass: studentForParent.class || null,
                studentId: studentForParent.id,
                studentName: studentForParent.name,
                rollNo: studentForParent.rollNo || null,
                permissions: ['parent:*'],
                isEmailVerified: true,
                phone: studentForParent.phone,
                tenant: {
                  id: school.id,
                  name: school.name,
                  code: school.code,
                  isActive: school.isActive,
                },
              },
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return;
          }

          const response = await apiClient.post<ApiResponse<{
            user: User;
            tokens: { accessToken: string; refreshToken: string };
          }>>('/auth/login', { email, password });

          if (response.data.success && response.data.data) {
            const { user, tokens } = response.data.data;

            // Store tokens in cookies
            Cookies.set('accessToken', tokens.accessToken, {
              expires: 1 / 96, // 15 minutes
              sameSite: 'lax',
            });
            Cookies.set('refreshToken', tokens.refreshToken, {
              expires: 7, // 7 days
              sameSite: 'lax',
            });

            set({
              user,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Login failed';
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: message,
          });
          throw error;
        }
      },

      logout: async () => {
        try {
          if (Cookies.get('accessToken')) {
            await apiClient.post('/auth/logout');
          }
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          // Clear tokens & Super Admin selected school
          Cookies.remove('accessToken');
          Cookies.remove('refreshToken');
          useSchoolStore.getState().selectSchool(null);

          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
        }
      },

      fetchUser: async () => {
        const token = Cookies.get('accessToken');

        if (!token) {
          set({ isLoading: false });
          return;
        }

        set({ isLoading: true });

        try {
          const response = await apiClient.get<ApiResponse<{ user: User }>>('/auth/me');

          if (response.data.success && response.data.data?.user) {
            set({
              user: response.data.data.user,
              isAuthenticated: true,
              isLoading: false,
            });
          }
        } catch (error) {
          Cookies.remove('accessToken');
          Cookies.remove('refreshToken');

          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      setUser: (user: User | null) => {
        set({
          user,
          isAuthenticated: !!user,
        });
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// ===========================================
// 🔧 PERMISSION HELPERS
// ===========================================

export function useHasPermission(permission: string): boolean {
  const { user } = useAuthStore();

  if (!user) return false;

  // Super Admin has all permissions
  if (user.role === 'SUPER_ADMIN') return true;

  return user.permissions.includes(permission);
}

export function useHasRole(...roles: User['role'][]): boolean {
  const { user } = useAuthStore();

  if (!user) return false;

  return roles.includes(user.role);
}

export function useIsAdmin(): boolean {
  const { user } = useAuthStore();

  if (!user) return false;

  return user.role === 'SUPER_ADMIN' || user.role === 'SCHOOL_ADMIN';
}

export function useIsSuperAdmin(): boolean {
  const { user } = useAuthStore();

  return user?.role === 'SUPER_ADMIN';
}
