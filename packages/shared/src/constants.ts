export const MAX_PAGINATION_LIMIT = 100;
export const DEFAULT_PAGINATION_LIMIT = 12;
export const MAX_COMPARE_PROGRAMS = 3;

export const MAX_UPLOAD_FILES = 6;
export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_DOCUMENT_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const COMMON_BREACHED_PASSWORDS = new Set([
  'password123!',
  'password1234!',
  'admin12345!',
  'qwerty12345!',
  'welcome123!',
  'nepal12345!',
  'collegenepal1!',
  '1234567890a!',
  'iloveyou123!',
]);

export interface NepalProvinceSeed {
  name: string;
  districts: {
    name: string;
    cities: string[];
  }[];
}

export const NEPAL_GEOGRAPHY_SEED: NepalProvinceSeed[] = [
  {
    name: 'Bagmati Province',
    districts: [
      { name: 'Kathmandu', cities: ['Kathmandu', 'Kirtipur', 'Budhanilkantha', 'Tokha'] },
      { name: 'Lalitpur', cities: ['Lalitpur', 'Godawari', 'Mahalaxmi'] },
      { name: 'Bhaktapur', cities: ['Bhaktapur', 'Madhyapur Thimi', 'Suryabinayak'] },
      { name: 'Kavrepalanchok', cities: ['Dhulikhel', 'Banepa', 'Panauti'] },
      { name: 'Chitwan', cities: ['Bharatpur', 'Ratnanagar'] },
    ],
  },
  {
    name: 'Gandaki Province',
    districts: [
      { name: 'Kaski', cities: ['Pokhara', 'Lekhnath'] },
      { name: 'Tanahun', cities: ['Damauli'] },
    ],
  },
  {
    name: 'Koshi Province',
    districts: [
      { name: 'Morang', cities: ['Biratnagar', 'Sundarharaicha'] },
      { name: 'Sunsari', cities: ['Dharan', 'Itahari'] },
    ],
  },
  {
    name: 'Lumbini Province',
    districts: [
      { name: 'Rupandehi', cities: ['Butwal', 'Siddharthanagar', 'Tilottama'] },
      { name: 'Banke', cities: ['Nepalgunj', 'Kohalpur'] },
    ],
  },
  {
    name: 'Madhesh Province',
    districts: [
      { name: 'Dhanusha', cities: ['Janakpur'] },
      { name: 'Parsa', cities: ['Birgunj'] },
    ],
  },
  {
    name: 'Karnali Province',
    districts: [
      { name: 'Surkhet', cities: ['Birendranagar'] },
    ],
  },
  {
    name: 'Sudurpashchim Province',
    districts: [
      { name: 'Kailali', cities: ['Dhangadhi'] },
      { name: 'Kanchanpur', cities: ['Mahendranagar'] },
    ],
  },
];

