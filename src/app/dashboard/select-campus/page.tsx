'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function SelectCampusRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard/schools');
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Redirecting to Schools...</p>
      </div>
    </div>
  );
}
