'use client';

import { useMemo, useState } from 'react';
import {
  Upload,
  X,
  Calendar,
  Eye,
  Trash2,
  Image as ImageIcon,
  Plus,
  Search,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { GalleryAlbum, useGalleryStore } from '@/stores/gallery.store';
import { useAuthStore, useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { useStudentStore } from '@/stores/student.store';
import { categories } from '@/data/gallery-data';
import { Badge } from '@/components/ui/badge';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1400;

interface SelectedUploadFile {
  file: File;
  previewUrl: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width <= 0 || height <= 0) {
          resolve(rawDataUrl);
          return;
        }
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          const ratio = Math.min(MAX_IMAGE_DIMENSION / width, MAX_IMAGE_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/webp', 0.82);
        const output =
          compressed.startsWith('data:image/webp') && compressed.length < rawDataUrl.length
            ? compressed
            : canvas.toDataURL('image/jpeg', 0.82);
        resolve(output.length < rawDataUrl.length ? output : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export default function GalleryPage() {
  const { user } = useAuthStore();
  const isSuperAdmin = useIsSuperAdmin();
  const isTeacher = user?.role === 'TEACHER';
  const { schoolId, schoolName } = useActiveTenant();
  const { allClasses } = useClassStore();
  const { students } = useStudentStore();
  const { albums: galleryData, addAlbum, deleteAlbum } = useGalleryStore();

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{
    album: GalleryAlbum;
    imageIndex: number;
  } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Upload form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventCategory, setEventCategory] = useState('Events');
  const [targetClass, setTargetClass] = useState<string>('ALL');
  const [includeParents, setIncludeParents] = useState<boolean>(true);
  const [targetStudentId, setTargetStudentId] = useState<string>('ALL');
  const [uploadedFiles, setUploadedFiles] = useState<SelectedUploadFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const teacherAssignedClass = user?.assignedClass || '';
  const teacherClassKey = normalizeClassKey(teacherAssignedClass);

  // Available classes for School Admin dropdown
  const availableClasses = useMemo(() => {
    const list: string[] = [...TEACHER_CLASS_OPTIONS];
    const seen = new Set(list.map((c) => normalizeClassKey(c)));
    const customClasses = allClasses.filter((c) => matchesTenantScope(c, schoolId));
    for (const c of customClasses) {
      const key = normalizeClassKey(c.name);
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c.name);
      }
    }
    return list;
  }, [allClasses, schoolId]);

  // Enrolled parents/students in Teacher's assigned class
  const teacherClassStudents = useMemo(() => {
    if (!isTeacher || !teacherAssignedClass) return [];
    return students
      .filter(
        (s) =>
          matchesTenantScope(s, schoolId) &&
          normalizeClassKey(s.class) === teacherClassKey
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [isTeacher, teacherAssignedClass, teacherClassKey, students, schoolId]);

  const clearUploadedFiles = (items: SelectedUploadFile[]) => {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
  };

  const closeUploadModal = () => {
    clearUploadedFiles(uploadedFiles);
    setUploadedFiles([]);
    setShowUploadModal(false);
  };

  const openUploadModal = () => {
    clearUploadedFiles(uploadedFiles);
    setEventTitle('');
    setEventDate(new Date().toISOString().split('T')[0]);
    setEventCategory('Events');
    setTargetClass(isTeacher ? teacherAssignedClass : 'ALL');
    setIncludeParents(true);
    setTargetStudentId('ALL');
    setUploadedFiles([]);
    setShowUploadModal(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const validItems: SelectedUploadFile[] = [];
    for (const file of files) {
      if (file.size > MAX_IMAGE_FILE_BYTES) {
        toast.error(`"${file.name}" exceeds the 10MB limit.`);
        continue;
      }
      if (file.type && !file.type.startsWith('image/')) {
        toast.error(`"${file.name}" is not an image file.`);
        continue;
      }
      validItems.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (validItems.length > 0) {
      setUploadedFiles((prev) => [...prev, ...validItems]);
    }
  };

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => {
      const target = prev[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;

    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }

    if (!eventTitle.trim()) {
      toast.error('Please enter an event title.');
      return;
    }

    if (uploadedFiles.length === 0) {
      toast.error('Please upload at least one image');
      return;
    }

    if (isTeacher && !teacherAssignedClass) {
      toast.error('No class is assigned to your teacher account.');
      return;
    }

    const resolvedTargetClass = isTeacher ? teacherAssignedClass : targetClass;
    const resolvedIncludeParents = isTeacher ? true : includeParents;
    const resolvedTargetStudentId = isTeacher ? targetStudentId : 'ALL';

    let targetStudentLabel: string | undefined;
    if (isTeacher && resolvedTargetStudentId !== 'ALL') {
      const matched = teacherClassStudents.find(
        (s) => s.id === resolvedTargetStudentId
      );
      if (matched) {
        const pName =
          matched.parentName || matched.fatherName || matched.guardianName || 'Parent';
        targetStudentLabel = `${pName} (${matched.name})`;
      }
    }

    setIsUploading(true);
    try {
      const urls = await Promise.all(
        uploadedFiles.map((item) => compressImageToDataUrl(item.file))
      );
      const uploaderName = user
        ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ''}`.trim()
        : isTeacher
          ? 'Teacher'
          : 'School Admin';

      const uploadedCount = uploadedFiles.length;
      const newAlbum: GalleryAlbum = {
        id: `ALB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tenantId: schoolId,
        title: eventTitle.trim(),
        date: eventDate,
        category: eventCategory,
        targetClass: resolvedTargetClass,
        includeParents: resolvedIncludeParents,
        targetStudentId: resolvedTargetStudentId,
        targetStudentLabel,
        uploadedById: user?.id,
        uploadedByName: uploaderName,
        uploadedByRole: isTeacher ? 'TEACHER' : 'SCHOOL_ADMIN',
        images: uploadedFiles.map((item, index) => ({
          id: `img-${Date.now()}-${index}`,
          url: urls[index],
          caption: item.file.name.replace(/\.[^/.]+$/, ''),
        })),
      };

      addAlbum(newAlbum);
      clearUploadedFiles(uploadedFiles);
      setShowUploadModal(false);
      setUploadedFiles([]);
      toast.success(`${uploadedCount} image(s) uploaded successfully!`);
    } catch (error) {
      console.error('Failed to upload gallery images:', error);
      toast.error(
        error instanceof Error && error.message
          ? `Failed to upload images: ${error.message}`
          : 'Failed to upload images'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAlbum = (albumId: string) => {
    if (confirm('Are you sure you want to delete this album?')) {
      deleteAlbum(albumId);
      toast.success('Album deleted successfully');
    }
  };

  const filteredGallery = useMemo(() => {
    return galleryData.filter((album) => {
      if (!matchesTenantScope(album, schoolId)) return false;

      // Teachers see albums targeting All Classes, their assigned class, or uploaded by them
      if (isTeacher) {
        const isOwn = album.uploadedById && album.uploadedById === user?.id;
        const forAll = !album.targetClass || album.targetClass === 'ALL';
        const forMyClass =
          teacherAssignedClass &&
          normalizeClassKey(album.targetClass) === teacherClassKey;
        if (!isOwn && !forAll && !forMyClass) return false;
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
    isTeacher,
    user?.id,
    teacherAssignedClass,
    teacherClassKey,
    selectedCategory,
    searchQuery,
  ]);

  const canDeleteAlbum = (album: GalleryAlbum) => {
    if (isSuperAdmin) return false;
    if (!isTeacher) return true;
    return album.uploadedById === user?.id;
  };

  const renderAudienceLabel = (album: GalleryAlbum) => {
    const classLabel =
      !album.targetClass || album.targetClass === 'ALL'
        ? 'All Classes'
        : album.targetClass;
    if (album.uploadedByRole === 'TEACHER') {
      return album.targetStudentId && album.targetStudentId !== 'ALL'
        ? `${classLabel} • Parent: ${album.targetStudentLabel || 'Selected'}`
        : `${classLabel} • All Parents`;
    }
    return album.includeParents
      ? `${classLabel} • With Parent Portal`
      : `${classLabel} • Without Parent Portal`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gallery</h1>
          <p className="text-muted-foreground mt-1">
            {isTeacher
              ? `Share photos for ${teacherAssignedClass || 'your class'} with all or selected parents`
              : `Upload and share school event photos by class and parent visibility${schoolName ? ` at ${schoolName}` : ''}`}
          </p>
        </div>
        {!isSuperAdmin && (
          <button
            type="button"
            onClick={openUploadModal}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors shadow-sm font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            Upload New Album
          </button>
        )}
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
            {/* Album Cover */}
            <div className="relative h-48 bg-muted overflow-hidden group">
              {album.images[0] && (
                <img
                  src={album.images[0].url}
                  alt={album.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImage({ album, imageIndex: 0 });
                    setShowImageModal(true);
                  }}
                  className="p-2 bg-white/90 rounded-lg hover:bg-white transition-colors"
                  title="View Album"
                >
                  <Eye className="w-5 h-5 text-gray-900" />
                </button>
                {canDeleteAlbum(album) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAlbum(album.id)}
                    className="p-2 bg-red-500/90 rounded-lg hover:bg-red-500 transition-colors"
                    title="Delete Album"
                  >
                    <Trash2 className="w-5 h-5 text-white" />
                  </button>
                )}
              </div>
              <div className="absolute top-3 right-3 px-3 py-1 bg-background/90 rounded-full text-xs font-semibold">
                {album.images.length} photo{album.images.length === 1 ? '' : 's'}
              </div>
            </div>

            {/* Album Info */}
            <div className="p-4 space-y-2.5">
              <h3 className="font-bold text-lg">{album.title}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[11px] gap-1">
                  <Users className="w-3 h-3" />
                  {renderAudienceLabel(album)}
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
          <p className="font-medium">No albums uploaded yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            {isSuperAdmin
              ? 'No gallery albums have been uploaded for this school yet.'
              : 'Click "Upload New Album" to share photos.'}
          </p>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden border">
            <div className="p-6 border-b flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Upload New Album</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isTeacher
                    ? `Select whether to share with all parents in ${teacherAssignedClass} or a particular parent.`
                    : 'Choose target class and whether this album should appear in the Parent Portal.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeUploadModal}
                disabled={isUploading}
                className="p-2 hover:bg-muted rounded-lg transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-140px)]"
            >
              {/* Audience Targeting */}
              <div className="rounded-xl border p-4 bg-muted/30 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                  Target Audience
                </p>

                {isTeacher ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-sm font-semibold">Class</label>
                      <input
                        type="text"
                        value={teacherAssignedClass}
                        readOnly
                        disabled
                        className="w-full px-3 py-2 border rounded-lg bg-muted text-sm font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="teacherGalleryParent" className="text-sm font-semibold">
                        Send To Parent *
                      </label>
                      <select
                        id="teacherGalleryParent"
                        value={targetStudentId}
                        onChange={(e) => setTargetStudentId(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                      >
                        <option value="ALL">
                          All Parents ({teacherAssignedClass})
                        </option>
                        {teacherClassStudents.map((stu) => {
                          const pName =
                            stu.parentName ||
                            stu.fatherName ||
                            stu.guardianName ||
                            'Parent';
                          return (
                            <option key={stu.id} value={stu.id}>
                              {pName} — {stu.name} (Roll #{stu.rollNo || '-'})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="adminGalleryClass" className="text-sm font-semibold">
                        Select Class *
                      </label>
                      <select
                        id="adminGalleryClass"
                        value={targetClass}
                        onChange={(e) => setTargetClass(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg bg-background text-sm"
                      >
                        <option value="ALL">All Classes</option>
                        {availableClasses.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-semibold">Parent Portal Access</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setIncludeParents(true)}
                          className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                            includeParents
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          With Parent Portal
                        </button>
                        <button
                          type="button"
                          onClick={() => setIncludeParents(false)}
                          className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                            !includeParents
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          Without Parent Portal
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold">Event Title *</label>
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g., Annual Day Celebration"
                  required
                  className="w-full px-3 py-2.5 border rounded-lg bg-background text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold">Event Date *</label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 border rounded-lg bg-background text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold">Category</label>
                  <select
                    value={eventCategory}
                    onChange={(e) => setEventCategory(e.target.value)}
                    className="w-full px-3 py-2.5 border rounded-lg bg-background text-sm"
                  >
                    {categories
                      .filter((c) => c !== 'All')
                      .map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold">Upload Images *</label>
                <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary transition-colors">
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="font-medium text-sm">Click to upload images</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      PNG, JPG up to 10MB each
                    </p>
                  </label>
                </div>
              </div>

              {uploadedFiles.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-semibold">
                    Selected Images ({uploadedFiles.length})
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {uploadedFiles.map((item, index) => (
                      <div key={item.previewUrl} className="relative group">
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="w-full h-24 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          disabled={isUploading}
                          className="absolute top-1 right-1 p-1 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-40"
                        >
                          <X className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2 border-t">
                <button
                  type="button"
                  onClick={closeUploadModal}
                  disabled={isUploading}
                  className="flex-1 px-4 py-2.5 border rounded-lg font-medium hover:bg-muted transition-colors text-sm disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="flex-1 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors text-sm disabled:opacity-50"
                >
                  {isUploading ? 'Uploading...' : 'Upload Album'}
                </button>
              </div>
            </form>
          </div>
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
