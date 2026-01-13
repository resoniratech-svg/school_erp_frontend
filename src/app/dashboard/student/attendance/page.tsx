'use client';

import { useState, useMemo } from 'react';
import {
    Calendar,
    CheckCircle,
    XCircle,
    Clock,
    Plus,
    X,
    Users,
    TrendingUp,
    Award,
    AlertCircle,
    BarChart3,
    PieChart as PieChartIcon,
    Download,
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isWeekend, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
    PieChart,
    Pie,
    Cell,
    BarChart,
    Bar,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    PolarRadiusAxis,
    Radar,
} from 'recharts';

// Mock data for classes
const classes = [
    { id: '10-A', name: 'Class 10-A' },
    { id: '9-B', name: 'Class 9-B' },
    { id: '8-A', name: 'Class 8-A' },
];

// Mock student data with attendance records
const mockStudents = [
    { id: 1, name: 'Aarav Sharma', rollNo: '101', present: 85, absent: 10, late: 5, percentage: 85 },
    { id: 2, name: 'Aditi Patel', rollNo: '102', present: 92, absent: 5, late: 3, percentage: 92 },
    { id: 3, name: 'Arjun Singh', rollNo: '103', present: 78, absent: 15, late: 7, percentage: 78 },
    { id: 4, name: 'Diya Gupta', rollNo: '104', present: 95, absent: 3, late: 2, percentage: 95 },
    { id: 5, name: 'Ishaan Kumar', rollNo: '105', present: 88, absent: 8, late: 4, percentage: 88 },
    { id: 6, name: 'Kavya Reddy', rollNo: '106', present: 90, absent: 6, late: 4, percentage: 90 },
    { id: 7, name: 'Mira Nair', rollNo: '107', present: 82, absent: 12, late: 6, percentage: 82 },
    { id: 8, name: 'Rohan Verma', rollNo: '108', present: 75, absent: 18, late: 7, percentage: 75 },
    { id: 9, name: 'Sarthak Roy', rollNo: '109', present: 93, absent: 4, late: 3, percentage: 93 },
    { id: 10, name: 'Vihaan Malhotra', rollNo: '110', present: 87, absent: 9, late: 4, percentage: 87 },
    { id: 11, name: 'Zara Khan', rollNo: '111', present: 91, absent: 6, late: 3, percentage: 91 },
    { id: 12, name: 'Ananya Das', rollNo: '112', present: 89, absent: 7, late: 4, percentage: 89 },
];

// Monthly trend data
const monthlyTrend = [
    { month: 'Jan', present: 88, absent: 12 },
    { month: 'Feb', present: 85, absent: 15 },
    { month: 'Mar', present: 90, absent: 10 },
    { month: 'Apr', present: 87, absent: 13 },
    { month: 'May', present: 92, absent: 8 },
    { month: 'Jun', present: 89, absent: 11 },
    { month: 'Jul', present: 91, absent: 9 },
    { month: 'Aug', present: 88, absent: 12 },
    { month: 'Sep', present: 93, absent: 7 },
    { month: 'Oct', present: 90, absent: 10 },
    { month: 'Nov', present: 94, absent: 6 },
    { month: 'Dec', present: 87, absent: 13 },
];

const COLORS = {
    present: '#22c55e',
    absent: '#ef4444',
    late: '#f59e0b',
    excellent: '#8b5cf6',
    good: '#3b82f6',
    average: '#f59e0b',
    poor: '#ef4444',
};

export default function StudentAttendancePage() {
    const today = new Date();
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const [activeTab, setActiveTab] = useState<'history' | 'analysis'>('history');
    const [selectedClass, setSelectedClass] = useState(classes[0].id);
    const [analysisView, setAnalysisView] = useState<'overview' | 'individual' | 'trends'>('overview');

    // Attendance History Data
    const attendanceData = [
        { date: new Date(today.getFullYear(), today.getMonth(), 1), status: 'PRESENT' },
        { date: new Date(today.getFullYear(), today.getMonth(), 2), status: 'PRESENT' },
        { date: new Date(today.getFullYear(), today.getMonth(), 3), status: 'ABSENT' },
        { date: new Date(today.getFullYear(), today.getMonth(), 4), status: 'PRESENT' },
        { date: new Date(today.getFullYear(), today.getMonth(), 5), status: 'PRESENT' },
    ];

    const getStatus = (date: Date) => {
        if (isWeekend(date)) return 'WEEKEND';
        const record = attendanceData.find(d => isSameDay(d.date, date));
        return record ? record.status : 'PRESENT';
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'PRESENT': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
            case 'ABSENT': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
            case 'LEAVE': return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-green-400';
            case 'WEEKEND': return 'bg-muted text-muted-foreground';
            default: return 'bg-muted text-muted-foreground';
        }
    };



    // Analysis Logic
    const overallStats = useMemo(() => {
        const totalDays = 100;
        const totalPresent = mockStudents.reduce((sum, s) => sum + s.present, 0);
        const totalAbsent = mockStudents.reduce((sum, s) => sum + s.absent, 0);
        const totalLate = mockStudents.reduce((sum, s) => sum + s.late, 0);
        const avgPercentage = (totalPresent / (mockStudents.length * totalDays)) * 100;

        return {
            totalStudents: mockStudents.length,
            totalDays,
            totalPresent,
            totalAbsent,
            totalLate,
            avgPercentage: avgPercentage.toFixed(1),
        };
    }, []);

    const overallPieData = [
        { name: 'Present', value: overallStats.totalPresent, color: COLORS.present },
        { name: 'Absent', value: overallStats.totalAbsent, color: COLORS.absent },
        { name: 'Late', value: overallStats.totalLate, color: COLORS.late },
    ];

    const performanceData = useMemo(() => {
        const excellent = mockStudents.filter(s => s.percentage >= 90).length;
        const good = mockStudents.filter(s => s.percentage >= 75 && s.percentage < 90).length;
        const average = mockStudents.filter(s => s.percentage >= 60 && s.percentage < 74).length;
        const poor = mockStudents.filter(s => s.percentage < 60).length;

        return [
            { category: 'Excellent (≥90%)', count: excellent, color: COLORS.excellent },
            { category: 'Good (75-89%)', count: good, color: COLORS.good },
            { category: 'Average (60-74%)', count: average, color: COLORS.average },
            { category: 'Poor (<60%)', count: poor, color: COLORS.poor },
        ];
    }, []);

    const studentComparisonData = mockStudents.map(s => ({
        name: s.name.split(' ')[0],
        present: s.present,
        absent: s.absent,
        late: s.late,
        percentage: s.percentage,
    }));

    const topPerformers = mockStudents
        .sort((a, b) => b.percentage - a.percentage)
        .slice(0, 5)
        .map(s => ({
            student: s.name.split(' ')[0],
            attendance: s.percentage,
        }));

    return (
        <div className="space-y-6 relative max-w-7xl mx-auto pb-20 p-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Attendance Corner</h1>
                    <p className="text-muted-foreground">View your attendance history and analyze trends</p>
                </div>
            </div>

            {/* Main Tabs */}
            <div className="flex border-b">
                <button
                    onClick={() => setActiveTab('history')}
                    className={cn(
                        "px-6 py-3 font-medium transition-all border-b-2 text-sm",
                        activeTab === 'history' ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                >
                    Attendance History
                </button>
                <button
                    onClick={() => setActiveTab('analysis')}
                    className={cn(
                        "px-6 py-3 font-medium transition-all border-b-2 text-sm",
                        activeTab === 'analysis' ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                >
                    Advanced Analysis
                </button>
            </div>

            {activeTab === 'history' ? (
                <div className="space-y-6 animate-in fade-in duration-500">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 p-2 rounded-lg w-fit">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                        </span>
                        Live updates active. Last check: Just now
                    </div>

                    <div className="grid gap-6 md:grid-cols-3">
                        <div className="bg-card p-6 rounded-xl border shadow-sm transition-all hover:shadow-md">
                            <div className="flex items-center gap-4">
                                <div className="p-4 bg-green-100 dark:bg-green-900/30 rounded-full">
                                    <CheckCircle className="w-7 h-7 text-green-600 dark:text-green-400" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Present</p>
                                    <h3 className="text-3xl font-bold">22 Days</h3>
                                </div>
                            </div>
                        </div>
                        <div className="bg-card p-6 rounded-xl border shadow-sm transition-all hover:shadow-md">
                            <div className="flex items-center gap-4">
                                <div className="p-4 bg-red-100 dark:bg-red-900/30 rounded-full">
                                    <XCircle className="w-7 h-7 text-red-600 dark:text-red-400" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Absent</p>
                                    <h3 className="text-3xl font-bold">1 Day</h3>
                                </div>
                            </div>
                        </div>
                        <div className="bg-card p-6 rounded-xl border shadow-sm transition-all hover:shadow-md">
                            <div className="flex items-center gap-4">
                                <div className="p-4 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                                    <TrendingUp className="w-7 h-7 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Percentage</p>
                                    <h3 className="text-3xl font-bold">95.6%</h3>
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-3 bg-card rounded-xl border shadow-sm overflow-hidden">
                            <div className="p-6 border-b bg-muted/30">
                                <h3 className="font-bold text-lg">{format(today, 'MMMM yyyy')}</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-muted text-xs uppercase text-muted-foreground font-bold">
                                        <tr>
                                            <th className="px-6 py-4 text-left">Date</th>
                                            <th className="px-6 py-4 text-left">Day</th>
                                            <th className="px-6 py-4 text-left">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y text-sm">
                                        {days.map((day) => {
                                            if (day > today) return null;
                                            const status = getStatus(day);
                                            return (
                                                <tr key={day.toISOString()} className="hover:bg-muted/50 transition-colors">
                                                    <td className="px-6 py-4 font-bold">{format(day, 'dd MMM yyyy')}</td>
                                                    <td className="px-6 py-4 text-muted-foreground">{format(day, 'EEEE')}</td>
                                                    <td className="px-6 py-4">
                                                        <span className={cn('px-3 py-1 rounded-full text-xs font-bold uppercase tracking-tighter', getStatusColor(status))}>
                                                            {status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-8 animate-in slide-in-from-right-10 duration-500">
                    {/* Analysis Sub-Tabs */}
                    <div className="bg-muted/50 p-2 rounded-xl flex gap-2 w-fit">
                        {[
                            { id: 'overview', label: 'Summary', icon: PieChartIcon },
                            { id: 'trends', label: 'Distribution', icon: TrendingUp },
                        ].map(subTab => (
                            <button
                                key={subTab.id}
                                onClick={() => setAnalysisView(subTab.id as any)}
                                className={cn(
                                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                                    analysisView === subTab.id ? "bg-white dark:bg-gray-800 shadow-sm text-primary" : "text-muted-foreground hover:text-foreground hover:bg-white/50"
                                )}
                            >
                                <subTab.icon className="w-4 h-4" />
                                {subTab.label}
                            </button>
                        ))}
                    </div>

                    {analysisView === 'overview' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="bg-card p-6 rounded-2xl border shadow-sm">
                                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                                    <Award className="w-6 h-6 text-primary" />
                                    My Class Ranking
                                </h3>
                                {(() => {
                                    // Simulate current student data (you can replace this with actual logged-in student data)
                                    const currentStudent = { percentage: 95.6, present: 22, absent: 1 };
                                    const sortedStudents = [...mockStudents].sort((a, b) => b.percentage - a.percentage);
                                    const myRank = sortedStudents.findIndex(s => s.percentage <= currentStudent.percentage) + 1;
                                    const totalStudents = mockStudents.length;

                                    const getRankDisplay = () => {
                                        if (myRank === 1) return { icon: '🥇', color: 'text-yellow-500', bg: 'bg-yellow-50 dark:bg-yellow-900/20', border: 'border-yellow-200' };
                                        if (myRank === 2) return { icon: '🥈', color: 'text-gray-400', bg: 'bg-gray-50 dark:bg-gray-900/20', border: 'border-gray-200' };
                                        if (myRank === 3) return { icon: '🥉', color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-200' };
                                        return { icon: `#${myRank}`, color: 'text-primary', bg: 'bg-primary/5', border: 'border-primary/20' };
                                    };

                                    const rankInfo = getRankDisplay();
                                    const percentile = ((totalStudents - myRank + 1) / totalStudents * 100).toFixed(1);

                                    return (
                                        <div className="space-y-6">
                                            {/* Rank Display */}
                                            <div className={cn("p-6 rounded-xl border-2 text-center", rankInfo.bg, rankInfo.border)}>
                                                <div className="text-6xl mb-2">{rankInfo.icon}</div>
                                                <p className="text-sm text-muted-foreground uppercase tracking-wide mb-1">Your Rank</p>
                                                <p className="text-4xl font-bold mb-2">{myRank}<span className="text-lg text-muted-foreground">/{totalStudents}</span></p>
                                                <p className="text-sm font-semibold text-primary">Top {percentile}% of class</p>
                                            </div>

                                            {/* Stats Grid */}
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-900">
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Attendance</p>
                                                    <p className="text-2xl font-bold text-green-700 dark:text-green-400">{currentStudent.percentage}%</p>
                                                </div>
                                                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-900">
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Present Days</p>
                                                    <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{currentStudent.present}</p>
                                                </div>
                                            </div>

                                            {/* Comparison with Top Student */}
                                            {myRank > 1 && (
                                                <div className="bg-muted/50 p-4 rounded-lg">
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Gap from Top</p>
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1 bg-background rounded-full h-2 overflow-hidden">
                                                            <div
                                                                className="bg-primary h-full rounded-full transition-all"
                                                                style={{ width: `${(currentStudent.percentage / sortedStudents[0].percentage) * 100}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-sm font-bold text-primary">
                                                            {(sortedStudents[0].percentage - currentStudent.percentage).toFixed(1)}%
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                            <div className="bg-card p-6 rounded-2xl border shadow-sm">
                                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                                    <Award className="w-6 h-6 text-primary" />
                                    Top 10 Students
                                </h3>
                                <div className="space-y-3">
                                    {mockStudents
                                        .sort((a, b) => b.percentage - a.percentage)
                                        .slice(0, 10)
                                        .map((student, index) => {
                                            const rank = index + 1;
                                            const getMedalColor = () => {
                                                if (rank === 1) return 'text-yellow-500';
                                                if (rank === 2) return 'text-gray-400';
                                                if (rank === 3) return 'text-amber-600';
                                                return 'text-muted-foreground';
                                            };

                                            return (
                                                <div
                                                    key={student.id}
                                                    className={cn(
                                                        "flex items-center gap-4 p-3 rounded-lg transition-all hover:shadow-md",
                                                        rank <= 3 ? "bg-gradient-to-r from-primary/5 to-transparent border border-primary/20" : "bg-muted/30"
                                                    )}
                                                >
                                                    <div className="flex items-center justify-center w-8 h-8 shrink-0">
                                                        {rank <= 3 ? (
                                                            <Award className={cn("w-6 h-6", getMedalColor())} />
                                                        ) : (
                                                            <span className="text-sm font-bold text-muted-foreground">#{rank}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-semibold text-sm truncate">{student.name}</p>
                                                        <p className="text-xs text-muted-foreground">Roll No. {student.rollNo}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-lg font-bold text-primary">{student.percentage}%</p>
                                                        <p className="text-xs text-muted-foreground">{student.present} days</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                </div>
                            </div>
                        </div>
                    )}

                    {analysisView === 'trends' && (
                        <div className="space-y-8">
                            <div className="bg-card p-8 rounded-2xl border shadow-sm">
                                <h3 className="text-xl font-bold mb-8">Attendance Distribution</h3>
                                <ResponsiveContainer width="100%" height={400}>
                                    <BarChart data={[
                                        { range: '0-60%', count: mockStudents.filter(s => s.percentage < 60).length, fill: COLORS.poor },
                                        { range: '60-75%', count: mockStudents.filter(s => s.percentage >= 60 && s.percentage < 75).length, fill: COLORS.average },
                                        { range: '75-85%', count: mockStudents.filter(s => s.percentage >= 75 && s.percentage < 85).length, fill: COLORS.good },
                                        { range: '85-95%', count: mockStudents.filter(s => s.percentage >= 85 && s.percentage < 95).length, fill: COLORS.excellent },
                                        { range: '95-100%', count: mockStudents.filter(s => s.percentage >= 95).length, fill: COLORS.present },
                                    ]}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="range" />
                                        <YAxis label={{ value: 'Number of Students', angle: -90, position: 'insideLeft' }} />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="bg-card p-3 rounded-lg border shadow-lg">
                                                            <p className="font-semibold">{payload[0].payload.range}</p>
                                                            <p className="text-sm text-muted-foreground">
                                                                {payload[0].value} student{payload[0].value !== 1 ? 's' : ''}
                                                            </p>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                                            {[
                                                { range: '0-60%', count: mockStudents.filter(s => s.percentage < 60).length, fill: COLORS.poor },
                                                { range: '60-75%', count: mockStudents.filter(s => s.percentage >= 60 && s.percentage < 75).length, fill: COLORS.average },
                                                { range: '75-85%', count: mockStudents.filter(s => s.percentage >= 75 && s.percentage < 85).length, fill: COLORS.good },
                                                { range: '85-95%', count: mockStudents.filter(s => s.percentage >= 85 && s.percentage < 95).length, fill: COLORS.excellent },
                                                { range: '95-100%', count: mockStudents.filter(s => s.percentage >= 95).length, fill: COLORS.present },
                                            ].map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
