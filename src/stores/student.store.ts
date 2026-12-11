import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';

export interface StudentRecord {
  id: string;
  tenantId: string;
  academicYear?: string;
  admissionNo: string;
  rollNo?: string;
  name: string;
  class: string;
  gender: string;
  phone: string;
  alternatePhone?: string;
  email: string;
  dob: string;
  bloodGroup: string;
  parentName?: string;
  parentEmail?: string;
  parentPassword?: string;
  createdByTeacherId?: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  address: string;
  status: string;
}

const INITIAL_STUDENTS: StudentRecord[] = [];

interface StudentState {
  students: StudentRecord[];
  addStudent: (student: Omit<StudentRecord, 'id'>) => StudentRecord;
  updateStudent: (id: string, updates: Partial<StudentRecord>) => void;
  resetParentPassword: (id: string, newPassword: string) => void;
  deleteStudent: (id: string) => void;
}

export const useStudentStore = create<StudentState>()(
  persist(
    (set) => ({
      students: INITIAL_STUDENTS,

      addStudent: (student) => {
        const { academicYear } = getActiveTenantScope();
        const newStudent: StudentRecord = {
          ...student,
          academicYear: student.academicYear || academicYear,
          id: `STD-${Date.now()}`,
        };
        set((state) => ({
          students: [newStudent, ...state.students],
        }));
        return newStudent;
      },

      updateStudent: (id, updates) => {
        set((state) => ({
          students: state.students.map((s) => (s.id === id ? { ...s, ...updates } : s)),
        }));
      },

      resetParentPassword: (id, newPassword) => {
        set((state) => ({
          students: state.students.map((s) =>
            s.id === id ? { ...s, parentPassword: newPassword } : s
          ),
        }));
      },

      deleteStudent: (id) => {
        set((state) => ({
          students: state.students.filter((s) => s.id !== id),
        }));
      },
    }),
    {
      name: 'school-erp-students',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (version < 3) {
          return { students: [] };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
