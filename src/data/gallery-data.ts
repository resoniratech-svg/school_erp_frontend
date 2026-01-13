// Mock gallery data that can be shared across admin and student views
export const mockGalleryData = [
    {
        id: '1',
        title: 'Annual Day Celebration 2025',
        date: '2025-12-15',
        category: 'Events',
        images: [
            { id: 'img1', url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400', caption: 'Students performing dance' },
            { id: 'img2', url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400', caption: 'Award ceremony' },
            { id: 'img3', url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=400', caption: 'Group photo' },
        ],
    },
    {
        id: '2',
        title: 'Sports Day 2025',
        date: '2025-11-20',
        category: 'Sports',
        images: [
            { id: 'img4', url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400', caption: 'Running race' },
            { id: 'img5', url: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?w=400', caption: 'Basketball match' },
        ],
    },
    {
        id: '3',
        title: 'Science Exhibition 2025',
        date: '2025-10-10',
        category: 'Academic',
        images: [
            { id: 'img6', url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400', caption: 'Student projects' },
            { id: 'img7', url: 'https://images.unsplash.com/photo-1581093458791-9d42e3c8e6f5?w=400', caption: 'Science models' },
            { id: 'img8', url: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=400', caption: 'Winners' },
        ],
    },
];

export const categories = ['All', 'Events', 'Sports', 'Academic', 'Cultural', 'Celebrations'];
