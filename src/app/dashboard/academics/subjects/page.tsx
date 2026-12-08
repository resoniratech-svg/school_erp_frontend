'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import {
  BookOpen,
  MoreVertical,
  Plus,
  Beaker,
  Calculator,
  Languages,
  Globe,
  X,
  Edit2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { SubjectRecord, useSubjectStore } from '@/stores/subject.store';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

function getSubjectIcon(iconKey?: SubjectRecord['iconKey']) {
  switch (iconKey) {
    case 'calculator':
      return Calculator;
    case 'beaker':
      return Beaker;
    case 'languages':
      return Languages;
    case 'globe':
      return Globe;
    default:
      return BookOpen;
  }
}

function formatClassesSummary(classes: string[]): string {
  if (!classes || classes.length === 0) return 'Unassigned';
  if (classes.includes('ALL')) return 'All Classes';
  if (classes.length >= TEACHER_CLASS_OPTIONS.length) {
    const allStd = TEACHER_CLASS_OPTIONS.every((c) => classes.includes(c));
    if (allStd) return 'Class 1 – Class 10';
  }
  return classes.join(', ');
}

export default function SubjectsPage() {
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { allClasses } = useClassStore();
  const {
    subjects,
    ensureDefaultsForTenant,
    addSubject,
    updateSubject,
    deleteSubject,
  } = useSubjectStore();

  const [selectedClass, setSelectedClass] = useState<string>('all');

  useEffect(() => {
    if (schoolId) {
      ensureDefaultsForTenant(schoolId);
    }
  }, [schoolId, ensureDefaultsForTenant]);

  // Available classes: Class 1..10 plus any custom classes created in Academic Classes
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

  const schoolSubjects = useMemo(
    () => subjects.filter((s) => matchesTenantScope(s, schoolId)),
    [subjects, schoolId]
  );

  const filteredSubjects = useMemo(() => {
    if (selectedClass === 'all') return schoolSubjects;
    const targetKey = normalizeClassKey(selectedClass);
    return schoolSubjects.filter(
      (sub) =>
        sub.classes.includes('ALL') ||
        sub.classes.some((c) => normalizeClassKey(c) === targetKey)
    );
  }, [schoolSubjects, selectedClass]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<SubjectRecord | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [newSubject, setNewSubject] = useState({
    className: '',
    name: '',
    code: '',
    department: '',
    type: 'Theory',
  });

  const [editSubject, setEditSubject] = useState({
    className: '',
    name: '',
    code: '',
    department: '',
    type: 'Theory',
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openAddModal = () => {
    setNewSubject({
      className: selectedClass !== 'all' ? selectedClass : '',
      name: '',
      code: '',
      department: '',
      type: 'Theory',
    });
    setShowAddModal(true);
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }
    if (!newSubject.className) {
      toast.error('Please select a class for this subject.');
      return;
    }

    const assignedClasses =
      newSubject.className === 'ALL' ? ['ALL'] : [newSubject.className];

    addSubject({
      tenantId: schoolId,
      name: newSubject.name.trim(),
      code: newSubject.code.trim(),
      department: newSubject.department.trim(),
      type: newSubject.type,
      classes: assignedClasses,
      iconKey: 'book',
    });

    setShowAddModal(false);
    toast.success(
      `Subject "${newSubject.name.trim()}" added for ${
        newSubject.className === 'ALL' ? 'All Classes' : newSubject.className
      }!`
    );
  };

  const handleEditClick = (subject: SubjectRecord) => {
    setSelectedSubject(subject);
    const initialClass = subject.classes.includes('ALL')
      ? 'ALL'
      : subject.classes[0] || '';
    setEditSubject({
      className: initialClass,
      name: subject.name,
      code: subject.code,
      department: subject.department,
      type: subject.type,
    });
    setActiveDropdown(null);
    setShowEditModal(true);
  };

  const handleEditSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    if (!editSubject.className) {
      toast.error('Please select a class for this subject.');
      return;
    }

    updateSubject(selectedSubject.id, {
      name: editSubject.name.trim(),
      code: editSubject.code.trim(),
      department: editSubject.department.trim(),
      type: editSubject.type,
      classes: editSubject.className === 'ALL' ? ['ALL'] : [editSubject.className],
    });

    setShowEditModal(false);
    setSelectedSubject(null);
    toast.success('Subject updated successfully!');
  };

  const handleDeleteClick = (subject: SubjectRecord) => {
    setSelectedSubject(subject);
    setActiveDropdown(null);
    setShowDeleteConfirm(true);
  };

  const handleDeleteSubject = () => {
    if (!selectedSubject) return;
    deleteSubject(selectedSubject.id);
    setShowDeleteConfirm(false);
    setSelectedSubject(null);
    toast.success('Subject deleted successfully!');
  };

  const toggleDropdown = (id: string) => {
    setActiveDropdown(activeDropdown === id ? null : id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subjects</h1>
          <p className="text-muted-foreground mt-1">
            Select a class and configure subjects
            {schoolName ? ` for ${schoolName}` : ''}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="subjectClassFilter"
              className="text-sm font-medium text-muted-foreground"
            >
              Select Class:
            </label>
            <select
              id="subjectClassFilter"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3 py-2 border rounded-lg bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All Classes</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          {!isSuperAdmin && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>
                {selectedClass !== 'all'
                  ? `Add Subject (${selectedClass})`
                  : 'Add Subject'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Add New Subject</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Choose the class first, then enter subject details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 hover:bg-muted rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubject} className="p-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="addSubjectClass" className="text-sm font-medium">
                  Select Class *
                </label>
                <select
                  id="addSubjectClass"
                  required
                  value={newSubject.className}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, className: e.target.value })
                  }
                  className="w-full p-2 border rounded-md bg-background text-sm"
                >
                  <option value="">Select class...</option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                  <option value="ALL">All Classes</option>
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="addSubjectName" className="text-sm font-medium">
                  Subject Name *
                </label>
                <input
                  id="addSubjectName"
                  required
                  type="text"
                  value={newSubject.name}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, name: e.target.value })
                  }
                  placeholder="e.g. History"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="addSubjectCode" className="text-sm font-medium">
                  Subject Code *
                </label>
                <input
                  id="addSubjectCode"
                  required
                  type="text"
                  value={newSubject.code}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, code: e.target.value })
                  }
                  placeholder="e.g. HIS-001"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="addSubjectDept" className="text-sm font-medium">
                  Department *
                </label>
                <input
                  id="addSubjectDept"
                  required
                  type="text"
                  value={newSubject.department}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, department: e.target.value })
                  }
                  placeholder="e.g. Humanities"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="addSubjectType" className="text-sm font-medium">
                  Type
                </label>
                <select
                  id="addSubjectType"
                  value={newSubject.type}
                  onChange={(e) =>
                    setNewSubject({ ...newSubject, type: e.target.value })
                  }
                  className="w-full p-2 border rounded-md bg-background text-sm"
                >
                  <option value="Theory">Theory</option>
                  <option value="Practical">Practical</option>
                  <option value="Theory + Practical">Theory + Practical</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border rounded-lg hover:bg-muted text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium"
                >
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedSubject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-xl font-bold">Edit Subject</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-2 hover:bg-muted rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubject} className="p-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="editSubjectClass" className="text-sm font-medium">
                  Class *
                </label>
                <select
                  id="editSubjectClass"
                  required
                  value={editSubject.className}
                  onChange={(e) =>
                    setEditSubject({ ...editSubject, className: e.target.value })
                  }
                  className="w-full p-2 border rounded-md bg-background text-sm"
                >
                  <option value="">Select class...</option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                  <option value="ALL">All Classes</option>
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="editSubjectName" className="text-sm font-medium">
                  Subject Name *
                </label>
                <input
                  id="editSubjectName"
                  required
                  type="text"
                  value={editSubject.name}
                  onChange={(e) =>
                    setEditSubject({ ...editSubject, name: e.target.value })
                  }
                  placeholder="e.g. History"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="editSubjectCode" className="text-sm font-medium">
                  Subject Code *
                </label>
                <input
                  id="editSubjectCode"
                  required
                  type="text"
                  value={editSubject.code}
                  onChange={(e) =>
                    setEditSubject({ ...editSubject, code: e.target.value })
                  }
                  placeholder="e.g. HIS-001"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="editSubjectDept" className="text-sm font-medium">
                  Department *
                </label>
                <input
                  id="editSubjectDept"
                  required
                  type="text"
                  value={editSubject.department}
                  onChange={(e) =>
                    setEditSubject({ ...editSubject, department: e.target.value })
                  }
                  placeholder="e.g. Humanities"
                  className="w-full p-2 border rounded-md bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="editSubjectType" className="text-sm font-medium">
                  Type
                </label>
                <select
                  id="editSubjectType"
                  value={editSubject.type}
                  onChange={(e) =>
                    setEditSubject({ ...editSubject, type: e.target.value })
                  }
                  className="w-full p-2 border rounded-md bg-background text-sm"
                >
                  <option value="Theory">Theory</option>
                  <option value="Practical">Practical</option>
                  <option value="Theory + Practical">Theory + Practical</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 border rounded-lg hover:bg-muted text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 text-sm font-medium"
                >
                  Update Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && selectedSubject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30">
                <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h2 className="text-xl font-bold text-center mb-2">Delete Subject</h2>
              <p className="text-muted-foreground text-center mb-6 text-sm">
                Are you sure you want to delete <strong>{selectedSubject.name}</strong>? This
                action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-muted text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSubject}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subjects Table */}
      <div className="bg-card rounded-xl border shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
              <tr>
                <th className="px-6 py-4 text-left">Subject Name</th>
                <th className="px-6 py-4 text-left">Class</th>
                <th className="px-6 py-4 text-left">Code</th>
                <th className="px-6 py-4 text-left">Department</th>
                <th className="px-6 py-4 text-left">Type</th>
                {!isSuperAdmin && <th className="px-6 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {filteredSubjects.length === 0 ? (
                <tr>
                  <td
                    colSpan={isSuperAdmin ? 5 : 6}
                    className="px-6 py-12 text-center text-muted-foreground"
                  >
                    No subjects found for{' '}
                    {selectedClass === 'all' ? 'this school' : selectedClass}.
                  </td>
                </tr>
              ) : (
                filteredSubjects.map((sub) => {
                  const Icon = getSubjectIcon(sub.iconKey);
                  return (
                    <tr key={sub.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-6 py-4 font-medium">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 bg-primary/10 rounded text-primary">
                            <Icon className="w-4 h-4" />
                          </div>
                          {sub.name}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground">
                          {selectedClass !== 'all' && !sub.classes.includes('ALL')
                            ? selectedClass
                            : formatClassesSummary(sub.classes)}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs">{sub.code}</td>
                      <td className="px-6 py-4">{sub.department}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                            sub.type.includes('Practical')
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                          }`}
                        >
                          {sub.type}
                        </span>
                      </td>
                      {!isSuperAdmin && (
                        <td className="px-6 py-4 text-right">
                          <div
                            className="relative inline-block"
                            ref={activeDropdown === sub.id ? dropdownRef : null}
                          >
                            <button
                              type="button"
                              onClick={() => toggleDropdown(sub.id)}
                              className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-primary"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {activeDropdown === sub.id && (
                              <div className="absolute right-0 mt-1 w-36 bg-background border rounded-lg shadow-lg z-10 py-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditClick(sub)}
                                  className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2"
                                >
                                  <Edit2 className="w-4 h-4" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteClick(sub)}
                                  className="w-full px-4 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 text-red-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
