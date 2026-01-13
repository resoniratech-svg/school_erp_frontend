'use client';

import { mockStudentProfile } from '@/data/student-mock';
import { User, Phone, Mail, MapPin, Calendar, Shield, Heart, GraduationCap, Award, BookOpen, Briefcase, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export default function StudentProfilePage() {
    const { parents, guardian, stats } = mockStudentProfile;

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
                <p className="text-muted-foreground">View student and family information</p>
            </div>

            {/* Student Profile Card */}
            <Card>
                <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-background p-6 border-b">
                    <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
                        {/* Student Avatar */}
                        <div className="relative">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-3xl text-white font-bold shadow-lg ring-4 ring-background">
                                {mockStudentProfile.name[0]}
                            </div>
                            <div className="absolute -bottom-1 -right-1 bg-green-500 w-6 h-6 rounded-full border-4 border-background" />
                        </div>

                        {/* Student Basic Info */}
                        <div className="flex-1 space-y-3">
                            <div>
                                <h2 className="text-2xl font-bold">{mockStudentProfile.name}</h2>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <Badge variant="secondary" className="font-semibold">
                                        Class {mockStudentProfile.class}
                                    </Badge>
                                    <Badge variant="secondary" className="font-semibold">
                                        Roll No. {mockStudentProfile.rollNo}
                                    </Badge>
                                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400">
                                        Active Student
                                    </Badge>
                                </div>
                            </div>

                            {/* Quick Stats */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                                <StatBox label="Attendance" value={`${stats.attendance}%`} variant="success" />
                                <StatBox label="Pending Work" value={stats.assignmentsPending} variant="warning" />
                                <StatBox label="Upcoming Exams" value={stats.upcomingExams} variant="info" />
                                <StatBox label="Fee Status" value={stats.feeDue === 0 ? 'Paid' : `₹${stats.feeDue}`} variant={stats.feeDue === 0 ? 'success' : 'danger'} />
                            </div>
                        </div>
                    </div>
                </div>

                <CardContent className="p-6 space-y-6">
                    {/* Personal Information */}
                    <div>
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <User className="w-5 h-5 text-primary" />
                            Personal Information
                        </h3>
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <DetailItem icon={User} label="Student ID" value={mockStudentProfile.id} />
                            <DetailItem icon={Calendar} label="Date of Birth" value={mockStudentProfile.dob} />
                            <DetailItem icon={Mail} label="Email Address" value={mockStudentProfile.email} />
                            <DetailItem icon={Phone} label="Phone Number" value={mockStudentProfile.phone} />
                            <DetailItem icon={MapPin} label="Residential Address" value={mockStudentProfile.address} className="md:col-span-2 lg:col-span-3" />
                        </div>
                    </div>

                    <Separator />

                    {/* Academic Information */}
                    <div>
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <GraduationCap className="w-5 h-5 text-primary" />
                            Academic Details
                        </h3>
                        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <DetailItem icon={BookOpen} label="Class & Section" value={mockStudentProfile.class} />
                            <DetailItem icon={Award} label="Roll Number" value={mockStudentProfile.rollNo} />
                            <DetailItem icon={Calendar} label="Academic Year" value="2023-2024" />
                            <DetailItem icon={Calendar} label="Admission Date" value="June 2023" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Parents Information */}
            <div className="grid md:grid-cols-2 gap-6">
                {/* Father's Details Card */}
                <Card>
                    <CardHeader className="bg-blue-50/50 dark:bg-blue-950/20 border-b">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                                <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                                <CardTitle className="text-blue-700 dark:text-blue-400">Father's Details</CardTitle>
                                <CardDescription>Primary guardian information</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-4">
                        <DetailItem icon={User} label="Full Name" value={parents?.father.name} />
                        <DetailItem icon={Briefcase} label="Occupation" value={parents?.father.occupation} />
                        <DetailItem icon={Phone} label="Phone Number" value={parents?.father.phone} />
                        <DetailItem icon={Mail} label="Email Address" value={parents?.father.email} />
                    </CardContent>
                </Card>

                {/* Mother's Details Card */}
                <Card>
                    <CardHeader className="bg-pink-50/50 dark:bg-pink-950/20 border-b">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-pink-100 dark:bg-pink-900/30 rounded-lg">
                                <User className="w-5 h-5 text-pink-600 dark:text-pink-400" />
                            </div>
                            <div>
                                <CardTitle className="text-pink-700 dark:text-pink-400">Mother's Details</CardTitle>
                                <CardDescription>Secondary guardian information</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-4">
                        <DetailItem icon={User} label="Full Name" value={parents?.mother.name} />
                        <DetailItem icon={Briefcase} label="Occupation" value={parents?.mother.occupation} />
                        <DetailItem icon={Phone} label="Phone Number" value={parents?.mother.phone} />
                        <DetailItem icon={Mail} label="Email Address" value={parents?.mother.email} />
                    </CardContent>
                </Card>
            </div>

            {/* Guardian/Emergency Contact Card */}
            <Card>
                <CardHeader className="bg-amber-50/50 dark:bg-amber-950/20 border-b">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg">
                                <Shield className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                            </div>
                            <div>
                                <CardTitle className="text-amber-700 dark:text-amber-400">Emergency Contact</CardTitle>
                                <CardDescription>Guardian and emergency contact information</CardDescription>
                            </div>
                        </div>
                        <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400">
                            Emergency
                        </Badge>
                    </div>
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <DetailItem icon={User} label="Guardian Name" value={guardian.name} />
                        <DetailItem icon={Heart} label="Relationship" value={guardian.relation} />
                        <DetailItem icon={Phone} label="Contact Phone" value={guardian.phone} />
                        <DetailItem icon={Mail} label="Email Address" value={guardian.email} />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

// Helper Components
function StatBox({ label, value, variant }: { label: string, value: string | number, variant: 'success' | 'warning' | 'info' | 'danger' }) {
    const styles = {
        success: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400 dark:border-green-900',
        warning: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900',
        info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900',
        danger: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-900'
    };

    return (
        <div className={cn('px-3 py-2 rounded-lg border text-center transition-all hover:shadow-md', styles[variant])}>
            <div className="text-lg font-bold">{value}</div>
            <div className="text-xs font-medium opacity-90">{label}</div>
        </div>
    );
}

function DetailItem({ icon: Icon, label, value, className }: { icon: any, label: string, value: any, className?: string }) {
    return (
        <div className={cn('flex items-start gap-3 group', className)}>
            <div className="p-2 bg-muted rounded-lg shrink-0 mt-0.5 group-hover:bg-primary/10 transition-colors">
                <Icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
                <p className="text-sm font-semibold text-foreground break-words">{value || '—'}</p>
            </div>
        </div>
    );
}
