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

export const NEPAL_PROVINCE_DISTRICTS: Record<string, string[]> = {
  'Koshi Province': [
    'Bhojpur',
    'Dhankuta',
    'Ilam',
    'Jhapa',
    'Khotang',
    'Morang',
    'Okhaldhunga',
    'Panchthar',
    'Sankhuwasabha',
    'Solukhumbu',
    'Sunsari',
    'Taplejung',
    'Terhathum',
    'Udayapur',
  ],
  'Madhesh Province': [
    'Bara',
    'Dhanusha',
    'Mahottari',
    'Parsa',
    'Rautahat',
    'Saptari',
    'Sarlahi',
    'Siraha',
  ],
  'Bagmati Province': [
    'Bhaktapur',
    'Chitwan',
    'Dhading',
    'Dolakha',
    'Kathmandu',
    'Kavrepalanchok',
    'Lalitpur',
    'Makwanpur',
    'Nuwakot',
    'Ramechhap',
    'Rasuwa',
    'Sindhuli',
    'Sindhupalchok',
  ],
  'Gandaki Province': [
    'Baglung',
    'Gorkha',
    'Kaski',
    'Lamjung',
    'Manang',
    'Mustang',
    'Myagdi',
    'Nawalpur',
    'Parbat',
    'Syangja',
    'Tanahun',
  ],
  'Lumbini Province': [
    'Arghakhanchi',
    'Banke',
    'Bardiya',
    'Dang',
    'Eastern Rukum',
    'Gulmi',
    'Kapilvastu',
    'Palpa',
    'Parasi',
    'Pyuthan',
    'Rolpa',
    'Rupandehi',
  ],
  'Karnali Province': [
    'Dailekh',
    'Dolpa',
    'Humla',
    'Jajarkot',
    'Jumla',
    'Kalikot',
    'Mugu',
    'Salyan',
    'Surkhet',
    'Western Rukum',
  ],
  'Sudurpashchim Province': [
    'Achham',
    'Baitadi',
    'Bajhang',
    'Bajura',
    'Dadeldhura',
    'Darchula',
    'Doti',
    'Kailali',
    'Kanchanpur',
  ],
};

export const NEPAL_DISTRICT_ALIASES: Record<string, string[]> = {
  kathmandu: [
    'kirtipur',
    'putalisadak',
    'baneshwor',
    'tinkune',
    'maitighar',
    'budhanilkantha',
    'tokha',
    'dillibazar',
    'lazimpat',
    'maharajgunj',
    'chabahil',
    'kalanki',
    'balaju',
    'gongabu',
    'koteshwor',
    'koteshwar',
    'bagbazar',
    'jamal',
    'naxal',
    'thapathali',
    'tripureshwor',
    'kalimati',
    'boudha',
    'jorpati',
    'sinamangal',
    'gaushala',
    'anamnagar',
    'shantinagar',
    'samakhusi',
    'basundhara',
    'dhapasi',
    'swayambhu',
    'chhetrapati',
    'lainchaur',
    'kamaladi',
    'kamalpokhari',
    'gyaneshwor',
    'ratopul',
    'battisputali',
    'pepsicola',
    'jadibuti',
    'sankhamul',
    'babarmahal',
    'teku',
    'tahachal',
    'bafal',
    'sitapaila',
    'chandragiri',
    'gokarneshwor',
    'kageshwori',
    'tarakeshwar',
    'nagarjun',
    'dakshinkali',
  ],
  lalitpur: [
    'patan',
    'jawlakhel',
    'jawalakhel',
    'satdobato',
    'pulchowk',
    'kupondole',
    'kupandole',
    'balkumari',
    'gwarko',
    'sanepa',
    'kumaripati',
    'lagankhel',
    'godawari',
    'mahalaxmi',
    'imadol',
    'bhaisepati',
    'hattiban',
    'khumaltar',
  ],
  bhaktapur: [
    'thimi',
    'madhyapur',
    'suryabinayak',
    'sallaghari',
    'lokanthali',
    'kaushaltar',
    'gatthaghar',
    'changunarayan',
    'balkot',
  ],
  kavrepalanchok: ['dhulikhel', 'banepa', 'panauti', 'kavre', 'kavrepalanchowk'],
  chitwan: ['bharatpur', 'ratnanagar', 'narayangadh', 'narayanghat', 'tandi', 'khairahani'],
  makwanpur: ['hetauda', 'makawanpur'],
  kaski: ['pokhara', 'lekhnath'],
  tanahun: ['damauli', 'vyas', 'tanahu', 'shuklagandaki'],
  morang: ['biratnagar', 'sundarharaicha', 'urlabari', 'belbari', 'pathari'],
  sunsari: ['dharan', 'itahari', 'inaruwa', 'duhabi'],
  jhapa: [
    'birtamod',
    'birtamode',
    'damak',
    'mechinagar',
    'bhadrapur',
    'kakarbhitta',
    'shivasatakshi',
    'arjundhara',
    'gauradaha',
    'kankai',
  ],
  rupandehi: ['butwal', 'bhairahawa', 'siddharthanagar', 'tilottama', 'sainamaina', 'devdaha'],
  banke: ['nepalgunj', 'nepalganj', 'kohalpur'],
  dang: ['ghorahi', 'tulsipur'],
  dhanusha: ['janakpur', 'janakpurdham', 'dhanusa'],
  parsa: ['birgunj', 'birganj'],
  surkhet: ['birendranagar'],
  kailali: ['dhangadhi'],
  kanchanpur: ['mahendranagar', 'bhimdatta'],
  nawalpur: ['kawasoti', 'gaindakot', 'nawalparasi east'],
  parasi: ['ramgram', 'sunwal', 'bardaghat', 'nawalparasi west'],
  palpa: ['tansen'],
  saptari: ['rajbiraj'],
  siraha: ['lahan', 'mirchaiya'],
  bara: ['kalaiya', 'simara', 'nijgadh'],
  rautahat: ['gaur', 'chandrapur'],
  sarlahi: ['malangwa', 'lalbandi'],
  mahottari: ['jaleshwar', 'bardibas'],
  udayapur: ['gaighat', 'triyuga'],
  ilam: ['illam', 'fikal', 'suryodaya'],
  kapilvastu: ['taulihawa', 'kapilbastu', 'banganga'],
  bardiya: ['gulariya'],
  gulmi: ['tamghas'],
  sindhupalchok: ['chautara', 'melamchi', 'sindhupalchowk'],
  eastern_rukum: ['rukum east'],
  western_rukum: ['rukum west', 'musikot'],
};

export interface ResolvedNepalLocation {
  cityName: string;
  districtName: string;
  provinceName: string;
}

interface DistrictMatcherEntry {
  term: string;
  districtName: string;
  provinceName: string;
  regex: RegExp;
}

function escapeLocationRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildBoundaryRegex(term: string): RegExp {
  return new RegExp(`(?:^|[^a-z0-9])${escapeLocationRegex(term)}(?:$|[^a-z0-9])`, 'i');
}

const DISTRICT_TO_PROVINCE = new Map<string, { districtName: string; provinceName: string }>();
const DISTRICT_MATCHERS: DistrictMatcherEntry[] = [];

for (const [provinceName, districts] of Object.entries(NEPAL_PROVINCE_DISTRICTS)) {
  for (const districtName of districts) {
    const key = districtName.toLowerCase();
    DISTRICT_TO_PROVINCE.set(key, { districtName, provinceName });
    DISTRICT_MATCHERS.push({
      term: districtName,
      districtName,
      provinceName,
      regex: buildBoundaryRegex(districtName),
    });
  }
}
DISTRICT_MATCHERS.sort((a, b) => b.term.length - a.term.length);

const ALIAS_MATCHERS: DistrictMatcherEntry[] = [];
for (const [rawKey, aliases] of Object.entries(NEPAL_DISTRICT_ALIASES)) {
  const normalizedDistrict = rawKey.replace(/_/g, ' ').toLowerCase();
  const target = DISTRICT_TO_PROVINCE.get(normalizedDistrict);
  if (!target) continue;
  for (const alias of aliases) {
    const trimmed = alias.trim();
    if (!trimmed) continue;
    ALIAS_MATCHERS.push({
      term: trimmed,
      districtName: target.districtName,
      provinceName: target.provinceName,
      regex: buildBoundaryRegex(trimmed),
    });
  }
}
ALIAS_MATCHERS.sort((a, b) => b.term.length - a.term.length);

/**
 * Resolves a college's true Nepal district, province, and city/locality from its
 * street address using word-boundary right-to-left matching across all 77
 * districts and city/municipality aliases, falling back to relational labels
 * only when the address carries no recognizable Nepal district or city.
 */
export function resolveNepalLocation(
  address?: string | null,
  fallback?: {
    cityName?: string | null;
    districtName?: string | null;
    provinceName?: string | null;
  },
): ResolvedNepalLocation {
  const cleanAddress = String(address || '').trim();
  const segments = cleanAddress
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  while (segments.length > 0 && segments[segments.length - 1].toLowerCase() === 'nepal') {
    segments.pop();
  }

  let matched: DistrictMatcherEntry | null = null;
  for (let i = segments.length - 1; i >= 0 && !matched; i--) {
    const seg = segments[i];
    matched =
      DISTRICT_MATCHERS.find((entry) => entry.regex.test(seg)) ||
      ALIAS_MATCHERS.find((entry) => entry.regex.test(seg)) ||
      null;
  }

  if (matched) {
    const fbCity = String(fallback?.cityName || '').trim();
    const fbDist = String(fallback?.districtName || '').trim();
    const fallbackMatchesDistrict =
      fbDist.toLowerCase() === matched.districtName.toLowerCase() && fbCity.length > 0;

    let cityName = fbCity;
    if (!fallbackMatchesDistrict) {
      if (segments.length >= 2) {
        const prev = segments[segments.length - 2];
        const last = segments[segments.length - 1];
        cityName = prev.toLowerCase() === last.toLowerCase() ? last : `${prev}, ${last}`;
      } else if (segments.length === 1) {
        const only = segments[0];
        cityName =
          only.toLowerCase() === matched.districtName.toLowerCase()
            ? matched.districtName
            : `${only}, ${matched.districtName}`;
      } else {
        cityName = matched.districtName;
      }
    }

    return {
      cityName,
      districtName: matched.districtName,
      provinceName: matched.provinceName,
    };
  }

  return {
    cityName: String(fallback?.cityName || cleanAddress || '').trim(),
    districtName: String(fallback?.districtName || '').trim(),
    provinceName: String(fallback?.provinceName || '').trim(),
  };
}

/**
 * Checks whether a college's resolved location matches a requested Nepal district
 * without allowing stale foreign keys or substring collisions to leak in.
 */
export function matchesNepalDistrict(
  resolved: ResolvedNepalLocation,
  address: string | null | undefined,
  districtFilter: string,
): boolean {
  const target = String(districtFilter || '').toLowerCase().trim();
  if (!target) return true;

  if (resolved.districtName) {
    return resolved.districtName.toLowerCase() === target;
  }

  const hay = `${resolved.cityName} ${address || ''}`.trim();
  if (!hay) return false;
  const aliases =
    NEPAL_DISTRICT_ALIASES[target] ||
    NEPAL_DISTRICT_ALIASES[target.replace(/\s+/g, '_')] ||
    [];
  const terms = [target, ...aliases];
  return terms.some((term) => buildBoundaryRegex(term).test(hay));
}

export function getDistrictsForProvince(
  province?: string,
): { district: string; province: string }[] {
  const needle = String(province || '').toLowerCase().trim();
  const rows: { district: string; province: string }[] = [];

  for (const [provName, dists] of Object.entries(NEPAL_PROVINCE_DISTRICTS)) {
    if (needle && !provName.toLowerCase().includes(needle)) continue;
    for (const d of dists) {
      rows.push({ district: d, province: provName });
    }
  }

  return rows.sort((a, b) => a.district.localeCompare(b.district));
}

