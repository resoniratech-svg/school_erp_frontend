import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Campus {
    id: string;
    name: string;
    location: string;
    revenue: number;
    students: number;
    teachers: number;
    color: string;
}

interface CampusState {
    selectedCampus: Campus | null;
    setSelectedCampus: (campus: Campus | null) => void;
}

export const useCampusStore = create<CampusState>()(
    persist(
        (set) => ({
            selectedCampus: null,
            setSelectedCampus: (campus) => set({ selectedCampus: campus }),
        }),
        {
            name: 'campus-storage',
        }
    )
);

export const CAMPUSES: Campus[] = [
    { id: 'c1', name: 'Main Campus (Koramangala)', location: 'Koramangala, Bangalore', revenue: 12500000, students: 2400, teachers: 150, color: 'from-blue-500 to-cyan-400' },
    { id: 'c2', name: 'North Campus (Yelahanka)', location: 'Yelahanka, Bangalore', revenue: 18500000, students: 3200, teachers: 210, color: 'from-purple-500 to-pink-400' },
    { id: 'c3', name: 'East Campus (Whitefield)', location: 'Whitefield, Bangalore', revenue: 22000000, students: 4500, teachers: 280, color: 'from-orange-500 to-red-400' },
    { id: 'c4', name: 'South Campus (Jayanagar)', location: 'Jayanagar, Bangalore', revenue: 15600000, students: 2800, teachers: 190, color: 'from-emerald-500 to-teal-400' },
    { id: 'c5', name: 'International Wing (E-City)', location: 'Electronic City, Bangalore', revenue: 35000000, students: 1800, teachers: 200, color: 'from-indigo-500 to-violet-400' },
];
