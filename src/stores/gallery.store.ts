import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mockGalleryData } from '@/data/gallery-data';

export interface GalleryImage {
    id: string;
    url: string;
    caption: string;
}

export interface GalleryAlbum {
    id: string;
    title: string;
    date: string;
    category: string;
    images: GalleryImage[];
}

interface GalleryState {
    albums: GalleryAlbum[];
    addAlbum: (album: GalleryAlbum) => void;
    deleteAlbum: (id: string) => void;
    setAlbums: (albums: GalleryAlbum[]) => void;
}

export const useGalleryStore = create<GalleryState>()(
    persist(
        (set) => ({
            albums: mockGalleryData,
            addAlbum: (album) =>
                set((state) => ({
                    albums: [album, ...state.albums]
                })),
            deleteAlbum: (id) =>
                set((state) => ({
                    albums: state.albums.filter((album) => album.id !== id)
                })),
            setAlbums: (albums) => set({ albums }),
        }),
        {
            name: 'gallery-storage',
        }
    )
);
