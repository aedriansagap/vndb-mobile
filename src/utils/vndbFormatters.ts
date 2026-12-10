import { colors } from '../theme/colors';

const LANGUAGE_MAP: Record<string, string> = {
  ar: 'Arabic',
  eu: 'Basque',
  be: 'Belarusian',
  bg: 'Bulgarian',
  bs: 'Bosnian',
  ca: 'Catalan',
  zh: 'Chinese',
  'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)',
  hr: 'Croatian',
  cs: 'Czech',
  da: 'Danish',
  nl: 'Dutch',
  en: 'English',
  eo: 'Esperanto',
  et: 'Estonian',
  fi: 'Finnish',
  fr: 'French',
  gl: 'Galician',
  de: 'German',
  el: 'Greek',
  he: 'Hebrew',
  hi: 'Hindi',
  hu: 'Hungarian',
  ga: 'Irish',
  id: 'Indonesian',
  it: 'Italian',
  ja: 'Japanese',
  kk: 'Kazakh',
  ko: 'Korean',
  la: 'Latin',
  lv: 'Latvian',
  lt: 'Lithuanian',
  mk: 'Macedonian',
  ms: 'Malay',
  ne: 'Nepali',
  no: 'Norwegian',
  fa: 'Persian',
  pl: 'Polish',
  'pt-br': 'Portuguese (BR)',
  'pt-pt': 'Portuguese (PT)',
  ro: 'Romanian',
  ru: 'Russian',
  sr: 'Serbian',
  sk: 'Slovak',
  sl: 'Slovene',
  es: 'Spanish',
  sv: 'Swedish',
  ta: 'Tagalog',
  th: 'Thai',
  tr: 'Turkish',
  uk: 'Ukrainian',
  ur: 'Urdu',
  vi: 'Vietnamese',
};

const PLATFORM_MAP: Record<string, string> = {
  win: 'Windows',
  lin: 'Linux',
  mac: 'macOS',
  web: 'Web',
  ios: 'iOS',
  and: 'Android',
  swi: 'Switch',
  sw2: 'Switch 2',
  ps1: 'PS1',
  ps2: 'PS2',
  ps3: 'PS3',
  ps4: 'PS4',
  ps5: 'PS5',
  psp: 'PSP',
  psv: 'PS Vita',
  nds: 'Nintendo DS',
  n3d: '3DS',
  wii: 'Wii',
  wiu: 'Wii U',
  gba: 'GBA',
  gbc: 'GBC',
  nes: 'Famicom',
  sfc: 'Super Famicom',
  drc: 'Dreamcast',
  sat: 'Saturn',
  smd: 'Mega Drive',
  scd: 'Mega-CD',
  xb1: 'Xbox',
  xb3: 'Xbox 360',
  xbo: 'Xbox One',
  xxs: 'Xbox X/S',
  dos: 'DOS',
  p88: 'PC-88',
  p98: 'PC-98',
  pce: 'PC Engine',
  pcf: 'PC-FX',
  fmt: 'FM Towns',
  msx: 'MSX',
  x68: 'X68000',
  dvd: 'DVD Player',
  bdp: 'Blu-ray',
  vnd: 'VNDS',
  mob: 'Mobile',
  oth: 'Other',
};

const STAFF_ROLE_MAP: Record<string, string> = {
  director: 'Director',
  scenario: 'Scenario',
  chardesign: 'Character Design',
  art: 'Artist',
  music: 'Composer',
  songs: 'Vocals',
  translator: 'Translator',
  editor: 'Editor',
  qa: 'Quality Assurance',
  staff: 'Staff',
};

const STAFF_ROLE_ORDER: Record<string, number> = {
  director: 1,
  scenario: 2,
  chardesign: 3,
  art: 4,
  music: 5,
  songs: 6,
  translator: 7,
  editor: 8,
  qa: 9,
  staff: 10,
};

const RELATION_MAP: Record<string, string> = {
  seq: 'Sequel',
  preq: 'Prequel',
  fan: 'Fandisc',
  side: 'Side Story',
  par: 'Parent Story',
  alt: 'Alternative Version',
  set: 'Same Setting',
  char: 'Shares Characters',
  ser: 'Same Series',
  orig: 'Original Game',
};

const LENGTH_MAP: Record<number, { label: string; short: string; range: string }> = {
  1: { label: 'Very Short', short: '<2h', range: '< 2 hours' },
  2: { label: 'Short', short: '2-10h', range: '2 - 10 hours' },
  3: { label: 'Medium', short: '10-30h', range: '10 - 30 hours' },
  4: { label: 'Long', short: '30-50h', range: '30 - 50 hours' },
  5: { label: 'Very Long', short: '>50h', range: '> 50 hours' },
};

const DEV_STATUS_MAP: Record<number, { label: string; color: string }> = {
  0: { label: 'Finished', color: colors.success },
  1: { label: 'In Development', color: colors.warning },
  2: { label: 'Cancelled', color: colors.error },
};

const VOICED_MAP: Record<number, string> = {
  1: 'Not Voiced',
  2: 'Ero Only Voiced',
  3: 'Partially Voiced',
  4: 'Fully Voiced',
};

const CHAR_ROLE_MAP: Record<string, { label: string; order: number }> = {
  main: { label: 'Protagonist', order: 1 },
  primary: { label: 'Main Cast', order: 2 },
  side: { label: 'Side Character', order: 3 },
  appears: { label: 'Cameo', order: 4 },
};

const PRODUCER_TYPE_MAP: Record<string, string> = {
  co: 'Company',
  in: 'Individual',
  ng: 'Amateur Group',
};

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const formatLanguage = (code: string): string =>
  LANGUAGE_MAP[code] || code.toUpperCase();

export const formatPlatform = (code: string): string =>
  PLATFORM_MAP[code] || code.toUpperCase();

export const formatStaffRole = (role: string): string =>
  STAFF_ROLE_MAP[role] || role;

export const getStaffRoleOrder = (role: string): number =>
  STAFF_ROLE_ORDER[role] ?? 99;

export const formatRelation = (relation: string): string =>
  RELATION_MAP[relation] || relation;

export const formatDevStatus = (status?: number | null) =>
  status !== undefined && status !== null && DEV_STATUS_MAP[status]
    ? DEV_STATUS_MAP[status]
    : null;

export const formatVoiced = (voiced?: number | null): string | null =>
  voiced && VOICED_MAP[voiced] ? VOICED_MAP[voiced] : null;

export const formatCharacterRole = (role?: string | null) =>
  role && CHAR_ROLE_MAP[role]
    ? CHAR_ROLE_MAP[role]
    : { label: role || 'Character', order: 99 };

export const formatProducerType = (type?: string | null): string | null =>
  type && PRODUCER_TYPE_MAP[type] ? PRODUCER_TYPE_MAP[type] : null;

export const formatMinutes = (minutes?: number | null): string | null => {
  if (!minutes || minutes <= 0) return null;
  const totalMinutes = Math.round(minutes);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

export const formatLengthSummary = (
  length?: number | null,
  lengthMinutes?: number | null
): { primary: string; secondary: string | null } => {
  const formattedMins = formatMinutes(lengthMinutes);
  const tier = length && LENGTH_MAP[length] ? LENGTH_MAP[length] : null;

  if (formattedMins && tier) {
    return { primary: formattedMins, secondary: tier.label };
  }
  if (formattedMins) {
    return { primary: formattedMins, secondary: null };
  }
  if (tier) {
    return { primary: tier.label, secondary: tier.range };
  }
  return { primary: 'Unknown', secondary: null };
};

export const formatLengthBadge = (
  length?: number | null,
  lengthMinutes?: number | null
): string | null => {
  if (lengthMinutes && lengthMinutes > 0) {
    const hours = Math.round(lengthMinutes / 60);
    return hours >= 1 ? `~${hours}h` : `${lengthMinutes}m`;
  }
  if (length && LENGTH_MAP[length]) {
    return LENGTH_MAP[length].short;
  }
  return null;
};

export const formatReleaseDate = (released?: string | null): string => {
  if (!released) return 'Unknown';
  if (released === 'TBA') return 'TBA';

  const parts = released.split('-');
  const year = parts[0];
  if (parts.length === 1) return year;

  const monthIdx = parseInt(parts[1], 10) - 1;
  const month = MONTHS[monthIdx];
  if (!month) return released;

  if (parts.length === 2) return `${month} ${year}`;

  const day = parseInt(parts[2], 10);
  if (Number.isNaN(day)) return `${month} ${year}`;
  return `${month} ${day}, ${year}`;
};

export const formatReleaseYear = (released?: string | null): string | null => {
  if (!released) return null;
  if (released === 'TBA') return 'TBA';
  const year = released.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : null;
};

export const formatCompactNumber = (num?: number | null): string => {
  if (num === undefined || num === null) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return String(num);
};

export const formatRating = (rating?: number | null): string | null => {
  if (rating === undefined || rating === null) return null;
  return (rating / 10).toFixed(2);
};

export const formatRatingShort = (rating?: number | null): string | null => {
  if (rating === undefined || rating === null) return null;
  return (rating / 10).toFixed(1);
};

export const formatBirthday = (birthday?: [number, number] | null): string | null => {
  if (!birthday || birthday.length < 2) return null;
  const [month, day] = birthday;
  const monthName = MONTHS_FULL[month - 1];
  if (!monthName) return null;
  return day > 0 ? `${monthName} ${day}` : monthName;
};

export const formatBloodType = (bloodType?: string | null): string | null => {
  if (!bloodType) return null;
  return bloodType.toUpperCase();
};

export const formatSex = (sex?: [string | null, string | null] | null, includeSpoiler = false): string | null => {
  if (!sex) return null;
  const map: Record<string, string> = {
    m: 'Male',
    f: 'Female',
    b: 'Both',
    n: 'Sexless',
  };
  const apparent = sex[0] ? map[sex[0]] || sex[0] : null;
  const real = sex[1] ? map[sex[1]] || sex[1] : null;
  if (includeSpoiler && real && real !== apparent) {
    return apparent ? `${apparent} (Real: ${real})` : real;
  }
  return apparent;
};

export const formatGender = (gender?: [string | null, string | null] | null, includeSpoiler = false): string | null => {
  if (!gender) return null;
  const map: Record<string, string> = {
    m: 'Male',
    f: 'Female',
    o: 'Non-binary',
    a: 'Ambiguous',
  };
  const apparent = gender[0] ? map[gender[0]] || gender[0] : null;
  const real = gender[1] ? map[gender[1]] || gender[1] : null;
  if (includeSpoiler && real && real !== apparent) {
    return apparent ? `${apparent} (Actual: ${real})` : real;
  }
  return apparent;
};

export const formatMeasurements = (
  bust?: number | null,
  waist?: number | null,
  hips?: number | null,
  cup?: string | null
): string | null => {
  if (!bust && !waist && !hips && !cup) return null;
  const parts: string[] = [];
  if (bust) parts.push(`B${bust}`);
  if (waist) parts.push(`W${waist}`);
  if (hips) parts.push(`H${hips}`);
  const main = parts.join(' / ');
  if (cup) {
    return main ? `${main} (${cup})` : `${cup} cup`;
  }
  return main || null;
};

export const formatResolution = (resolution?: string | [number, number] | null): string | null => {
  if (!resolution) return null;
  if (Array.isArray(resolution) && resolution.length === 2) {
    return `${resolution[0]}×${resolution[1]}`;
  }
  if (typeof resolution === 'string') {
    return resolution === 'non-standard' ? 'Non-standard' : resolution;
  }
  return null;
};

export const formatTagCategory = (category?: string): { label: string; color: string } => {
  switch (category) {
    case 'cont':
      return { label: 'Content', color: colors.secondary };
    case 'tech':
      return { label: 'Technical', color: colors.accent };
    case 'ero':
      return { label: 'Sexual', color: colors.primary };
    default:
      return { label: 'Tag', color: colors.textMuted };
  }
};

export const FILTER_PLATFORMS = [
  { id: 'win', label: 'Windows' },
  { id: 'swi', label: 'Switch' },
  { id: 'ps4', label: 'PS4' },
  { id: 'ps5', label: 'PS5' },
  { id: 'psv', label: 'PS Vita' },
  { id: 'and', label: 'Android' },
  { id: 'ios', label: 'iOS' },
  { id: 'mac', label: 'macOS' },
  { id: 'lin', label: 'Linux' },
  { id: 'web', label: 'Web' },
] as const;

export const FILTER_LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'ja', label: 'Japanese' },
  { id: 'zh-Hans', label: 'Chinese (S)' },
  { id: 'zh-Hant', label: 'Chinese (T)' },
  { id: 'ko', label: 'Korean' },
  { id: 'es', label: 'Spanish' },
  { id: 'ru', label: 'Russian' },
  { id: 'fr', label: 'French' },
  { id: 'de', label: 'German' },
  { id: 'pt-br', label: 'Portuguese' },
] as const;

export const FILTER_LENGTHS = [
  { id: 1, label: 'Very Short', sub: '< 2h' },
  { id: 2, label: 'Short', sub: '2–10h' },
  { id: 3, label: 'Medium', sub: '10–30h' },
  { id: 4, label: 'Long', sub: '30–50h' },
  { id: 5, label: 'Very Long', sub: '> 50h' },
] as const;
