/* ==========================================================
   PawPals · assets/js/data.js
   Sumber kebenaran tunggal untuk data hewan (pengganti
   App\Data\PetRepository di versi PHP).

   File ini adalah data statis (JSON dalam JavaScript) yang
   dimuat sebelum assets/js/script.js di setiap halaman.
   Tambah atau ubah hewan di sini — beranda, daftar hewan,
   pencarian, filter, dan formulir adopsi ikut berubah otomatis.
   ========================================================== */

window.PAWPALS_DATA = {
    pets: [
        {
            id: 1,
            name: 'Milo',
            type: 'anjing',
            age: '2 tahun',
            gender: 'Jantan',
            description: 'Milo adalah anjing yang ramah dan suka bermain. Cocok untuk keluarga aktif.',
            image: '🐕',
            featured: true
        },
        {
            id: 2,
            name: 'Luna',
            type: 'kucing',
            age: '1 tahun',
            gender: 'Betina',
            description: 'Luna manja dan suka dipeluk. Sangat cocok untuk rumah yang tenang.',
            image: '🐈',
            featured: true
        },
        {
            id: 3,
            name: 'Coco',
            type: 'kelinci',
            age: '6 bulan',
            gender: 'Betina',
            description: 'Coco lucu dan energik. Suka makan wortel dan bermain di rumput.',
            image: '🐇',
            featured: true
        },
        {
            id: 4,
            name: 'Bella',
            type: 'anjing',
            age: '3 tahun',
            gender: 'Betina',
            description: 'Bella setia dan protektif. Sangat cocok untuk keluarga dengan anak.',
            image: '🐕',
            featured: true
        },
        {
            id: 5,
            name: 'Max',
            type: 'kucing',
            age: '4 tahun',
            gender: 'Jantan',
            description: 'Max adalah kucing yang kalem dan mandiri. Suka tidur di tempat tinggi.',
            image: '🐈',
            featured: false
        },
        {
            id: 6,
            name: 'Chloe',
            type: 'hamster',
            age: '8 bulan',
            gender: 'Betina',
            description: 'Chloe mungil dan lincah. Sangat mudah dirawat, cocok untuk pemula.',
            image: '🐹',
            featured: false
        },
        {
            id: 7,
            name: 'Charlie',
            type: 'burung',
            age: '1,5 tahun',
            gender: 'Jantan',
            description: 'Charlie pandai meniru suara dan sangat sosial. Suka berinteraksi dengan manusia.',
            image: '🐦',
            featured: false
        },
        {
            id: 8,
            name: 'Lucky',
            type: 'anjing',
            age: '5 tahun',
            gender: 'Jantan',
            description: 'Lucky adalah anjing senior yang tenang dan penyayang. Suka tidur di pangkuan.',
            image: '🐕',
            featured: false
        }
    ]
};
