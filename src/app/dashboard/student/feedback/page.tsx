'use client';

import { useState } from 'react';
import { ThumbsUp, Lightbulb, ThumbsDown, MessageSquare, Send, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const CATEGORIES = [
    'Academics',
    'Teachers',
    'Facilities',
    'Administration',
    'Transport',
    'Cafeteria',
    'Other'
];

export default function StudentFeedbackPage() {
    const [feedbackType, setFeedbackType] = useState<'positive' | 'suggestion' | 'concern' | null>(null);
    const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [isAnonymous, setIsAnonymous] = useState(false);

    const MAX_CHARS = 1000;

    const handleCategoryToggle = (category: string) => {
        setSelectedCategories(prev =>
            prev.includes(category)
                ? prev.filter(c => c !== category)
                : [...prev, category]
        );
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!feedbackType) {
            toast.error('Please select a feedback type');
            return;
        }
        if (!message.trim()) {
            toast.error('Please enter your feedback');
            return;
        }

        toast.success("Thank you! Your feedback has been submitted successfully.");
        // Reset form
        setMessage('');
        setFeedbackType(null);
        setSelectedCategories([]);
        setIsAnonymous(false);
    };

    const handleCancel = () => {
        setMessage('');
        setFeedbackType(null);
        setSelectedCategories([]);
        setIsAnonymous(false);
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6 p-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-6 rounded-2xl border border-blue-100 dark:border-blue-900">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-100 dark:bg-blue-900/50 rounded-xl">
                        <MessageSquare className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Feedback Form</h1>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Your voice matters. Share your thoughts with us.</p>
                    </div>
                </div>
            </div>

            {/* Feedback Form */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm">
                <form onSubmit={handleSubmit} className="p-8 space-y-8">
                    {/* Feedback Type Selection */}
                    <div className="space-y-4">
                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                            What type of feedback is this?
                        </label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <button
                                type="button"
                                onClick={() => setFeedbackType('positive')}
                                className={cn(
                                    "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md",
                                    feedbackType === 'positive'
                                        ? "border-green-500 bg-green-50 dark:bg-green-950/30 shadow-lg shadow-green-100 dark:shadow-green-900/20"
                                        : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-green-300 dark:hover:border-green-700"
                                )}
                            >
                                <ThumbsUp className={cn(
                                    "w-8 h-8",
                                    feedbackType === 'positive' ? "text-green-600 dark:text-green-400" : "text-gray-400 dark:text-gray-500"
                                )} />
                                <span className={cn(
                                    "text-sm font-semibold",
                                    feedbackType === 'positive' ? "text-green-700 dark:text-green-400" : "text-gray-700 dark:text-gray-300"
                                )}>
                                    Positive
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setFeedbackType('suggestion')}
                                className={cn(
                                    "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md",
                                    feedbackType === 'suggestion'
                                        ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30 shadow-lg shadow-blue-100 dark:shadow-blue-900/20"
                                        : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-300 dark:hover:border-blue-700"
                                )}
                            >
                                <Lightbulb className={cn(
                                    "w-8 h-8",
                                    feedbackType === 'suggestion' ? "text-blue-600 dark:text-blue-400" : "text-gray-400 dark:text-gray-500"
                                )} />
                                <span className={cn(
                                    "text-sm font-semibold",
                                    feedbackType === 'suggestion' ? "text-blue-700 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"
                                )}>
                                    Suggestion
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setFeedbackType('concern')}
                                className={cn(
                                    "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all hover:shadow-md",
                                    feedbackType === 'concern'
                                        ? "border-red-500 bg-red-50 dark:bg-red-950/30 shadow-lg shadow-red-100 dark:shadow-red-900/20"
                                        : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-red-300 dark:hover:border-red-700"
                                )}
                            >
                                <ThumbsDown className={cn(
                                    "w-8 h-8",
                                    feedbackType === 'concern' ? "text-red-600 dark:text-red-400" : "text-gray-400 dark:text-gray-500"
                                )} />
                                <span className={cn(
                                    "text-sm font-semibold",
                                    feedbackType === 'concern' ? "text-red-700 dark:text-red-400" : "text-gray-700 dark:text-gray-300"
                                )}>
                                    Concern
                                </span>
                            </button>
                        </div>
                    </div>

                    {/* Category Selection */}
                    <div className="space-y-4">
                        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                            Category (Optional)
                        </label>
                        <div className="flex flex-wrap gap-3">
                            {CATEGORIES.map((category) => (
                                <button
                                    key={category}
                                    type="button"
                                    onClick={() => handleCategoryToggle(category)}
                                    className={cn(
                                        "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                        selectedCategories.includes(category)
                                            ? "bg-primary text-white shadow-md"
                                            : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                                    )}
                                >
                                    {category}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Feedback Message */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                Your Feedback
                            </label>
                            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                {message.length}/{MAX_CHARS}
                            </span>
                        </div>
                        <textarea
                            value={message}
                            onChange={(e) => {
                                if (e.target.value.length <= MAX_CHARS) {
                                    setMessage(e.target.value);
                                }
                            }}
                            className="w-full min-h-[180px] p-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 resize-none focus:ring-2 focus:ring-primary focus:border-primary focus:outline-none transition-all text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500"
                            placeholder="Please share your detailed feedback here. Be specific about what worked well or what could be improved..."
                        />
                    </div>

                    {/* Anonymous Submission Toggle */}
                    <div className="bg-gray-50 dark:bg-gray-800/50 p-5 rounded-xl border border-gray-200 dark:border-gray-700">
                        <button
                            type="button"
                            onClick={() => setIsAnonymous(!isAnonymous)}
                            className="flex items-center gap-3 w-full group"
                        >
                            <div className={cn(
                                "w-12 h-12 rounded-lg flex items-center justify-center transition-all",
                                isAnonymous ? "bg-primary/10" : "bg-gray-200 dark:bg-gray-700"
                            )}>
                                {isAnonymous ? (
                                    <EyeOff className="w-6 h-6 text-primary" />
                                ) : (
                                    <Eye className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                                )}
                            </div>
                            <div className="flex-1 text-left">
                                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                    Submit Anonymously
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                    Your name and class will be visible to administrators
                                </p>
                            </div>
                            <div className={cn(
                                "w-12 h-7 rounded-full transition-all relative",
                                isAnonymous ? "bg-primary" : "bg-gray-300 dark:bg-gray-600"
                            )}>
                                <div className={cn(
                                    "absolute top-1 w-5 h-5 bg-white rounded-full transition-all shadow-md",
                                    isAnonymous ? "right-1" : "left-1"
                                )} />
                            </div>
                        </button>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-4 pt-4">
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="flex-1 py-3 px-6 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold rounded-xl border-2 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!feedbackType || !message.trim()}
                            className="flex-1 py-3 px-6 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30 disabled:shadow-none"
                        >
                            <Send className="w-5 h-5" />
                            Submit Feedback
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
