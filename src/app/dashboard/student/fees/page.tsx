'use client';

import { useState } from 'react';
import { Download, CheckCircle2, Clock, IndianRupee, FileText, Calendar, CreditCard, Smartphone, Wallet, Building2, Banknote, X, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

// Mock fee data with detailed breakdown
const feeDetails = {
    studentName: 'Aarav Kumar',
    class: 'Class 10-A',
    rollNo: '101',
    academicYear: '2025-26',
    totalFeeAmount: 125000,
    paidAmount: 85000,
    dueAmount: 40000,
    concessionAmount: 15000,
    fineAmount: 2000,
    feeBreakdown: [
        { type: 'Tuition Fee', amount: 80000 },
        { type: 'Transport Fee', amount: 20000 },
        { type: 'Library Fee', amount: 5000 },
        { type: 'Laboratory Fee', amount: 10000 },
        { type: 'Sports Fee', amount: 5000 },
        { type: 'Examination Fee', amount: 5000 },
    ],
    paymentHistory: [
        {
            id: 'REC-2025-001',
            term: 'Term 1',
            date: '2025-04-15',
            amount: 45000,
            status: 'Paid',
            paymentMode: 'Online',
        },
        {
            id: 'REC-2025-002',
            term: 'Term 2',
            date: '2025-08-10',
            amount: 40000,
            status: 'Paid',
            paymentMode: 'Cheque',
        },
        {
            id: 'REC-2025-003',
            term: 'Term 3',
            date: '2025-12-15',
            amount: 40000,
            status: 'Pending',
            paymentMode: '-',
        },
    ],
    installments: [
        { id: 1, month: 'April 2025', amount: 25000, status: 'Paid', dueDate: '2025-04-10' },
        { id: 2, month: 'May 2025', amount: 25000, status: 'Paid', dueDate: '2025-05-10' },
        { id: 3, month: 'June 2025', amount: 25000, status: 'Paid', dueDate: '2025-06-10' },
        { id: 4, month: 'July 2025', amount: 25000, status: 'Paid', dueDate: '2025-07-10' },
        { id: 5, month: 'August 2025', amount: 25000, status: 'Pending', dueDate: '2025-08-10' },
    ],
};

const paymentMethods = [
    {
        id: 'netbanking',
        name: 'Net Banking',
        icon: Building2,
        description: 'All major banks supported',
        features: ['Instant confirmation', 'Auto-generated receipt'],
        color: 'blue',
    },
    {
        id: 'upi',
        name: 'UPI Payments',
        icon: Smartphone,
        description: 'Google Pay, PhonePe, Paytm, BHIM UPI',
        features: ['Quick & secure', 'Instant payment'],
        color: 'green',
    },
    {
        id: 'card',
        name: 'Debit / Credit Card',
        icon: CreditCard,
        description: 'Visa / MasterCard / RuPay',
        features: ['Secure OTP-based', 'EMI available'],
        color: 'purple',
    },
    {
        id: 'wallet',
        name: 'Wallets',
        icon: Wallet,
        description: 'Paytm, Amazon Pay, PhonePe',
        features: ['Fast checkout', 'Cashback offers'],
        color: 'orange',
    },
];

export default function StudentFeesPage() {
    const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'pay'>('overview');
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);
    const [paymentAmount, setPaymentAmount] = useState(feeDetails.dueAmount);

    const handleDownload = (id: string) => {
        toast.promise(
            new Promise((resolve) => setTimeout(resolve, 2000)),
            {
                loading: 'Generating Receipt...',
                success: 'Receipt downloaded successfully',
                error: 'Failed to download',
            }
        );
    };

    const handlePayment = () => {
        if (!selectedPaymentMethod) {
            toast.error('Please select a payment method');
            return;
        }

        toast.promise(
            new Promise((resolve) => setTimeout(resolve, 3000)),
            {
                loading: 'Processing payment...',
                success: () => {
                    setShowPaymentModal(false);
                    setSelectedPaymentMethod(null);
                    return 'Payment successful! Receipt will be sent to your email.';
                },
                error: 'Payment failed. Please try again.',
            }
        );
    };

    const getMethodColor = (color: string) => {
        const colors = {
            blue: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 hover:border-blue-400',
            green: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 hover:border-green-400',
            purple: 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 hover:border-purple-400',
            orange: 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800 hover:border-orange-400',
        };
        return colors[color as keyof typeof colors];
    };

    const getIconColor = (color: string) => {
        const colors = {
            blue: 'text-blue-600',
            green: 'text-green-600',
            purple: 'text-purple-600',
            orange: 'text-orange-600',
        };
        return colors[color as keyof typeof colors];
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Fee Management</h1>
                <p className="text-muted-foreground mt-1">View fee details, payment history and pay fees online</p>
            </div>

            {/* Student Info Card */}
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Student Name</p>
                        <p className="font-bold text-lg">{feeDetails.studentName}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Class</p>
                        <p className="font-bold text-lg">{feeDetails.class}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Roll No</p>
                        <p className="font-bold text-lg">{feeDetails.rollNo}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Academic Year</p>
                        <p className="font-bold text-lg">{feeDetails.academicYear}</p>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800">
                <button
                    onClick={() => setActiveTab('overview')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'overview'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Fee Overview
                </button>
                <button
                    onClick={() => setActiveTab('pay')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'pay'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Pay Fees
                </button>
                <button
                    onClick={() => setActiveTab('history')}
                    className={`px-6 py-3 font-semibold transition-colors border-b-2 ${activeTab === 'history'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                        }`}
                >
                    Payment History
                </button>
            </div>

            {/* Fee Overview Tab */}
            {activeTab === 'overview' && (
                <div className="space-y-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                                    <FileText className="w-5 h-5 text-blue-600" />
                                </div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Total Fee Amount</p>
                            </div>
                            <p className="text-2xl font-bold">₹{feeDetails.totalFeeAmount.toLocaleString()}</p>
                        </div>

                        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                                </div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Paid Amount</p>
                            </div>
                            <p className="text-2xl font-bold text-green-600">₹{feeDetails.paidAmount.toLocaleString()}</p>
                        </div>

                        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                                    <Clock className="w-5 h-5 text-orange-600" />
                                </div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Due Amount</p>
                            </div>
                            <p className="text-2xl font-bold text-orange-600">₹{feeDetails.dueAmount.toLocaleString()}</p>
                        </div>

                        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                                    <IndianRupee className="w-5 h-5 text-purple-600" />
                                </div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Concession</p>
                            </div>
                            <p className="text-2xl font-bold text-purple-600">₹{feeDetails.concessionAmount.toLocaleString()}</p>
                        </div>

                        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                                    <Clock className="w-5 h-5 text-red-600" />
                                </div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Fine / Late Fee</p>
                            </div>
                            <p className="text-2xl font-bold text-red-600">₹{feeDetails.fineAmount.toLocaleString()}</p>
                        </div>
                    </div>

                    {/* Fee Breakdown Table */}
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-800">
                            <h2 className="text-xl font-bold">Fee Breakdown</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Detailed breakdown of all fee components</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 dark:bg-gray-800/50">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Fee Type</th>
                                        <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 dark:text-white">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                                    {feeDetails.feeBreakdown.map((item, index) => (
                                        <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                            <td className="px-6 py-4 text-sm font-medium">{item.type}</td>
                                            <td className="px-6 py-4 text-sm font-bold text-right">₹{item.amount.toLocaleString()}</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-gray-50 dark:bg-gray-800/50 font-bold">
                                        <td className="px-6 py-4 text-sm">Total Fee Amount</td>
                                        <td className="px-6 py-4 text-sm text-right text-blue-600">₹{feeDetails.totalFeeAmount.toLocaleString()}</td>
                                    </tr>
                                    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <td className="px-6 py-4 text-sm font-medium">Paid Amount</td>
                                        <td className="px-6 py-4 text-sm font-bold text-right text-green-600">₹{feeDetails.paidAmount.toLocaleString()}</td>
                                    </tr>
                                    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <td className="px-6 py-4 text-sm font-medium">Due Amount</td>
                                        <td className="px-6 py-4 text-sm font-bold text-right text-orange-600">₹{feeDetails.dueAmount.toLocaleString()}</td>
                                    </tr>
                                    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <td className="px-6 py-4 text-sm font-medium">Concession / Scholarship</td>
                                        <td className="px-6 py-4 text-sm font-bold text-right text-purple-600">₹{feeDetails.concessionAmount.toLocaleString()}</td>
                                    </tr>
                                    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <td className="px-6 py-4 text-sm font-medium">Fine / Late Fee</td>
                                        <td className="px-6 py-4 text-sm font-bold text-right text-red-600">₹{feeDetails.fineAmount.toLocaleString()}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Pay Fees Tab */}
            {activeTab === 'pay' && (
                <div className="space-y-6">
                    {/* Payment Summary */}
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                        <h2 className="text-xl font-bold mb-4">Quick Payment Summary</h2>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Fee</p>
                                <p className="text-xl font-bold">₹{feeDetails.totalFeeAmount.toLocaleString()}</p>
                            </div>
                            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                                <p className="text-sm text-green-600/80 mb-1">Paid Amount</p>
                                <p className="text-xl font-bold text-green-600">₹{feeDetails.paidAmount.toLocaleString()}</p>
                            </div>
                            <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                                <p className="text-sm text-orange-600/80 mb-1">Due Amount</p>
                                <p className="text-xl font-bold text-orange-600">₹{feeDetails.dueAmount.toLocaleString()}</p>
                            </div>
                            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                <p className="text-sm text-blue-600/80 mb-1">Payable Now</p>
                                <p className="text-xl font-bold text-blue-600">₹{paymentAmount.toLocaleString()}</p>
                            </div>
                        </div>
                    </div>

                    {/* Payment Methods */}
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                        <h2 className="text-xl font-bold mb-2">💳 Pay Fees Online</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">Select your preferred payment method</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                            {paymentMethods.map((method) => {
                                const Icon = method.icon;
                                return (
                                    <button
                                        key={method.id}
                                        onClick={() => setShowPaymentModal(true)}
                                        className={`${getMethodColor(method.color)} border-2 rounded-xl p-6 text-left transition-all hover:shadow-md`}
                                    >
                                        <div className="flex items-start gap-4">
                                            <div className={`p-3 bg-white dark:bg-gray-800 rounded-lg ${getIconColor(method.color)}`}>
                                                <Icon className="w-6 h-6" />
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="font-bold text-lg mb-1">{method.name}</h3>
                                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{method.description}</p>
                                                <ul className="space-y-1">
                                                    {method.features.map((feature, idx) => (
                                                        <li key={idx} className="text-xs text-gray-500 dark:text-gray-500 flex items-center gap-1">
                                                            <CheckCircle2 className="w-3 h-3" />
                                                            {feature}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <ChevronRight className="w-5 h-5 text-gray-400" />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Offline Payment */}
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-6 border-2 border-dashed border-gray-300 dark:border-gray-700">
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-white dark:bg-gray-800 rounded-lg">
                                    <Banknote className="w-6 h-6 text-gray-600" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg mb-2">🧾 Offline Payment (School Office)</h3>
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Pay at school office using:</p>
                                    <ul className="space-y-1 mb-3">
                                        <li className="text-sm text-gray-600 dark:text-gray-400">• Cash</li>
                                        <li className="text-sm text-gray-600 dark:text-gray-400">• Cheque</li>
                                        <li className="text-sm text-gray-600 dark:text-gray-400">• Demand Draft</li>
                                    </ul>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 italic">
                                        Note: Offline payments will be updated by the accounts department.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Term Wise Payment Option */}
                    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
                        <h2 className="text-xl font-bold mb-2">📅 Term Wise Fee Payment</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Pay acadmic fees term by term (Sequential Payment Enforced)</p>

                        <div className="space-y-3">
                            {[
                                { id: 'term-1', name: 'Term 1 Tuition', amount: 45000, dueDate: '2025-04-10', status: 'Paid' },
                                { id: 'term-2', name: 'Term 2 Tuition', amount: 40000, dueDate: '2025-08-10', status: 'Pending' },
                                { id: 'term-3', name: 'Term 3 Tuition', amount: 40000, dueDate: '2025-12-10', status: 'Pending' },
                            ].map((term, index, array) => {
                                // Logic to check if previous term is paid
                                const previousTerm = index > 0 ? array[index - 1] : null;
                                const isLocked = previousTerm ? previousTerm.status !== 'Paid' : false;
                                const canPay = term.status === 'Pending' && !isLocked;

                                return (
                                    <div key={term.id} className={`flex items-center justify-between p-4 rounded-lg border transition-all ${isLocked ? 'bg-gray-100 dark:bg-gray-800/20 opacity-70' : 'bg-gray-50 dark:bg-gray-800/50'
                                        }`}>
                                        <div className="flex items-center gap-4">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${term.status === 'Paid' ? 'bg-green-100 dark:bg-green-900/30' :
                                                    isLocked ? 'bg-gray-200 dark:bg-gray-700' : 'bg-orange-100 dark:bg-orange-900/30'
                                                }`}>
                                                {term.status === 'Paid' ? (
                                                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                                                ) : isLocked ? (
                                                    <Clock className="w-5 h-5 text-gray-400" />
                                                ) : (
                                                    <Clock className="w-5 h-5 text-orange-600" />
                                                )}
                                            </div>
                                            <div>
                                                <p className="font-bold flex items-center gap-2">
                                                    {term.name}
                                                    {isLocked && <span className="text-[10px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full uppercase font-black">Locked</span>}
                                                </p>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">Due: {new Date(term.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-bold text-lg">₹{term.amount.toLocaleString()}</p>
                                            {canPay && (
                                                <button
                                                    onClick={() => {
                                                        setPaymentAmount(term.amount);
                                                        setShowPaymentModal(true);
                                                    }}
                                                    className="text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-sm"
                                                >
                                                    Pay Now
                                                </button>
                                            )}
                                            {isLocked && term.status !== 'Paid' && (
                                                <p className="text-xs text-red-500 font-medium mt-1">Clear previous term first</p>
                                            )}
                                            {term.status === 'Paid' && (
                                                <span className="text-sm text-green-600 font-bold">Paid</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Payment History Tab */}
            {activeTab === 'history' && (
                <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                    <div className="p-6 border-b border-gray-200 dark:border-gray-800">
                        <h2 className="text-xl font-bold">Payment History</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">View all your payment transactions and download receipts</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-800/50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Receipt ID</th>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Term</th>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Date</th>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Amount</th>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Payment Mode</th>
                                    <th className="px-6 py-4 text-left text-sm font-semibold">Status</th>
                                    <th className="px-6 py-4 text-right text-sm font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                                {feeDetails.paymentHistory.map((payment) => (
                                    <tr key={payment.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                        <td className="px-6 py-4 font-mono text-sm">{payment.id}</td>
                                        <td className="px-6 py-4 text-sm font-medium">{payment.term}</td>
                                        <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4" />
                                                {new Date(payment.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold">₹{payment.amount.toLocaleString()}</td>
                                        <td className="px-6 py-4 text-sm">
                                            {payment.paymentMode !== '-' && (
                                                <div className="flex items-center gap-2">
                                                    <CreditCard className="w-4 h-4" />
                                                    {payment.paymentMode}
                                                </div>
                                            )}
                                            {payment.paymentMode === '-' && <span className="text-gray-400">-</span>}
                                        </td>
                                        <td className="px-6 py-4">
                                            {payment.status === 'Paid' ? (
                                                <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 w-fit">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Paid
                                                </span>
                                            ) : (
                                                <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 w-fit">
                                                    <Clock className="w-3.5 h-3.5" /> Pending
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {payment.status === 'Paid' && (
                                                <button
                                                    onClick={() => handleDownload(payment.id)}
                                                    className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                                                >
                                                    <Download className="w-4 h-4" />
                                                    Download
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Payment Modal */}
            {showPaymentModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-gray-200 dark:border-gray-800">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-800">
                            <div className="flex items-center justify-between">
                                <h2 className="text-2xl font-bold">Complete Payment</h2>
                                <button
                                    onClick={() => setShowPaymentModal(false)}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Payment Summary */}
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4">
                                <h3 className="font-bold mb-3">Payment Summary</h3>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600 dark:text-gray-400">Total Fee</span>
                                        <span className="font-medium">₹{feeDetails.totalFeeAmount.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600 dark:text-gray-400">Paid Amount</span>
                                        <span className="font-medium text-green-600">₹{feeDetails.paidAmount.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600 dark:text-gray-400">Due Amount</span>
                                        <span className="font-medium text-orange-600">₹{feeDetails.dueAmount.toLocaleString()}</span>
                                    </div>
                                    <div className="border-t border-gray-200 dark:border-gray-700 pt-2 mt-2">
                                        <div className="flex justify-between">
                                            <span className="font-bold">Payable Now</span>
                                            <span className="font-bold text-blue-600 text-xl">₹{paymentAmount.toLocaleString()}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Payment Method Selection */}
                            <div>
                                <h3 className="font-bold mb-3">Select Payment Method</h3>
                                <div className="grid grid-cols-2 gap-3">
                                    {paymentMethods.map((method) => {
                                        const Icon = method.icon;
                                        return (
                                            <button
                                                key={method.id}
                                                onClick={() => setSelectedPaymentMethod(method.id)}
                                                className={`p-4 rounded-lg border-2 transition-all ${selectedPaymentMethod === method.id
                                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                                                    }`}
                                            >
                                                <Icon className={`w-6 h-6 mx-auto mb-2 ${selectedPaymentMethod === method.id ? 'text-blue-600' : 'text-gray-600'}`} />
                                                <p className="text-sm font-medium">{method.name}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowPaymentModal(false)}
                                    className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-700 rounded-lg font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handlePayment}
                                    className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                                >
                                    Proceed to Pay ₹{paymentAmount.toLocaleString()}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
