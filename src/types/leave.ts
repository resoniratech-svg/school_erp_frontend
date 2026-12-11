export type LeaveRole = 'STUDENT' | 'TEACHER';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Leave {
  id: string;
  userId: string;
  userName: string;
  role: LeaveRole;
  tenantId?: string;
  academicYear?: string;
  studentId?: string;
  studentName?: string;
  rollNo?: string;
  className?: string;
  parentName?: string;
  fromDate: string; // ISO Date string
  toDate: string; // ISO Date string
  reason: string;
  status: LeaveStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeavePayload {
  fromDate: Date;
  toDate: Date;
  reason: string;
  userId?: string;
  userName?: string;
  tenantId?: string;
  academicYear?: string;
  studentId?: string;
  studentName?: string;
  rollNo?: string;
  className?: string;
  parentName?: string;
}

export interface LeaveFilters {
  status?: LeaveStatus;
  role?: LeaveRole;
}
