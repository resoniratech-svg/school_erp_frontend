import { redirect } from 'next/navigation';

export default function LiveAttendanceRedirectPage() {
  redirect('/dashboard/teacher/attendance');
}
