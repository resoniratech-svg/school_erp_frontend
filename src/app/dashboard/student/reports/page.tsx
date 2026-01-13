'use client';

import { useState } from 'react';
import { Calendar, FileText, Award, Eye, X, Clock, Download, TrendingUp } from 'lucide-react';

// Exam results data
const examResults = [
    {
        id: '1',
        name: 'Formative Assessment 1 (FA1) 2025-26',
        type: 'FA1',
        subject: 'Mathematics',
        examDate: '2025-07-15 - 2025-07-20',
        status: 'Published',
        totalMarks: 100,
        obtainedMarks: 85,
        percentage: 85,
        grade: 'A',
        rank: 12,
        totalStudents: 158,
        subjects: [
            { name: 'Mathematics', marks: 22, maxMarks: 25, percentage: 88 },
            { name: 'Science', marks: 21, maxMarks: 25, percentage: 84 },
            { name: 'English', marks: 20, maxMarks: 25, percentage: 80 },
            { name: 'Hindi', marks: 22, maxMarks: 25, percentage: 88 },
        ],
    },
    {
        id: '2',
        name: 'Formative Assessment 2 (FA2) 2025-26',
        type: 'FA2',
        subject: 'Mathematics',
        examDate: '2025-09-10 - 2025-09-15',
        status: 'Published',
        totalMarks: 100,
        obtainedMarks: 78,
        percentage: 78,
        grade: 'B+',
        rank: 18,
        totalStudents: 158,
        subjects: [
            { name: 'Mathematics', marks: 20, maxMarks: 25, percentage: 80 },
            { name: 'Science', marks: 19, maxMarks: 25, percentage: 76 },
            { name: 'English', marks: 18, maxMarks: 25, percentage: 72 },
            { name: 'Hindi', marks: 21, maxMarks: 25, percentage: 84 },
        ],
    },
    {
        id: '3',
        name: 'Summative Assessment 1 (SA1) 2025-26',
        type: 'SA1',
        subject: 'All Subjects',
        examDate: '2025-10-15 - 2025-10-28',
        status: 'Published',
        totalMarks: 400,
        obtainedMarks: 328,
        percentage: 82,
        grade: 'A',
        rank: 15,
        totalStudents: 158,
        subjects: [
            { name: 'Mathematics', marks: 85, maxMarks: 100, percentage: 85 },
            { name: 'Science', marks: 82, maxMarks: 100, percentage: 82 },
            { name: 'English', marks: 78, maxMarks: 100, percentage: 78 },
            { name: 'Hindi', marks: 83, maxMarks: 100, percentage: 83 },
        ],
    },
    {
        id: '4',
        name: 'Formative Assessment 3 (FA3) 2025-26',
        type: 'FA3',
        subject: 'All Subjects',
        examDate: '2025-12-10 - 2025-12-15',
        status: 'Published',
        totalMarks: 100,
        obtainedMarks: 88,
        percentage: 88,
        grade: 'A',
        rank: 8,
        totalStudents: 158,
        subjects: [
            { name: 'Mathematics', marks: 23, maxMarks: 25, percentage: 92 },
            { name: 'Science', marks: 22, maxMarks: 25, percentage: 88 },
            { name: 'English', marks: 21, maxMarks: 25, percentage: 84 },
            { name: 'Hindi', marks: 22, maxMarks: 25, percentage: 88 },
        ],
    },
];

// Weekly test results data
const weeklyTestResults = [
    {
        id: 'w1',
        name: 'Weekly Test 1 - November 2025',
        type: 'Weekly Test',
        subject: 'All Subjects',
        examDate: '2025-11-05 - 2025-11-08',
        status: 'Published',
        totalMarks: 100,
        obtainedMarks: 82,
        percentage: 82,
        grade: 'A',
        subjects: [
            { name: 'Mathematics', marks: 22, maxMarks: 25, percentage: 88 },
            { name: 'Science', marks: 20, maxMarks: 25, percentage: 80 },
            { name: 'English', marks: 19, maxMarks: 25, percentage: 76 },
            { name: 'Hindi', marks: 21, maxMarks: 25, percentage: 84 },
        ],
    },
    {
        id: 'w2',
        name: 'Weekly Test 2 - December 2025',
        type: 'Weekly Test',
        subject: 'All Subjects',
        examDate: '2025-12-03 - 2025-12-06',
        status: 'Published',
        totalMarks: 100,
        obtainedMarks: 86,
        percentage: 86,
        grade: 'A',
        subjects: [
            { name: 'Mathematics', marks: 23, maxMarks: 25, percentage: 92 },
            { name: 'Science', marks: 21, maxMarks: 25, percentage: 84 },
            { name: 'English', marks: 20, maxMarks: 25, percentage: 80 },
            { name: 'Social Science', marks: 22, maxMarks: 25, percentage: 88 },
        ],
    },
];

export default function StudentReportsPage() {
    const [activeTab, setActiveTab] = useState<'exams' | 'weekly'>('exams');
    const [selectedResult, setSelectedResult] = useState<any>(null);
    const [showDetailsModal, setShowDetailsModal] = useState(false);

    const handleViewDetails = (result: any) => {
        setSelectedResult(result);
        setShowDetailsModal(true);
    };

    const getStatusBadgeColor = (status: string) => {
        if (status === 'Published') return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
    };

    const getTypeBadgeColor = (type: string) => {
        if (type.startsWith('FA')) return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
        if (type.startsWith('SA')) return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
        if (type === 'Weekly Test') return 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400';
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    };

    const getGradeColor = (grade: string) => {
        if (grade === 'A' || grade === 'A+') return 'text-green-600 dark:text-green-400';
        if (grade === 'B' || grade === 'B+') return 'text-blue-600 dark:text-blue-400';
        if (grade === 'C' || grade === 'C+') return 'text-orange-600 dark:text-orange-400';
        return 'text-red-600 dark:text-red-400';
    };

    const avgPercentage = examResults.reduce((sum, e) => sum + e.percentage, 0) / examResults.length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">My Reports</h1>
                    <p className="text-muted-foreground mt-1">View your exam results and performance reports</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-800 rounded-lg hover:bg-muted transition-colors">
                    <Download className="w-5 h-5" />
                    Download Report
                </button>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Total Exams</p>
                            <p className="text-4xl font-bold text-blue-600 mt-2">{examResults.length}</p>
                        </div>
                        <div className="w-14 h-14 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                            <FileText className="w-7 h-7 text-blue-600" />
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Average Score</p>
                            <p className="text-4xl font-bold text-green-600 mt-2">{avgPercentage.toFixed(0)}%</p>
                        </div>
                        <div className="w-14 h-14 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                            <TrendingUp className="w-7 h-7 text-green-600" />
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Best Performance</p>
                            <p className="text-4xl font-bold text-purple-600 mt-2">{Math.max(...examResults.map(e => e.percentage))}%</p>
                        </div>
                        <div className="w-14 h-14 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                            <Award className="w-7 h-7 text-purple-600" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800">
                <button
                    onClick={() => setActiveTab('exams')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'exams'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Exam Results
                </button>
                <button
                    onClick={() => setActiveTab('weekly')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'weekly'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Weekly Test Results
                </button>
            </div>

            {/* Exam Results Tab */}
            {activeTab === 'exams' && (
                <div className="space-y-4">
                    {examResults.map((result) => (
                        <div
                            key={result.id}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                {/* Left Section - Result Info */}
                                <div className="flex-1 space-y-3">
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <h3 className="text-xl font-bold">{result.name}</h3>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(result.status)}`}>
                                            {result.status}
                                        </span>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(result.type)}`}>
                                            {result.type}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4" />
                                            <span>{result.examDate}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Award className="w-4 h-4" />
                                            <span>Rank: {result.rank}/{result.totalStudents}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Section - Score & Actions */}
                                <div className="flex items-center gap-6">
                                    <div className="text-right">
                                        <p className="text-sm text-gray-600 dark:text-gray-400">Score</p>
                                        <p className="text-3xl font-bold text-green-600">{result.percentage}%</p>
                                        <p className={`text-lg font-bold ${getGradeColor(result.grade)}`}>Grade: {result.grade}</p>
                                    </div>

                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleViewDetails(result)}
                                            className="p-3 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors"
                                            title="View Details"
                                        >
                                            <Eye className="w-5 h-5 text-blue-600" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Weekly Test Results Tab */}
            {activeTab === 'weekly' && (
                <div className="space-y-4">
                    {weeklyTestResults.map((result) => (
                        <div
                            key={result.id}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                {/* Left Section - Result Info */}
                                <div className="flex-1 space-y-3">
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <h3 className="text-xl font-bold">{result.name}</h3>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(result.status)}`}>
                                            {result.status}
                                        </span>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(result.type)}`}>
                                            {result.type}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4" />
                                            <span>{result.examDate}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Section - Score & Actions */}
                                <div className="flex items-center gap-6">
                                    <div className="text-right">
                                        <p className="text-sm text-gray-600 dark:text-gray-400">Score</p>
                                        <p className="text-3xl font-bold text-green-600">{result.percentage}%</p>
                                        <p className={`text-lg font-bold ${getGradeColor(result.grade)}`}>Grade: {result.grade}</p>
                                    </div>

                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleViewDetails(result)}
                                            className="p-3 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors"
                                            title="View Details"
                                        >
                                            <Eye className="w-5 h-5 text-blue-600" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Result Details Modal */}
            {showDetailsModal && selectedResult && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden border border-gray-200 dark:border-gray-800">
                        {/* Modal Header */}
                        <div className="p-6 border-b border-gray-200 dark:border-gray-800 bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{selectedResult.name}</h2>
                                    <div className="flex items-center gap-3 mt-2">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(selectedResult.status)}`}>
                                            {selectedResult.status}
                                        </span>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(selectedResult.type)}`}>
                                            {selectedResult.type}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowDetailsModal(false)}
                                    className="p-2 hover:bg-white/50 dark:hover:bg-gray-800/50 rounded-lg transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
                            {/* Overall Performance */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 text-center">
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Marks</p>
                                    <p className="font-bold text-2xl">{selectedResult.totalMarks}</p>
                                </div>
                                <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 text-center">
                                    <p className="text-sm text-green-600/80 mb-1">Obtained</p>
                                    <p className="font-bold text-2xl text-green-600">{selectedResult.obtainedMarks}</p>
                                </div>
                                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 text-center">
                                    <p className="text-sm text-blue-600/80 mb-1">Percentage</p>
                                    <p className="font-bold text-2xl text-blue-600">{selectedResult.percentage}%</p>
                                </div>
                                <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 text-center">
                                    <p className="text-sm text-purple-600/80 mb-1">Grade</p>
                                    <p className={`font-bold text-2xl ${getGradeColor(selectedResult.grade)}`}>{selectedResult.grade}</p>
                                </div>
                            </div>

                            {/* Subject-wise Marks */}
                            <div>
                                <h3 className="text-lg font-bold mb-4">Subject-wise Performance</h3>
                                <div className="space-y-3">
                                    {selectedResult.subjects.map((subject: any, index: number) => (
                                        <div
                                            key={index}
                                            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="font-bold text-lg">{subject.name}</p>
                                                <div className="text-right">
                                                    <p className="font-bold text-xl text-green-600">{subject.marks}/{subject.maxMarks}</p>
                                                    <p className="text-sm text-gray-600 dark:text-gray-400">{subject.percentage}%</p>
                                                </div>
                                            </div>
                                            <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${subject.percentage >= 80 ? 'bg-green-500' :
                                                            subject.percentage >= 60 ? 'bg-blue-500' :
                                                                subject.percentage >= 40 ? 'bg-orange-500' :
                                                                    'bg-red-500'
                                                        }`}
                                                    style={{ width: `${subject.percentage}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-6 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                            <button
                                onClick={() => setShowDetailsModal(false)}
                                className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
