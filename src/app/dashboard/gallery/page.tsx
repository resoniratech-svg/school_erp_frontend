'use client';

import { useState } from 'react';
import { Upload, X, Calendar, Eye, Trash2, Image as ImageIcon, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

import { useGalleryStore } from '@/stores/gallery.store';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { categories } from '@/data/gallery-data';

export default function GalleryPage() {
    const isSuperAdmin = useIsSuperAdmin();
    const { albums: galleryData, addAlbum, deleteAlbum } = useGalleryStore();
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [showImageModal, setShowImageModal] = useState(false);
    const [selectedImage, setSelectedImage] = useState<any>(null);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');

    // Upload form state
    const [eventTitle, setEventTitle] = useState('');
    const [eventDate, setEventDate] = useState('');
    const [eventCategory, setEventCategory] = useState('Events');
    const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        setUploadedFiles([...uploadedFiles, ...files]);
    };

    const removeFile = (index: number) => {
        setUploadedFiles(uploadedFiles.filter((_, i) => i !== index));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (uploadedFiles.length === 0) {
            toast.error('Please upload at least one image');
            return;
        }

        // Create new album with uploaded images
        const newAlbum = {
            id: Date.now().toString(),
            title: eventTitle,
            date: eventDate,
            category: eventCategory,
            images: uploadedFiles.map((file, index) => ({
                id: `img-${Date.now()}-${index}`,
                url: URL.createObjectURL(file),
                caption: file.name.replace(/\.[^/.]+$/, ''), // Remove file extension
            })),
        };

        toast.promise(
            new Promise((resolve) => setTimeout(resolve, 1500)),
            {
                loading: 'Uploading images...',
                success: () => {
                    // Add new album to the store
                    addAlbum(newAlbum);
                    setShowUploadModal(false);
                    setEventTitle('');
                    setEventDate('');
                    setEventCategory('Events');
                    setUploadedFiles([]);
                    return `${uploadedFiles.length} images uploaded successfully!`;
                },
                error: 'Failed to upload images',
            }
        );
    };

    const handleDeleteAlbum = (albumId: string) => {
        if (confirm('Are you sure you want to delete this album?')) {
            deleteAlbum(albumId);
            toast.success('Album deleted successfully');
        }
    };

    const filteredGallery = galleryData.filter(album => {
        const matchesCategory = selectedCategory === 'All' || album.category === selectedCategory;
        const matchesSearch = album.title.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Gallery Management</h1>
                    <p className="text-muted-foreground mt-1">Upload and manage school event photos</p>
                </div>
                {!isSuperAdmin && (
                    <button
                        onClick={() => setShowUploadModal(true)}
                        className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors shadow-md"
                    >
                        <Plus className="w-5 h-5" />
                        Upload New Album
                    </button>
                )}
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search albums..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                    {categories.map((category) => (
                        <button
                            key={category}
                            onClick={() => setSelectedCategory(category)}
                            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${selectedCategory === category
                                ? 'bg-primary text-white'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                                }`}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            {/* Gallery Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGallery.map((album) => (
                    <div key={album.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden hover:shadow-lg transition-shadow">
                        {/* Album Cover */}
                        <div className="relative h-48 bg-gray-200 dark:bg-gray-800 overflow-hidden group">
                            <img
                                src={album.images[0].url}
                                alt={album.title}
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                    onClick={() => {
                                        setSelectedImage({ album, imageIndex: 0 });
                                        setShowImageModal(true);
                                    }}
                                    className="p-2 bg-white/90 rounded-lg hover:bg-white transition-colors"
                                >
                                    <Eye className="w-5 h-5 text-gray-900" />
                                </button>
                                <button
                                    onClick={() => handleDeleteAlbum(album.id)}
                                    className="p-2 bg-red-500/90 rounded-lg hover:bg-red-500 transition-colors"
                                >
                                    <Trash2 className="w-5 h-5 text-white" />
                                </button>
                            </div>
                            <div className="absolute top-3 right-3 px-3 py-1 bg-white/90 dark:bg-gray-900/90 rounded-full text-xs font-semibold">
                                {album.images.length} photos
                            </div>
                        </div>

                        {/* Album Info */}
                        <div className="p-4">
                            <h3 className="font-bold text-lg mb-2">{album.title}</h3>
                            <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    {new Date(album.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </div>
                                <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-medium">
                                    {album.category}
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {filteredGallery.length === 0 && (
                <div className="text-center py-12">
                    <ImageIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-gray-400 font-medium">No albums found</p>
                    <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">Try adjusting your search or filters</p>
                </div>
            )}

            {/* Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border border-gray-200 dark:border-gray-800">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-800">
                            <div className="flex items-center justify-between">
                                <h2 className="text-2xl font-bold">Upload New Album</h2>
                                <button
                                    onClick={() => setShowUploadModal(false)}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold">Event Title</label>
                                <input
                                    type="text"
                                    value={eventTitle}
                                    onChange={(e) => setEventTitle(e.target.value)}
                                    placeholder="e.g., Annual Day Celebration 2025"
                                    required
                                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-primary focus:border-transparent"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold">Event Date</label>
                                    <input
                                        type="date"
                                        value={eventDate}
                                        onChange={(e) => setEventDate(e.target.value)}
                                        required
                                        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-primary focus:border-transparent"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold">Category</label>
                                    <select
                                        value={eventCategory}
                                        onChange={(e) => setEventCategory(e.target.value)}
                                        className="w-full px-4 py-3 border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-primary focus:border-transparent"
                                    >
                                        {categories.filter(c => c !== 'All').map((category) => (
                                            <option key={category} value={category}>{category}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-semibold">Upload Images</label>
                                <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-8 text-center hover:border-primary transition-colors">
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        id="file-upload"
                                    />
                                    <label htmlFor="file-upload" className="cursor-pointer">
                                        <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                        <p className="text-gray-600 dark:text-gray-400 font-medium">Click to upload images</p>
                                        <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">PNG, JPG up to 10MB each</p>
                                    </label>
                                </div>
                            </div>

                            {uploadedFiles.length > 0 && (
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold">Selected Images ({uploadedFiles.length})</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {uploadedFiles.map((file, index) => (
                                            <div key={index} className="relative group">
                                                <img
                                                    src={URL.createObjectURL(file)}
                                                    alt={file.name}
                                                    className="w-full h-24 object-cover rounded-lg"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeFile(index)}
                                                    className="absolute top-1 right-1 p-1 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    <X className="w-4 h-4 text-white" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </form>

                        <div className="p-6 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowUploadModal(false)}
                                    className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-700 rounded-lg font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSubmit}
                                    className="flex-1 px-6 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors"
                                >
                                    Upload Album
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Image Viewer Modal */}
            {showImageModal && selectedImage && (
                <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4">
                    <button
                        onClick={() => setShowImageModal(false)}
                        className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                    >
                        <X className="w-6 h-6 text-white" />
                    </button>

                    {/* Album Title */}
                    <div className="absolute top-4 left-4 bg-black/50 backdrop-blur-sm px-4 py-2 rounded-lg">
                        <h3 className="text-white font-bold text-lg">{selectedImage.album.title}</h3>
                        <p className="text-white/70 text-sm">
                            {selectedImage.imageIndex + 1} / {selectedImage.album.images.length}
                        </p>
                    </div>

                    {/* Navigation Arrows */}
                    {selectedImage.imageIndex > 0 && (
                        <button
                            onClick={() => setSelectedImage({ ...selectedImage, imageIndex: selectedImage.imageIndex - 1 })}
                            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                        >
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                    )}

                    {selectedImage.imageIndex < selectedImage.album.images.length - 1 && (
                        <button
                            onClick={() => setSelectedImage({ ...selectedImage, imageIndex: selectedImage.imageIndex + 1 })}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                        >
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    )}

                    {/* Main Image */}
                    <div className="max-w-5xl w-full">
                        <img
                            src={selectedImage.album.images[selectedImage.imageIndex].url}
                            alt={selectedImage.album.images[selectedImage.imageIndex].caption}
                            className="w-full h-auto max-h-[70vh] object-contain rounded-lg"
                        />
                        <p className="text-white text-center mt-4 text-lg">
                            {selectedImage.album.images[selectedImage.imageIndex].caption}
                        </p>
                    </div>

                    {/* Thumbnail Strip */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-4xl w-full">
                        <div className="flex gap-2 overflow-x-auto pb-2 px-4 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent">
                            {selectedImage.album.images.map((image: any, index: number) => (
                                <button
                                    key={image.id}
                                    onClick={() => setSelectedImage({ ...selectedImage, imageIndex: index })}
                                    className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${index === selectedImage.imageIndex
                                        ? 'border-white scale-110'
                                        : 'border-white/30 hover:border-white/60'
                                        }`}
                                >
                                    <img
                                        src={image.url}
                                        alt={image.caption}
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
