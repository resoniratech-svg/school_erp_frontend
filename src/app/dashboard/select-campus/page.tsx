'use client';

import { useRouter } from 'next/navigation';
import { Building2, GraduationCap, IndianRupee } from 'lucide-react';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { CAMPUSES, useCampusStore } from '@/stores/campus.store';
import { useAuthStore } from '@/stores/auth.store';

export default function SelectCampusPage() {
    const router = useRouter();
    const { setSelectedCampus } = useCampusStore();
    const { user } = useAuthStore();

    const handleSelectCampus = (campus: typeof CAMPUSES[0]) => {
        setSelectedCampus(campus);
        router.push('/dashboard');
    };

    return (
        <div className="min-h-screen bg-background p-8 flex flex-col items-center">
            <div className="max-w-6xl w-full space-y-8 animate-in fade-in duration-500">
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center p-4 bg-primary/10 rounded-full mb-4">
                        <Building2 className="w-12 h-12 text-primary" />
                    </div>
                    <h1 className="text-4xl font-bold tracking-tight text-primary">Select Your Campus</h1>
                    <p className="text-xl text-muted-foreground">
                        Welcome, {user?.firstName}. Please select a campus to manage.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-8">
                    {CAMPUSES.map((campus) => (
                        <div
                            key={campus.id}
                            onClick={() => handleSelectCampus(campus)}
                            className="group relative overflow-hidden rounded-3xl border bg-card p-8 shadow-md transition-all hover:shadow-2xl hover:-translate-y-2 cursor-pointer"
                        >
                            <div className={`absolute inset-0 opacity-0 group-hover:opacity-5 transition-opacity bg-gradient-to-br ${campus.color}`} />
                            <div className="flex justify-between items-start mb-6">
                                <div className={`p-4 rounded-2xl bg-gradient-to-br ${campus.color} text-white shadow-lg transform group-hover:scale-110 transition-transform duration-300`}>
                                    <Building2 className="w-8 h-8" />
                                </div>
                                <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-muted border">
                                    {campus.id.toUpperCase()}
                                </span>
                            </div>
                            <h3 className="font-bold text-2xl mb-2 group-hover:text-primary transition-colors">{campus.name}</h3>
                            <p className="text-sm text-muted-foreground flex items-center gap-1 mb-8">
                                <Building2 className="w-4 h-4" /> {campus.location}
                            </p>

                            <div className="grid grid-cols-2 gap-6 pt-6 border-t">
                                <div>
                                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider flex items-center gap-1">
                                        <IndianRupee className="w-3 h-3" /> Revenue
                                    </p>
                                    <p className="font-bold text-xl text-emerald-600 mt-1">
                                        {formatCurrency(campus.revenue)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider flex items-center gap-1">
                                        <GraduationCap className="w-3 h-3" /> Students
                                    </p>
                                    <p className="font-bold text-xl mt-1">
                                        {formatNumber(campus.students)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
