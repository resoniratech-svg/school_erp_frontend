'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  GraduationCap,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  ShieldCheck,
  Trash2,
  Power,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Sliders,
  CheckCircle2,
  MoreHorizontal,
  Users,
  BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth.store';
import {
  useSchoolStore,
  School,
  SchoolModuleKey,
  ALL_SCHOOL_MODULES,
  DEFAULT_ENABLED_MODULES,
} from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import { useTeacherStore } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export default function SchoolsManagementPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    schools,
    schoolAdmins,
    selectedSchoolId,
    createSchoolWithSetup,
    updateSchoolModules,
    toggleSchoolStatus,
    deleteSchool,
    addSchoolAdmin,
    toggleSchoolAdminStatus,
    resetSchoolAdminPassword,
    deleteSchoolAdmin,
    selectSchool,
  } = useSchoolStore();

  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { allClasses } = useClassStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('schools');

  // 3-Step Create School Wizard State
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [showWizardPassword, setShowWizardPassword] = useState(true);
  const [wizardSchool, setWizardSchool] = useState({
    name: '',
    code: '',
    email: '',
    phone: '',
    address: '',
  });
  const [wizardAdmin, setWizardAdmin] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
  });
  const [wizardModules, setWizardModules] = useState<SchoolModuleKey[]>(DEFAULT_ENABLED_MODULES);

  // Edit Modules Dialog (for existing school)
  const [modulesTargetSchool, setModulesTargetSchool] = useState<School | null>(null);
  const [editingModules, setEditingModules] = useState<SchoolModuleKey[]>([]);

  // Add School Admin Dialog (opened from school dropdown or Admins tab)
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [showAdminPassInput, setShowAdminPassInput] = useState(true);
  const [adminForm, setAdminForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    schoolId: '',
  });

  // Reset Password Dialog
  const [resetTargetAdminId, setResetTargetAdminId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Revealed passwords & copied feedback
  const [revealedAdminIds, setRevealedAdminIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (user && user.role !== 'SUPER_ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
    );
  }, [schools, searchQuery]);

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return schoolAdmins;
    return schoolAdmins.filter((a) => {
      const school = schools.find((s) => s.id === a.schoolId);
      return (
        `${a.firstName} ${a.lastName}`.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (school?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [schoolAdmins, schools, searchQuery]);

  if (user && user.role !== 'SUPER_ADMIN') {
    return null;
  }

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  };

  const openWizard = () => {
    setWizardStep(1);
    setWizardSchool({ name: '', code: '', email: '', phone: '', address: '' });
    setWizardAdmin({
      firstName: '',
      lastName: '',
      email: '',
      password: generatePassword(),
      phone: '',
    });
    setWizardModules(DEFAULT_ENABLED_MODULES);
    setShowWizardPassword(true);
    setShowWizard(true);
  };

  const handleWizardNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = wizardSchool.code.trim().toUpperCase();
    if (schools.some((s) => s.code.toUpperCase() === cleanCode)) {
      toast.error(`School code "${cleanCode}" already exists`);
      return;
    }
    setWizardStep(2);
  };

  const handleWizardNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = wizardAdmin.email.trim().toLowerCase();
    if (schoolAdmins.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      toast.error(`Admin email "${normalizedEmail}" already exists`);
      return;
    }
    if (wizardAdmin.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setWizardStep(3);
  };

  const toggleWizardModule = (key: SchoolModuleKey) => {
    setWizardModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleWizardConfirm = () => {
    try {
      const { school, admin } = createSchoolWithSetup({
        school: wizardSchool,
        admin: wizardAdmin,
        enabledModules: wizardModules,
      });
      toast.success(
        `Created "${school.name}" with admin "${admin.email}" and ${wizardModules.length} enabled modules!`
      );
      setShowWizard(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create school');
    }
  };

  const openEditModules = (school: School) => {
    setModulesTargetSchool(school);
    setEditingModules(school.enabledModules || DEFAULT_ENABLED_MODULES);
  };

  const toggleEditingModule = (key: SchoolModuleKey) => {
    setEditingModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveModules = () => {
    if (!modulesTargetSchool) return;
    updateSchoolModules(modulesTargetSchool.id, editingModules);
    toast.success(`Updated module access for ${modulesTargetSchool.name}`);
    setModulesTargetSchool(null);
  };

  const openCreateAdminModal = (preselectedSchoolId?: string) => {
    setAdminForm({
      firstName: '',
      lastName: '',
      email: '',
      password: generatePassword(),
      phone: '',
      schoolId: preselectedSchoolId || schools[0]?.id || '',
    });
    setShowAdminPassInput(true);
    setShowCreateAdmin(true);
  };

  const handleCreateAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminForm.schoolId) {
      toast.error('Please select a school');
      return;
    }
    try {
      const created = addSchoolAdmin(adminForm);
      toast.success(`School Admin "${created.email}" created! They can now log in.`);
      setShowCreateAdmin(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create admin credentials');
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetAdminId || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    resetSchoolAdminPassword(resetTargetAdminId, newPassword);
    toast.success('School Admin password updated');
    setResetTargetAdminId(null);
    setNewPassword('');
  };

  const handleViewSchoolData = (schoolId: string) => {
    const school = schools.find((s) => s.id === schoolId);
    selectSchool(schoolId);
    toast.success(`Switched view to ${school?.name}`);
    router.push('/dashboard');
  };

  const handleCopyCredentials = (id: string, email: string, password: string) => {
    navigator.clipboard.writeText(`Email: ${email}\nPassword: ${password}`);
    setCopiedId(id);
    toast.success('Credentials copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Schools &amp; Admins</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Onboard schools, issue School Admin credentials, and control module access.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {selectedSchoolId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                selectSchool(null);
                toast.info('Switched back to All Schools overview');
              }}
            >
              All Schools View
            </Button>
          )}
          <Button onClick={openWizard} className="gap-2 shadow-sm">
            <Plus className="w-4 h-4" />
            Create School
          </Button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Schools
              </p>
              <p className="text-2xl font-bold mt-1">{schools.length}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Active Schools
              </p>
              <p className="text-2xl font-bold mt-1">
                {schools.filter((s) => s.isActive).length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                School Admins
              </p>
              <p className="text-2xl font-bold mt-1">{schoolAdmins.length}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-orange-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Students
              </p>
              <p className="text-2xl font-bold mt-1">{students.length}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-orange-500/10 text-orange-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs + Search Toolbar */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="w-fit">
            <TabsTrigger value="schools">
              Schools ({filteredSchools.length})
            </TabsTrigger>
            <TabsTrigger value="admins">
              Admin Credentials ({filteredAdmins.length})
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search schools, cities, or admins..."
              className="pl-9 bg-card"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* TAB 1: CLEAN 2-COLUMN SCHOOLS GRID */}
        <TabsContent value="schools" className="mt-0">
          {filteredSchools.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center space-y-4">
                <Building2 className="w-12 h-12 text-muted-foreground/50 mx-auto" />
                <div>
                  <p className="text-base font-semibold">
                    {searchQuery ? 'No matching schools found' : 'No schools created yet'}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {searchQuery
                      ? 'Try a different search query.'
                      : 'Create a school, set up its School Admin login credentials, and choose allowed modules.'}
                  </p>
                </div>
                {!searchQuery && (
                  <Button onClick={openWizard} className="gap-2">
                    <Plus className="w-4 h-4" />
                    Create Your First School
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {filteredSchools.map((school) => {
                const schoolStudentCount = students.filter((s) => s.tenantId === school.id).length;
                const schoolTeacherCount = allTeachers.filter((t) => t.tenantId === school.id).length;
                const schoolClassCount = allClasses.filter((c) => c.tenantId === school.id).length;
                const schoolAdmin = schoolAdmins.find((a) => a.schoolId === school.id);
                const schoolAdminCount = schoolAdmins.filter((a) => a.schoolId === school.id).length;

                const enabledModules = school.enabledModules || DEFAULT_ENABLED_MODULES;
                const enabledCount = enabledModules.length;
                const disabledModules = ALL_SCHOOL_MODULES.filter(
                  (m) => !enabledModules.includes(m.key)
                );
                const modulePercentage = Math.round(
                  (enabledCount / ALL_SCHOOL_MODULES.length) * 100
                );
                const isSelected = selectedSchoolId === school.id;

                return (
                  <Card
                    key={school.id}
                    className={cn(
                      'transition-all hover:shadow-md flex flex-col justify-between',
                      isSelected && 'ring-2 ring-primary border-primary/40'
                    )}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary font-bold text-sm flex items-center justify-center flex-shrink-0 border border-primary/20">
                            {school.code}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <CardTitle className="text-lg truncate">{school.name}</CardTitle>
                              <Badge
                                variant={school.isActive ? 'default' : 'secondary'}
                                className={cn(
                                  'text-[11px] font-medium',
                                  school.isActive &&
                                    'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 border-0'
                                )}
                              >
                                {school.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                              {isSelected && (
                                <Badge className="text-[11px]">Selected</Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-1">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> {school.address}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3 h-3" /> {school.email}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {school.phone}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Compact Actions Dropdown */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => openEditModules(school)}>
                              <Sliders className="w-4 h-4 mr-2" />
                              Configure Modules
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openCreateAdminModal(school.id)}>
                              <KeyRound className="w-4 h-4 mr-2" />
                              Add Admin Account
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                toggleSchoolStatus(school.id);
                                toast.success(
                                  `${school.name} ${school.isActive ? 'deactivated' : 'activated'}`
                                );
                              }}
                            >
                              <Power className="w-4 h-4 mr-2" />
                              {school.isActive ? 'Deactivate School' : 'Activate School'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => {
                                deleteSchool(school.id);
                                toast.success(`Deleted ${school.name}`);
                              }}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete School
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {/* Clean 4-Metric Inline Row */}
                      <div className="grid grid-cols-4 divide-x rounded-xl border bg-muted/25 py-2.5 text-center">
                        <div className="px-2">
                          <div className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                            <GraduationCap className="w-3 h-3" />
                            <span>Students</span>
                          </div>
                          <p className="text-base font-bold mt-0.5">{schoolStudentCount}</p>
                        </div>
                        <div className="px-2">
                          <div className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                            <Users className="w-3 h-3" />
                            <span>Teachers</span>
                          </div>
                          <p className="text-base font-bold mt-0.5">{schoolTeacherCount}</p>
                        </div>
                        <div className="px-2">
                          <div className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                            <BookOpen className="w-3 h-3" />
                            <span>Classes</span>
                          </div>
                          <p className="text-base font-bold mt-0.5">{schoolClassCount}</p>
                        </div>
                        <div className="px-2">
                          <div className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Admins</span>
                          </div>
                          <p className="text-base font-bold mt-0.5">{schoolAdminCount}</p>
                        </div>
                      </div>

                      {/* Sleek Module Access & Primary Admin Bar */}
                      <div className="space-y-2 rounded-xl border bg-background p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">
                            Module Access ({enabledCount} of {ALL_SCHOOL_MODULES.length} allowed)
                          </span>
                          <span className="text-muted-foreground">{modulePercentage}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${modulePercentage}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                          <span className="truncate">
                            {disabledModules.length === 0
                              ? 'All ERP modules enabled'
                              : `Disabled: ${disabledModules
                                  .slice(0, 3)
                                  .map((m) => m.label)
                                  .join(', ')}${
                                  disabledModules.length > 3
                                    ? ` +${disabledModules.length - 3} more`
                                    : ''
                                }`}
                          </span>
                          {schoolAdmin && (
                            <span className="font-mono text-[11px] text-foreground/80">
                              {schoolAdmin.email}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditModules(school)}
                          className="gap-1.5"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          Configure Modules
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleViewSchoolData(school.id)}
                          className="gap-1.5"
                        >
                          View School Data
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: SCHOOL ADMIN CREDENTIALS */}
        <TabsContent value="admins" className="mt-0">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
              <div>
                <CardTitle className="text-lg">School Admin Accounts</CardTitle>
                <CardDescription>
                  Manage login credentials for each school&apos;s administrator.
                </CardDescription>
              </div>
              <Button size="sm" className="gap-1.5" onClick={() => openCreateAdminModal()}>
                <Plus className="w-4 h-4" />
                Add Admin Account
              </Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                    <tr>
                      <th className="h-11 px-4 font-medium">Admin</th>
                      <th className="h-11 px-4 font-medium">Login Credentials</th>
                      <th className="h-11 px-4 font-medium">Assigned School</th>
                      <th className="h-11 px-4 font-medium">Status</th>
                      <th className="h-11 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredAdmins.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="h-24 text-center text-muted-foreground">
                          No School Admin accounts found.
                        </td>
                      </tr>
                    ) : (
                      filteredAdmins.map((admin) => {
                        const school = schools.find((s) => s.id === admin.schoolId);
                        const isRevealed = !!revealedAdminIds[admin.id];
                        const initials = `${admin.firstName?.[0] || ''}${admin.lastName?.[0] || ''}`.toUpperCase();

                        return (
                          <tr key={admin.id} className="hover:bg-muted/25 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                                  {initials || 'SA'}
                                </div>
                                <div>
                                  <p className="font-medium">
                                    {admin.firstName} {admin.lastName}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {admin.phone || 'No phone'}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <p className="font-mono text-xs font-medium">{admin.email}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="font-mono text-xs text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                                  {isRevealed ? admin.password : '••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedAdminIds((prev) => ({
                                      ...prev,
                                      [admin.id]: !prev[admin.id],
                                    }))
                                  }
                                  className="text-muted-foreground hover:text-foreground"
                                  title={isRevealed ? 'Hide password' : 'Show password'}
                                >
                                  {isRevealed ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyCredentials(admin.id, admin.email, admin.password)
                                  }
                                  className="text-muted-foreground hover:text-foreground"
                                  title="Copy login credentials"
                                >
                                  {copiedId === admin.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{school?.name || 'Unknown School'}</span>
                                {school && (
                                  <Badge variant="outline" className="text-[10px]">
                                    {school.code}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {school
                                  ? `${(school.enabledModules || []).length}/${ALL_SCHOOL_MODULES.length} modules enabled`
                                  : ''}
                              </p>
                            </td>
                            <td className="p-4">
                              <Badge
                                variant={admin.isActive ? 'default' : 'secondary'}
                                className={cn(
                                  admin.isActive &&
                                    'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 border-0'
                                )}
                              >
                                {admin.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </td>
                            <td className="p-4 text-right space-x-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => {
                                  setResetTargetAdminId(admin.id);
                                  setNewPassword(generatePassword());
                                }}
                              >
                                Reset Password
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0"
                                title={admin.isActive ? 'Deactivate' : 'Activate'}
                                onClick={() => {
                                  toggleSchoolAdminStatus(admin.id);
                                  toast.success(
                                    `${admin.email} ${admin.isActive ? 'deactivated' : 'activated'}`
                                  );
                                }}
                              >
                                <Power className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                                title="Delete Admin"
                                onClick={() => {
                                  deleteSchoolAdmin(admin.id);
                                  toast.success(`Removed admin ${admin.email}`);
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* 3-STEP SCHOOL CREATION WIZARD DIALOG */}
      <Dialog open={showWizard} onOpenChange={setShowWizard}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create School — Step {wizardStep} of 3</DialogTitle>
            <DialogDescription>
              {wizardStep === 1 && 'Step 1: Enter the basic details for the new school.'}
              {wizardStep === 2 && 'Step 2: Create the School Admin login credentials for this school.'}
              {wizardStep === 3 &&
                'Step 3: Choose which modules are allowed or disabled for this school and confirm.'}
            </DialogDescription>
          </DialogHeader>

          {/* Stepper Indicator */}
          <div className="grid grid-cols-3 gap-2 py-2">
            {[
              { step: 1, title: '1. Create School' },
              { step: 2, title: '2. Admin Login' },
              { step: 3, title: '3. Modules & Confirm' },
            ].map((item) => (
              <div
                key={item.step}
                className={cn(
                  'rounded-lg border px-3 py-2 text-xs font-semibold text-center transition-colors',
                  wizardStep === item.step
                    ? 'bg-primary text-primary-foreground border-primary'
                    : wizardStep > item.step
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300'
                      : 'bg-muted/40 text-muted-foreground'
                )}
              >
                {item.title}
              </div>
            ))}
          </div>

          {/* STEP 1: SCHOOL DETAILS */}
          {wizardStep === 1 && (
            <form onSubmit={handleWizardNextFromStep1} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="wizSchoolName">School Name</Label>
                  <Input
                    id="wizSchoolName"
                    required
                    placeholder="e.g. Greenwood International"
                    value={wizardSchool.name}
                    onChange={(e) => setWizardSchool({ ...wizardSchool, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wizSchoolCode">School Code</Label>
                  <Input
                    id="wizSchoolCode"
                    required
                    placeholder="e.g. GWI"
                    value={wizardSchool.code}
                    onChange={(e) => setWizardSchool({ ...wizardSchool, code: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wizSchoolEmail">Official Email</Label>
                  <Input
                    id="wizSchoolEmail"
                    type="email"
                    required
                    placeholder="info@school.edu"
                    value={wizardSchool.email}
                    onChange={(e) => setWizardSchool({ ...wizardSchool, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wizSchoolPhone">Phone</Label>
                  <Input
                    id="wizSchoolPhone"
                    required
                    placeholder="+91 98765 43210"
                    value={wizardSchool.phone}
                    onChange={(e) => setWizardSchool({ ...wizardSchool, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wizSchoolAddress">Address / City</Label>
                <Input
                  id="wizSchoolAddress"
                  required
                  placeholder="Whitefield, Bangalore"
                  value={wizardSchool.address}
                  onChange={(e) => setWizardSchool({ ...wizardSchool, address: e.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowWizard(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="gap-1.5">
                  Next: Admin Credentials
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* STEP 2: SCHOOL ADMIN CREDENTIALS */}
          {wizardStep === 2 && (
            <form onSubmit={handleWizardNextFromStep2} className="space-y-4">
              <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Creating School Admin for{' '}
                <span className="font-semibold text-foreground">{wizardSchool.name}</span> (
                {wizardSchool.code.toUpperCase()})
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wizAdminFirst">First Name</Label>
                  <Input
                    id="wizAdminFirst"
                    required
                    placeholder="Principal / Admin first name"
                    value={wizardAdmin.firstName}
                    onChange={(e) => setWizardAdmin({ ...wizardAdmin, firstName: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wizAdminLast">Last Name</Label>
                  <Input
                    id="wizAdminLast"
                    required
                    placeholder="Last name"
                    value={wizardAdmin.lastName}
                    onChange={(e) => setWizardAdmin({ ...wizardAdmin, lastName: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="wizAdminEmail">Admin Login Email</Label>
                  <Input
                    id="wizAdminEmail"
                    type="email"
                    required
                    placeholder="admin@greenwood.edu"
                    value={wizardAdmin.email}
                    onChange={(e) => setWizardAdmin({ ...wizardAdmin, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wizAdminPhone">Phone</Label>
                  <Input
                    id="wizAdminPhone"
                    placeholder="+91 98765 00000"
                    value={wizardAdmin.phone}
                    onChange={(e) => setWizardAdmin({ ...wizardAdmin, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wizAdminPwd">Admin Password</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="wizAdminPwd"
                      type={showWizardPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={wizardAdmin.password}
                      onChange={(e) => setWizardAdmin({ ...wizardAdmin, password: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowWizardPassword(!showWizardPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showWizardPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setWizardAdmin({ ...wizardAdmin, password: generatePassword() })}
                    title="Generate password"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <DialogFooter className="flex justify-between sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(1)}
                  className="gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </Button>
                <Button type="submit" className="gap-1.5">
                  Next: Select Modules
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* STEP 3: ALLOWED / DISABLED MODULES + CONFIRM */}
          {wizardStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">
                  Allowed Modules ({wizardModules.length} / {ALL_SCHOOL_MODULES.length})
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setWizardModules(DEFAULT_ENABLED_MODULES)}
                  >
                    Allow All
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setWizardModules([])}
                  >
                    Disable All
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {ALL_SCHOOL_MODULES.map((mod) => {
                  const checked = wizardModules.includes(mod.key);
                  return (
                    <div
                      key={mod.key}
                      onClick={() => toggleWizardModule(mod.key)}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
                        checked ? 'border-primary/40 bg-primary/5' : 'bg-muted/30 opacity-75'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{mod.label}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {mod.description}
                        </p>
                      </div>
                      <Switch
                        checked={checked}
                        onCheckedChange={() => toggleWizardModule(mod.key)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Confirmation Summary */}
              <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                <p className="font-semibold text-sm">Setup Summary</p>
                <p>
                  <span className="text-muted-foreground">School:</span> {wizardSchool.name} (
                  {wizardSchool.code.toUpperCase()})
                </p>
                <p>
                  <span className="text-muted-foreground">School Admin:</span>{' '}
                  {wizardAdmin.firstName} {wizardAdmin.lastName} —{' '}
                  <span className="font-mono">{wizardAdmin.email}</span>
                </p>
                <p>
                  <span className="text-muted-foreground">Access:</span> {wizardModules.length}{' '}
                  enabled, {ALL_SCHOOL_MODULES.length - wizardModules.length} disabled
                </p>
              </div>

              <DialogFooter className="flex justify-between sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep(2)}
                  className="gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </Button>
                <Button type="button" onClick={handleWizardConfirm} className="gap-1.5">
                  <Check className="w-4 h-4" />
                  Confirm &amp; Create School
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* EDIT MODULES DIALOG (FOR EXISTING SCHOOL) */}
      <Dialog
        open={!!modulesTargetSchool}
        onOpenChange={(open) => !open && setModulesTargetSchool(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Module Access — {modulesTargetSchool?.name}</DialogTitle>
            <DialogDescription>
              Toggle which modules are allowed or disabled for this school.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              Enabled: {editingModules.length} / {ALL_SCHOOL_MODULES.length}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditingModules(DEFAULT_ENABLED_MODULES)}
              >
                Allow All
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditingModules([])}
              >
                Disable All
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {ALL_SCHOOL_MODULES.map((mod) => {
              const checked = editingModules.includes(mod.key);
              return (
                <div
                  key={mod.key}
                  onClick={() => toggleEditingModule(mod.key)}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
                    checked ? 'border-primary/40 bg-primary/5' : 'bg-muted/30 opacity-75'
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{mod.label}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{mod.description}</p>
                  </div>
                  <Switch
                    checked={checked}
                    onCheckedChange={() => toggleEditingModule(mod.key)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setModulesTargetSchool(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSaveModules}>
              Confirm Module Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ADD ADDITIONAL SCHOOL ADMIN DIALOG */}
      <Dialog open={showCreateAdmin} onOpenChange={setShowCreateAdmin}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create School Admin Credentials</DialogTitle>
            <DialogDescription>
              Generate login credentials for a School Admin and assign them to a school.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="adminFirstName">First Name</Label>
                <Input
                  id="adminFirstName"
                  required
                  placeholder="First name"
                  value={adminForm.firstName}
                  onChange={(e) => setAdminForm({ ...adminForm, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adminLastName">Last Name</Label>
                <Input
                  id="adminLastName"
                  required
                  placeholder="Last name"
                  value={adminForm.lastName}
                  onChange={(e) => setAdminForm({ ...adminForm, lastName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="adminEmail">Login Email</Label>
                <Input
                  id="adminEmail"
                  type="email"
                  required
                  placeholder="admin@school.edu"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adminPhone">Phone</Label>
                <Input
                  id="adminPhone"
                  placeholder="+91 98765 00000"
                  value={adminForm.phone}
                  onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adminPassword">Password</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="adminPassword"
                    type={showAdminPassInput ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassInput(!showAdminPassInput)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showAdminPassInput ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdminForm({ ...adminForm, password: generatePassword() })}
                  title="Generate strong password"
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assignSchool">Assign School</Label>
              <select
                id="assignSchool"
                required
                value={adminForm.schoolId}
                onChange={(e) => setAdminForm({ ...adminForm, schoolId: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select school...</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreateAdmin(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Admin Credentials</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* RESET PASSWORD DIALOG */}
      <Dialog
        open={!!resetTargetAdminId}
        onOpenChange={(open) => !open && setResetTargetAdminId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset School Admin Password</DialogTitle>
            <DialogDescription>
              Set a new login password for this School Admin account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resetPwd">New Password</Label>
              <div className="flex gap-2">
                <Input
                  id="resetPwd"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNewPassword(generatePassword())}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetTargetAdminId(null)}>
                Cancel
              </Button>
              <Button type="submit">Update Password</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
