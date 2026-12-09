'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Plus,
  Trash2,
  Save,
  ChevronLeft,
  IndianRupee,
  Calculator,
  AlertCircle,
  BookOpen,
  CalendarDays,
  TrendingUp,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { useFeeStore } from '@/stores/fee.store';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { FeeStructure } from '@/types/fee.types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const feeSchema = z.object({
  className: z.string().min(1, 'Class is required'),
  academicYear: z.string().min(1, 'Academic year is required'),
});

type FeeFormValues = z.infer<typeof feeSchema>;

interface CustomFeeRow {
  name: string;
  amount: string;
}

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*|cls-?)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

function getClassSortOrder(value?: string | null): number {
  const match = (value || '').match(/\d+/);
  return match ? Number.parseInt(match[0], 10) : 999;
}

export default function FeeStructurePage() {
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { allClasses } = useClassStore();
  const {
    allStructures,
    fetchStructures,
    addStructure,
    updateStructure,
    deleteStructure,
    isLoading,
  } = useFeeStore();

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedViewStructure, setSelectedViewStructure] = useState<FeeStructure | null>(null);
  const [feeItems, setFeeItems] = useState<CustomFeeRow[]>([{ name: '', amount: '' }]);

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

  const schoolStructures = useMemo(() => {
    return allStructures
      .filter((s) => matchesTenantScope(s, schoolId))
      .sort((a, b) => {
        const orderDiff = getClassSortOrder(a.className) - getClassSortOrder(b.className);
        if (orderDiff !== 0) return orderDiff;
        return a.className.localeCompare(b.className);
      });
  }, [allStructures, schoolId]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FeeFormValues>({
    resolver: zodResolver(feeSchema),
    defaultValues: {
      className: '',
      academicYear: '2026-27',
    },
  });

  const total = useMemo(
    () =>
      feeItems.reduce((sum, item) => {
        const val = Number.parseFloat(item.amount);
        return sum + (!Number.isNaN(val) && val > 0 ? val : 0);
      }, 0),
    [feeItems]
  );

  useEffect(() => {
    fetchStructures();
  }, [fetchStructures, schoolId]);

  const openCreateForm = () => {
    setEditingId(null);
    setFeeItems([{ name: '', amount: '' }]);
    reset({
      className: '',
      academicYear: '2026-27',
    });
    setIsAdding(true);
  };

  const handleEdit = (structure: FeeStructure) => {
    const matchedOption =
      availableClasses.find(
        (c) =>
          normalizeClassKey(c) ===
          normalizeClassKey(structure.className || structure.classId)
      ) || structure.className;

    setEditingId(structure.id);
    setFeeItems(
      structure.categories.length > 0
        ? structure.categories.map((c) => ({
            name: c.category,
            amount: String(c.amount ?? 0),
          }))
        : [{ name: '', amount: '' }]
    );
    reset({
      className: matchedOption,
      academicYear: structure.academicYear,
    });
    setIsAdding(true);
  };

  const handleDelete = (structure: FeeStructure) => {
    if (
      confirm(
        `Delete fee structure for ${structure.className} (AY ${structure.academicYear})?`
      )
    ) {
      deleteStructure(structure.id);
      if (selectedViewStructure?.id === structure.id) {
        setSelectedViewStructure(null);
      }
      toast.success(`Fee structure for ${structure.className} deleted`);
    }
  };

  const onSubmit = async (data: FeeFormValues) => {
    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }

    const cleanYear = data.academicYear.trim();
    const targetClassKey = normalizeClassKey(data.className);

    const duplicate = schoolStructures.find(
      (s) =>
        s.id !== editingId &&
        normalizeClassKey(s.className || s.classId) === targetClassKey &&
        s.academicYear.trim().toLowerCase() === cleanYear.toLowerCase()
    );

    if (duplicate) {
      toast.error(
        `A fee structure for ${data.className} (${cleanYear}) already exists. Edit the existing one instead.`
      );
      return;
    }

    const sanitizedCategories: { category: string; amount: number }[] = [];
    for (const item of feeItems) {
      const cleanName = item.name.trim();
      const rawAmt = item.amount.trim();
      const parsedAmt = rawAmt === '' ? Number.NaN : Number.parseFloat(rawAmt);

      if (!cleanName && rawAmt === '') continue;
      if (!cleanName) {
        toast.error('Please enter a fee field name for every amount.');
        return;
      }
      if (Number.isNaN(parsedAmt) || parsedAmt < 0) {
        toast.error(`Please enter a valid amount for "${cleanName}".`);
        return;
      }
      sanitizedCategories.push({
        category: cleanName,
        amount: parsedAmt,
      });
    }

    if (sanitizedCategories.length === 0) {
      toast.error('Please add at least one custom fee field and amount.');
      return;
    }

    const computedTotal = sanitizedCategories.reduce((sum, c) => sum + c.amount, 0);

    const payload: Partial<FeeStructure> = {
      tenantId: schoolId,
      classId: targetClassKey,
      className: data.className,
      academicYear: cleanYear,
      categories: sanitizedCategories,
      totalAmount: computedTotal,
    };

    try {
      if (editingId) {
        await updateStructure(editingId, payload);
        toast.success(`Fee structure updated for ${data.className}`);
      } else {
        await addStructure(payload);
        toast.success(`Fee structure saved for ${data.className}`);
      }
      setIsAdding(false);
      setEditingId(null);
      setFeeItems([{ name: '', amount: '' }]);
      reset();
    } catch {
      toast.error('Failed to save fee structure');
    }
  };

  const highestItemAmount = useMemo(() => {
    if (!selectedViewStructure?.categories?.length) return 0;
    return Math.max(...selectedViewStructure.categories.map((c) => c.amount || 0));
  }, [selectedViewStructure]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fee Structure Management</h1>
          <p className="text-muted-foreground mt-1">
            Define custom class-wise fee particulars{schoolName ? ` for ${schoolName}` : ''}
          </p>
        </div>
        {!isAdding && !isSuperAdmin && (
          <Button onClick={openCreateForm} className="gap-2 self-start sm:self-auto">
            <Plus className="h-4 w-4" /> Create New Structure
          </Button>
        )}
      </div>

      {isAdding ? (
        <Card className="border-primary/20 shadow-lg animate-in fade-in zoom-in duration-200">
          <CardHeader className="bg-primary/5 border-b">
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setIsAdding(false);
                  setEditingId(null);
                }}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div>
                <CardTitle>{editingId ? 'Edit Fee Structure' : 'New Fee Structure'}</CardTitle>
                <CardDescription>
                  Select a class and add your custom fee names and amounts
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <BookOpen className="h-4 w-4" /> Basic Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label htmlFor="feeClassSelect" className="text-sm font-medium">
                        Select Class *
                      </label>
                      <select
                        id="feeClassSelect"
                        {...register('className')}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background focus:ring-2 focus:ring-primary outline-none text-sm"
                      >
                        <option value="">Select Class</option>
                        {availableClasses.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                      {errors.className && (
                        <p className="text-xs text-destructive">{errors.className.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="feeAcademicYear" className="text-sm font-medium">
                        Academic Year *
                      </label>
                      <Input
                        id="feeAcademicYear"
                        {...register('academicYear')}
                        placeholder="e.g. 2026-27"
                      />
                      {errors.academicYear && (
                        <p className="text-xs text-destructive">
                          {errors.academicYear.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <IndianRupee className="h-4 w-4" /> Fee Particulars
                    </h3>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setFeeItems((prev) => [...prev, { name: '', amount: '' }])
                      }
                      className="gap-1.5 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Fee Field
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {feeItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2.5 items-end">
                        <div className="col-span-6 space-y-1">
                          {idx === 0 && (
                            <label className="text-xs font-medium text-muted-foreground">
                              Fee Name *
                            </label>
                          )}
                          <Input
                            type="text"
                            placeholder="e.g., Tuition Fee, Annual Day"
                            value={item.name}
                            onChange={(e) =>
                              setFeeItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, name: e.target.value } : row
                                )
                              )
                            }
                          />
                        </div>
                        <div className="col-span-5 space-y-1">
                          {idx === 0 && (
                            <label className="text-xs font-medium text-muted-foreground">
                              Amount (₹) *
                            </label>
                          )}
                          <Input
                            type="number"
                            min={0}
                            placeholder="0"
                            className="font-mono"
                            value={item.amount}
                            onChange={(e) =>
                              setFeeItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, amount: e.target.value } : row
                                )
                              )
                            }
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          {feeItems.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-10 w-9 text-destructive hover:bg-destructive/10"
                              onClick={() =>
                                setFeeItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              title="Remove field"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-muted/50 p-6 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-primary/10 rounded-lg shadow-inner">
                    <Calculator className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Auto-Calculated Annual Total
                    </p>
                    <h2 className="text-3xl font-black text-primary font-mono select-none">
                      ₹{total.toLocaleString()}
                    </h2>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => {
                      setIsAdding(false);
                      setEditingId(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isLoading} className="gap-2">
                    <Save className="h-4 w-4" />
                    {editingId ? 'Update Structure' : 'Save Structure'}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {schoolStructures.map((structure) => (
            <Card
              key={structure.id}
              className="group hover:border-primary/50 transition-all shadow-sm flex flex-col"
            >
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start">
                  <Badge
                    variant="outline"
                    className="bg-primary/5 text-primary border-primary/20"
                  >
                    AY {structure.academicYear}
                  </Badge>
                  {!isSuperAdmin && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(structure)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <CardTitle className="text-2xl mt-2">{structure.className}</CardTitle>
                <CardDescription>Class Fee Particulars</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 flex-1">
                <div className="space-y-2">
                  {structure.categories.map((cat, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{cat.category}</span>
                      <span className="font-semibold">₹{cat.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t flex justify-between items-center text-primary">
                  <span className="text-sm font-bold uppercase tracking-wider">Total Amount</span>
                  <span className="text-xl font-black font-mono">
                    ₹{structure.totalAmount.toLocaleString()}
                  </span>
                </div>
                <div
                  className={`grid ${isSuperAdmin ? 'grid-cols-1' : 'grid-cols-2'} gap-0 mt-4 h-10 border rounded-lg overflow-hidden`}
                >
                  {!isSuperAdmin && (
                    <button
                      type="button"
                      className="text-sm font-medium hover:bg-muted transition-colors border-r"
                      onClick={() => handleEdit(structure)}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-sm font-medium hover:bg-muted transition-colors"
                    onClick={() => setSelectedViewStructure(structure)}
                  >
                    Details
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
          {schoolStructures.length === 0 && !isLoading && (
            <div className="col-span-full h-64 flex flex-col items-center justify-center border-2 border-dashed rounded-xl border-muted text-muted-foreground">
              <AlertCircle className="h-10 w-10 mb-4 opacity-20" />
              <p className="font-bold">No fee structures defined yet</p>
              {!isSuperAdmin && (
                <Button variant="link" onClick={openCreateForm}>
                  Create your first structure
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Structure Detail Dialog */}
      <Dialog
        open={Boolean(selectedViewStructure)}
        onOpenChange={(open) => !open && setSelectedViewStructure(null)}
      >
        <DialogContent className="max-w-2xl p-0 overflow-hidden border-none rounded-2xl shadow-2xl">
          <DialogHeader className="p-8 bg-primary text-primary-foreground relative">
            <div className="flex justify-between items-start">
              <div>
                <Badge variant="secondary" className="mb-2 bg-white/20 text-white border-none">
                  Session {selectedViewStructure?.academicYear}
                </Badge>
                <DialogTitle className="text-3xl font-black">
                  {selectedViewStructure?.className}
                </DialogTitle>
                <DialogDescription className="text-primary-foreground/80 mt-1 font-medium italic">
                  Class-Wise Fee Particulars
                </DialogDescription>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase font-black tracking-widest opacity-60">
                  Total Value
                </p>
                <p className="text-3xl font-black font-mono">
                  ₹{(selectedViewStructure?.totalAmount || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-8 space-y-8 bg-card">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-muted/30 border border-dashed flex flex-col items-center text-center">
                <CalendarDays className="h-5 w-5 text-primary mb-2" />
                <p className="text-[10px] uppercase font-black text-muted-foreground">Monthly Avg</p>
                <p className="text-lg font-bold font-mono">
                  ₹{Math.round((selectedViewStructure?.totalAmount || 0) / 12).toLocaleString()}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-muted/30 border border-dashed flex flex-col items-center text-center">
                <TrendingUp className="h-5 w-5 text-green-500 mb-2" />
                <p className="text-[10px] uppercase font-black text-muted-foreground">
                  Highest Fee Item
                </p>
                <p className="text-lg font-bold font-mono">
                  ₹{highestItemAmount.toLocaleString()}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-muted/30 border border-dashed flex flex-col items-center text-center">
                <Info className="h-5 w-5 text-blue-500 mb-2" />
                <p className="text-[10px] uppercase font-black text-muted-foreground">Particulars</p>
                <p className="text-lg font-bold font-mono">
                  {selectedViewStructure?.categories.length || 0}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground border-b pb-2">
                Fee Itemization Breakdown
              </h3>
              <div className="space-y-3">
                {selectedViewStructure?.categories.map((cat, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-black text-primary text-xs">
                        {i + 1}
                      </div>
                      <div>
                        <p className="font-bold text-sm tracking-tight">{cat.category}</p>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          {selectedViewStructure.className} Specification
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black font-mono">₹{cat.amount.toLocaleString()}</p>
                      <p className="text-[9px] text-muted-foreground">Configured Amount</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 flex gap-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12 gap-2"
                onClick={() => setSelectedViewStructure(null)}
              >
                Close View
              </Button>
              {!isSuperAdmin && selectedViewStructure && (
                <Button
                  type="button"
                  className="flex-1 h-12 gap-2"
                  onClick={() => {
                    const target = selectedViewStructure;
                    setSelectedViewStructure(null);
                    handleEdit(target);
                  }}
                >
                  <Save className="h-4 w-4" /> Edit Configuration
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
