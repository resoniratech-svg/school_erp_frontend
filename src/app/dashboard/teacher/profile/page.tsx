'use client';

import { useState } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import { Mail, Phone, MapPin, Briefcase, GraduationCap, Calendar, User, X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export default function TeacherProfilePage() {
    const { user } = useAuthStore();
    const [showEditDialog, setShowEditDialog] = useState(false);

    // State to store profile data (separate from user store)
    const [profileData, setProfileData] = useState({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.email || '',
        phone: user?.phone || '',
        employeeId: user?.id || 'T-2024-001',
        department: user?.assignedClass || 'General',
        designation: user?.assignedClass ? `${user.assignedClass} Teacher` : 'Class Teacher',
        qualification: 'M.Sc, B.Ed',
        specialization: user?.assignedClass || 'General',
        teachingClasses: user?.assignedClass || 'Not Assigned',
        experience: '8 Years',
    });

    const [editForm, setEditForm] = useState(profileData);

    if (!user) return null;

    const handleEditProfile = () => {
        setEditForm(profileData);
        setShowEditDialog(true);
    };

    const handleSaveProfile = () => {
        // Update the profile data state with edited values
        setProfileData(editForm);
        toast.success('Profile updated successfully!');
        setShowEditDialog(false);
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
                <p className="text-muted-foreground">Manage your personal information and preferences</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Profile Card */}
                <div className="md:col-span-2">
                    <div className="bg-card rounded-xl border shadow-sm p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
                        <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center text-primary text-3xl font-bold">
                            {profileData.firstName[0]}{profileData.lastName[0]}
                        </div>
                        <div className="flex-1">
                            <h2 className="text-2xl font-bold">{profileData.firstName} {profileData.lastName}</h2>
                            <p className="text-muted-foreground capitalize">{user.role.replace('_', ' ').toLowerCase()}</p>
                            <div className="flex flex-wrap gap-4 mt-4">
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Mail className="w-4 h-4" />
                                    {profileData.email}
                                </div>
                                {profileData.phone && (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Phone className="w-4 h-4" />
                                        {profileData.phone}
                                    </div>
                                )}
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <MapPin className="w-4 h-4" />
                                    Demo School, Mumbai
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={handleEditProfile}
                                className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
                            >
                                Edit Profile
                            </button>
                        </div>
                    </div>
                </div>

                {/* Professional Details */}
                <div className="bg-card rounded-xl border shadow-sm p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <Briefcase className="w-5 h-5 text-primary" />
                        <h3 className="font-semibold">Professional Details</h3>
                    </div>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Employee ID</span>
                            <span className="font-medium">{profileData.employeeId}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Department</span>
                            <span className="font-medium">{profileData.department}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Designation</span>
                            <span className="font-medium">{profileData.designation}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Joining Date</span>
                            <span className="font-medium">{format(new Date(), 'MMMM d, yyyy')}</span>
                        </div>
                    </div>
                </div>

                {/* Academic Info */}
                <div className="bg-card rounded-xl border shadow-sm p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <GraduationCap className="w-5 h-5 text-primary" />
                        <h3 className="font-semibold">Academic Information</h3>
                    </div>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Qualification</span>
                            <span className="font-medium">{profileData.qualification}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Specialization</span>
                            <span className="font-medium">{profileData.specialization}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Teaching Classes</span>
                            <span className="font-medium">{profileData.teachingClasses}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="text-muted-foreground">Experience</span>
                            <span className="font-medium">{profileData.experience}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Profile Dialog */}
            <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Profile</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                        {/* Personal Information */}
                        <div className="space-y-4">
                            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Personal Information</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="firstName">First Name</Label>
                                    <Input
                                        id="firstName"
                                        value={editForm.firstName}
                                        onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="lastName">Last Name</Label>
                                    <Input
                                        id="lastName"
                                        value={editForm.lastName}
                                        onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={editForm.email}
                                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="phone">Phone</Label>
                                    <Input
                                        id="phone"
                                        value={editForm.phone}
                                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Professional Details */}
                        <div className="space-y-4">
                            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Professional Details</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="employeeId">Employee ID</Label>
                                    <Input
                                        id="employeeId"
                                        value={editForm.employeeId}
                                        onChange={(e) => setEditForm({ ...editForm, employeeId: e.target.value })}
                                        disabled
                                        className="bg-muted"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="department">Department</Label>
                                    <Input
                                        id="department"
                                        value={editForm.department}
                                        onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="designation">Designation</Label>
                                <Input
                                    id="designation"
                                    value={editForm.designation}
                                    onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Academic Information */}
                        <div className="space-y-4">
                            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Academic Information</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="qualification">Qualification</Label>
                                    <Input
                                        id="qualification"
                                        value={editForm.qualification}
                                        onChange={(e) => setEditForm({ ...editForm, qualification: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="specialization">Specialization</Label>
                                    <Input
                                        id="specialization"
                                        value={editForm.specialization}
                                        onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="teachingClasses">Teaching Classes</Label>
                                    <Input
                                        id="teachingClasses"
                                        value={editForm.teachingClasses}
                                        onChange={(e) => setEditForm({ ...editForm, teachingClasses: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="experience">Experience</Label>
                                    <Input
                                        id="experience"
                                        value={editForm.experience}
                                        onChange={(e) => setEditForm({ ...editForm, experience: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSaveProfile}>
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
