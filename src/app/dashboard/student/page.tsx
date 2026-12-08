import { redirect } from 'next/navigation';

export default function StudentPortalRootRedirect() {
  redirect('/dashboard');
}
