'use client';

import { useMemo, useState } from 'react';
import { Calendar, Eye, X, Search, Image as ImageIcon } from 'lucide-react';
import { GalleryAlbum, useGalleryStore } from '@/stores/gallery.store';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import { categories } from '@/data/gallery-data';
import { Badge } from '@/components/ui/badge';

export default function StudentGalleryPage() {
  const {
    schoolId,
    schoolName,
    studentId,
    studentAcademicYear,
    studentClass,
    studentClassWithYear,
    studentName,
  } = useParentStudentData();
  const { matchesClass } = useSchoolClasses(studentAcademicYear);
  const { albums: galleryData } = useGalleryStore();

  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{
    album: GalleryAlbum;
    imageIndex: number;
  } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGallery = useMemo(() => {
    return galleryData.filter((album) => {
      if (!matchesTenantAndYearScope(album, schoolId, studentAcademicYear)) return false;
      if (album.includeParents === false) return false;

      // Class match: ALL classes or child's class
      if (album.targetClass && album.targetClass !== 'ALL') {
        if (!studentClass || !matchesClass(album.targetClass, studentClass)) {
          return false;
        }
      }

      // Specific parent/student match (if targeted by Teacher)
      if (album.targetStudentId && album.targetStudentId !== 'ALL') {
        if (!studentId || album.targetStudentId !== studentId) {
          return false;
        }
      }

      const matchesCategory =
        selectedCategory === 'All' || album.category === selectedCategory;
      const matchesSearch = album.title
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [
    galleryData,
    schoolId,
    studentAcademicYear,
    studentClass,
    matchesClass,
    studentId,
    selectedCategory,
    searchQuery,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Photo Gallery</h1>
        <p className="text-muted-foreground mt-1">
          Photos shared for {studentName}
          {studentClass ? ` (${studentClassWithYear})` : ''}
          {schoolName ? ` at ${schoolName}` : ''}
        </p>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg bg-background focus:ring-2 focus:ring-primary focus:outline-none text-sm"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCategory === category
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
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
          <div
            key={album.id}
            className="bg-card rounded-xl border overflow-hidden hover:shadow-lg transition-shadow"
          >
            <div className="relative h-48 bg-muted overflow-hidden group">
              {album.images[0] && (
                <img
                  src={album.images[0].url}
                  alt={album.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImage({ album, imageIndex: 0 });
                    setShowImageModal(true);
                  }}
                  className="p-3 bg-white/90 rounded-lg hover:bg-white transition-colors"
                  title="View Album"
                >
                  <Eye className="w-6 h-6 text-gray-900" />
                </button>
              </div>
              <div className="absolute top-3 right-3 px-3 py-1 bg-background/90 rounded-full text-xs font-semibold">
                {album.images.length} photo{album.images.length === 1 ? '' : 's'}
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <h3 className="font-bold text-lg">{album.title}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[11px]">
                  {album.targetStudentId && album.targetStudentId !== 'ALL'
                    ? `Shared with ${studentName}`
                    : !album.targetClass || album.targetClass === 'ALL'
                      ? 'All Classes'
                      : formatClassWithYear(album.targetClass, album.academicYear || studentAcademicYear)}
                </Badge>
                {album.uploadedByName && (
                  <Badge variant="secondary" className="text-[11px]">
                    By {album.uploadedByName}
                  </Badge>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(album.date).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
                <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full font-medium">
                  {album.category}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredGallery.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border">
          <ImageIcon className="w-14 h-14 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-medium">No photos shared yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Photos shared by your school or class teacher will appear here.
          </p>
        </div>
      )}

      {/* Image Viewer Modal */}
      {showImageModal && selectedImage && (
        <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4">
          <button
            type="button"
            onClick={() => setShowImageModal(false)}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>

          <div className="absolute top-4 left-4 bg-black/50 backdrop-blur-sm px-4 py-2 rounded-lg">
            <h3 className="text-white font-bold text-lg">
              {selectedImage.album.title}
            </h3>
            <p className="text-white/70 text-sm">
              {selectedImage.imageIndex + 1} / {selectedImage.album.images.length}
            </p>
          </div>

          {selectedImage.imageIndex > 0 && (
            <button
              type="button"
              onClick={() =>
                setSelectedImage({
                  ...selectedImage,
                  imageIndex: selectedImage.imageIndex - 1,
                })
              }
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
          )}

          {selectedImage.imageIndex < selectedImage.album.images.length - 1 && (
            <button
              type="button"
              onClick={() =>
                setSelectedImage({
                  ...selectedImage,
                  imageIndex: selectedImage.imageIndex + 1,
                })
              }
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          )}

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

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-4xl w-full">
            <div className="flex gap-2 overflow-x-auto pb-2 px-4">
              {selectedImage.album.images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() =>
                    setSelectedImage({ ...selectedImage, imageIndex: index })
                  }
                  className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                    index === selectedImage.imageIndex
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
