import { redirect } from 'next/navigation';

export default function StudentCircularsRedirectPage() {
  redirect('/dashboard/student/announcements');
}
