'use client';

import { useState } from 'react';
import { Calendar, FileText, Award, Eye, X, Clock } from 'lucide-react';

// Dummy exam data matching the reference image
const studentExams = [
    {
        id: '1',
        name: 'Formative Assessment 1 (FA1) 2025-26',
        type: 'FA1',
        subject: 'Mathematics',
        startDate: '2025-07-15',
        endDate: '2025-07-20',
        status: 'Completed',
        marksStatus: 'Marks Submitted',
        marksEntered: '68/68',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2025-07-15', day: 'Monday', subject: 'Mathematics', time: '10:00 AM - 11:00 AM' },
            { date: '2025-07-16', day: 'Tuesday', subject: 'Science', time: '10:00 AM - 11:00 AM' },
            { date: '2025-07-17', day: 'Wednesday', subject: 'English', time: '10:00 AM - 11:00 AM' },
            { date: '2025-07-18', day: 'Thursday', subject: 'Hindi', time: '10:00 AM - 11:00 AM' },
            { date: '2025-07-19', day: 'Friday', subject: 'Social Science', time: '10:00 AM - 11:00 AM' },
        ],
    },
    {
        id: '2',
        name: 'Formative Assessment 2 (FA2) 2025-26',
        type: 'FA2',
        subject: 'Mathematics',
        startDate: '2025-09-10',
        endDate: '2025-09-15',
        status: 'Completed',
        marksStatus: 'Marks Submitted',
        marksEntered: '68/68',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2025-09-10', day: 'Monday', subject: 'Mathematics', time: '10:00 AM - 11:00 AM' },
            { date: '2025-09-11', day: 'Tuesday', subject: 'Science', time: '10:00 AM - 11:00 AM' },
            { date: '2025-09-12', day: 'Wednesday', subject: 'English', time: '10:00 AM - 11:00 AM' },
            { date: '2025-09-13', day: 'Thursday', subject: 'Hindi', time: '10:00 AM - 11:00 AM' },
            { date: '2025-09-15', day: 'Friday', subject: 'Social Science', time: '10:00 AM - 11:00 AM' },
        ],
    },
    {
        id: '3',
        name: 'Summative Assessment 1 (SA1) 2025-26',
        type: 'SA1',
        subject: 'Science',
        startDate: '2025-10-15',
        endDate: '2025-10-28',
        status: 'Completed',
        marksStatus: 'Marks Pending',
        marksEntered: '45/68',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2025-10-15', day: 'Monday', subject: 'Mathematics', time: '09:00 AM - 12:00 PM' },
            { date: '2025-10-17', day: 'Wednesday', subject: 'Science', time: '09:00 AM - 12:00 PM' },
            { date: '2025-10-20', day: 'Saturday', subject: 'English', time: '09:00 AM - 12:00 PM' },
            { date: '2025-10-22', day: 'Monday', subject: 'Hindi', time: '09:00 AM - 12:00 PM' },
            { date: '2025-10-24', day: 'Wednesday', subject: 'Social Science', time: '09:00 AM - 12:00 PM' },
        ],
    },
    {
        id: '4',
        name: 'Formative Assessment 3 (FA3) 2025-26',
        type: 'FA3',
        subject: 'English',
        startDate: '2025-12-10',
        endDate: '2025-12-15',
        status: 'Upcoming',
        marksStatus: 'Not Started',
        marksEntered: '0/68',
        classes: ['Class 10-A'],
        schedule: [
            { date: '2025-12-10', day: 'Monday', subject: 'Mathematics', time: '10:00 AM - 11:00 AM' },
            { date: '2025-12-11', day: 'Tuesday', subject: 'Science', time: '10:00 AM - 11:00 AM' },
            { date: '2025-12-12', day: 'Wednesday', subject: 'English', time: '10:00 AM - 11:00 AM' },
            { date: '2025-12-13', day: 'Thursday', subject: 'Hindi', time: '10:00 AM - 11:00 AM' },
            { date: '2025-12-15', day: 'Friday', subject: 'Social Science', time: '10:00 AM - 11:00 AM' },
        ],
    },
];

// Weekly tests data
const weeklyTests = [
    {
        id: 'w1',
        name: 'Weekly Test 1 - November 2025',
        type: 'Weekly Test',
        subject: 'All Subjects',
        startDate: '2025-11-05',
        endDate: '2025-11-08',
        status: 'Completed',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2025-11-05', day: 'Monday', subject: 'Mathematics', time: '09:00 AM - 10:00 AM' },
            { date: '2025-11-06', day: 'Tuesday', subject: 'Science', time: '09:00 AM - 10:00 AM' },
            { date: '2025-11-07', day: 'Wednesday', subject: 'English', time: '09:00 AM - 10:00 AM' },
            { date: '2025-11-08', day: 'Thursday', subject: 'Hindi', time: '09:00 AM - 10:00 AM' },
        ],
    },
    {
        id: 'w2',
        name: 'Weekly Test 2 - December 2025',
        type: 'Weekly Test',
        subject: 'All Subjects',
        startDate: '2025-12-03',
        endDate: '2025-12-06',
        status: 'Completed',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2025-12-03', day: 'Monday', subject: 'Mathematics', time: '09:00 AM - 10:00 AM' },
            { date: '2025-12-04', day: 'Tuesday', subject: 'Science', time: '09:00 AM - 10:00 AM' },
            { date: '2025-12-05', day: 'Wednesday', subject: 'English', time: '09:00 AM - 10:00 AM' },
            { date: '2025-12-06', day: 'Thursday', subject: 'Social Science', time: '09:00 AM - 10:00 AM' },
        ],
    },
    {
        id: 'w3',
        name: 'Weekly Test 3 - January 2026',
        type: 'Weekly Test',
        subject: 'All Subjects',
        startDate: '2026-01-14',
        endDate: '2026-01-17',
        status: 'Upcoming',
        classes: ['Class 10-A', 'Class 10-B'],
        schedule: [
            { date: '2026-01-14', day: 'Tuesday', subject: 'Mathematics', time: '09:00 AM - 10:00 AM' },
            { date: '2026-01-15', day: 'Wednesday', subject: 'Science', time: '09:00 AM - 10:00 AM' },
            { date: '2026-01-16', day: 'Thursday', subject: 'English', time: '09:00 AM - 10:00 AM' },
            { date: '2026-01-17', day: 'Friday', subject: 'Hindi', time: '09:00 AM - 10:00 AM' },
        ],
    },
    {
        id: 'w4',
        name: 'Weekly Test 4 - February 2026',
        type: 'Weekly Test',
        subject: 'All Subjects',
        startDate: '2026-02-11',
        endDate: '2026-02-14',
        status: 'Upcoming',
        classes: ['Class 10-A'],
        schedule: [
            { date: '2026-02-11', day: 'Tuesday', subject: 'Mathematics', time: '09:00 AM - 10:00 AM' },
            { date: '2026-02-12', day: 'Wednesday', subject: 'Science', time: '09:00 AM - 10:00 AM' },
            { date: '2026-02-13', day: 'Thursday', subject: 'English', time: '09:00 AM - 10:00 AM' },
            { date: '2026-02-14', day: 'Friday', subject: 'Social Science', time: '09:00 AM - 10:00 AM' },
        ],
    },
];

export default function StudentExaminationsPage() {
    const [activeTab, setActiveTab] = useState<'exams' | 'weekly'>('exams');
    const [selectedExam, setSelectedExam] = useState<any>(null);
    const [showDetailsModal, setShowDetailsModal] = useState(false);

    const completedExams = studentExams.filter(e => e.status === 'Completed').length;

    const handleViewDetails = (exam: any) => {
        setSelectedExam(exam);
        setShowDetailsModal(true);
    };

    const getStatusBadgeColor = (status: string) => {
        if (status === 'Completed') return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
        if (status === 'Upcoming') return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
    };

    const getTypeBadgeColor = (type: string) => {
        if (type.startsWith('FA')) return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
        if (type.startsWith('SA')) return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">My Examinations</h1>
                    <p className="text-muted-foreground mt-1">View exam schedules and results</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-800 rounded-lg hover:bg-muted transition-colors">
                    <FileText className="w-5 h-5" />
                    Export
                </button>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Completed Exams</p>
                            <p className="text-4xl font-bold text-green-600 mt-2">{completedExams}</p>
                        </div>
                        <div className="w-14 h-14 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                            <Award className="w-7 h-7 text-green-600" />
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Upcoming Exams</p>
                            <p className="text-4xl font-bold text-blue-600 mt-2">{studentExams.filter(e => e.status === 'Upcoming').length}</p>
                        </div>
                        <div className="w-14 h-14 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                            <Calendar className="w-7 h-7 text-blue-600" />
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
                    Exams
                </button>
                <button
                    onClick={() => setActiveTab('weekly')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'weekly'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Weekly Tests
                </button>
            </div>

            {/* Exams List */}
            {activeTab === 'exams' && (
                <div className="space-y-4">
                    {studentExams.map((exam) => (
                        <div
                            key={exam.id}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                {/* Left Section - Exam Info */}
                                <div className="flex-1 space-y-3">
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <h3 className="text-xl font-bold">{exam.name}</h3>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(exam.status)}`}>
                                            {exam.status}
                                        </span>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(exam.type)}`}>
                                            {exam.type}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                                        <div className="flex items-center gap-2">
                                            <FileText className="w-4 h-4" />
                                            <span><strong>Subject:</strong> {exam.subject}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4" />
                                            <span>{new Date(exam.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} - {new Date(exam.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        {exam.classes.map((cls, idx) => (
                                            <span key={idx} className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-xs font-medium">
                                                {cls}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Right Section - Actions */}
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleViewDetails(exam)}
                                        className="p-3 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors"
                                        title="View Details"
                                    >
                                        <Eye className="w-5 h-5 text-blue-600" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Weekly Tests Tab */}
            {activeTab === 'weekly' && (
                <div className="space-y-4">
                    {weeklyTests.map((test) => (
                        <div
                            key={test.id}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                {/* Left Section - Test Info */}
                                <div className="flex-1 space-y-3">
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <h3 className="text-xl font-bold">{test.name}</h3>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(test.status)}`}>
                                            {test.status}
                                        </span>
                                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400">
                                            {test.type}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                                        <div className="flex items-center gap-2">
                                            <FileText className="w-4 h-4" />
                                            <span><strong>Subject:</strong> {test.subject}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4" />
                                            <span>{new Date(test.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} - {new Date(test.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        {test.classes.map((cls, idx) => (
                                            <span key={idx} className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-xs font-medium">
                                                {cls}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* Right Section - Actions */}
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleViewDetails(test)}
                                        className="p-3 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors"
                                        title="View Details"
                                    >
                                        <Eye className="w-5 h-5 text-blue-600" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Exam Details Modal */}
            {showDetailsModal && selectedExam && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden border border-gray-200 dark:border-gray-800">
                        {/* Modal Header */}
                        <div className="p-6 border-b border-gray-200 dark:border-gray-800 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{selectedExam.name}</h2>
                                    <div className="flex items-center gap-3 mt-2">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(selectedExam.status)}`}>
                                            {selectedExam.status}
                                        </span>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(selectedExam.type)}`}>
                                            {selectedExam.type}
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
                            {/* Exam Info */}
                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Subject</p>
                                    <p className="font-bold text-lg">{selectedExam.subject}</p>
                                </div>
                                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Duration</p>
                                    <p className="font-bold text-lg">
                                        {new Date(selectedExam.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} - {new Date(selectedExam.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </p>
                                </div>
                            </div>

                            {/* Exam Schedule */}
                            <div>
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-blue-600" />
                                    Exam Schedule
                                </h3>
                                <div className="space-y-3">
                                    {selectedExam.schedule.map((item: any, index: number) => (
                                        <div
                                            key={index}
                                            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md transition-shadow"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-4">
                                                    <div className="bg-blue-100 dark:bg-blue-900/30 rounded-lg p-3 text-center min-w-[70px]">
                                                        <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                                            {new Date(item.date).toLocaleDateString('en-IN', { month: 'short' })}
                                                        </p>
                                                        <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                                            {new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit' })}
                                                        </p>
                                                        <p className="text-xs text-gray-600 dark:text-gray-400">
                                                            {item.day}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-lg">{item.subject}</p>
                                                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mt-1">
                                                            <Clock className="w-4 h-4" />
                                                            <span>{item.time}</span>
                                                        </div>
                                                    </div>
                                                </div>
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
