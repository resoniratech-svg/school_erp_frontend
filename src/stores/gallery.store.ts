import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';

export interface GalleryImage {
  id: string;
  url: string;
  caption: string;
}

export interface GalleryAlbum {
  id: string;
  tenantId?: string;
  academicYear?: string;
  title: string;
  date: string;
  category: string;
  targetClass?: string; // 'ALL' or e.g. 'Class 1'
  includeParents?: boolean; // true = With Parent Portal, false = Without Parent Portal
  targetStudentId?: string; // 'ALL' or specific StudentRecord.id
  targetStudentLabel?: string; // e.g. 'vishnu (prakash)'
  uploadedById?: string;
  uploadedByName?: string;
  uploadedByRole?: 'SCHOOL_ADMIN' | 'TEACHER';
  images: GalleryImage[];
}

interface GalleryState {
  albums: GalleryAlbum[];
  addAlbum: (album: GalleryAlbum) => void;
  deleteAlbum: (id: string) => void;
  setAlbums: (albums: GalleryAlbum[]) => void;
}

const IDB_NAME = 'school_erp_gallery_db';
const IDB_STORE = 'gallery_kv';

function openGalleryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = window.indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openGalleryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(key);
    req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openGalleryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openGalleryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

const galleryIndexedDbStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (typeof window === 'undefined') return null;
    try {
      const existing = await idbGet(name);
      if (existing !== null) {
        try {
          if (window.localStorage.getItem(name) !== null) {
            window.localStorage.removeItem(name);
          }
        } catch {
          // ignore localStorage cleanup errors
        }
        return existing;
      }

      // Migrate legacy gallery-storage from localStorage to IndexedDB to avoid 5MB quota issues
      const legacy = window.localStorage.getItem(name);
      if (legacy !== null) {
        await idbSet(name, legacy);
        try {
          window.localStorage.removeItem(name);
        } catch {
          // ignore
        }
        return legacy;
      }
      return null;
    } catch {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    try {
      await idbSet(name, value);
      try {
        if (window.localStorage.getItem(name) !== null) {
          window.localStorage.removeItem(name);
        }
      } catch {
        // ignore
      }
    } catch {
      window.localStorage.setItem(name, value);
    }
  },
  removeItem: async (name: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    try {
      await idbDelete(name);
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

export const useGalleryStore = create<GalleryState>()(
  persist(
    (set) => ({
      albums: [],
      addAlbum: (album) =>
        set((state) => {
          const { academicYear } = getActiveTenantScope();
          return {
            albums: [
              { ...album, academicYear: album.academicYear || academicYear },
              ...state.albums,
            ],
          };
        }),
      deleteAlbum: (id) =>
        set((state) => ({
          albums: state.albums.filter((album) => album.id !== id),
        })),
      setAlbums: (albums) => set({ albums }),
    }),
    {
      name: 'gallery-storage',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.albums)) {
          return { albums: [] };
        }
        return {
          ...persistedState,
          albums:
            version < 2
              ? persistedState.albums.filter((a: any) => Boolean(a.tenantId))
              : persistedState.albums,
        };
      },
      storage: createJSONStorage(() => galleryIndexedDbStorage),
    }
  )
);
