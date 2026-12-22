const API_BASE_URL = 'https://api.vndb.org/kana';

export class VndbApiError extends Error {
  status: number;
  isAuthError: boolean;
  isRateLimited: boolean;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    options?: { isNetworkError?: boolean }
  ) {
    super(message);
    this.name = 'VndbApiError';
    this.status = status;
    this.isAuthError = status === 401;
    this.isRateLimited = status === 429;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

export type VndbEndpoint =
  | 'vn'
  | 'release'
  | 'producer'
  | 'character'
  | 'staff'
  | 'tag'
  | 'trait'
  | 'quote';

interface FetchOptions {
  endpoint: VndbEndpoint;
  filters?: unknown[];
  fields?: string;
  sort?: string;
  reverse?: boolean;
  results?: number;
  page?: number;
  user?: string;
  count?: boolean;
  compact_filters?: boolean;
  normalized_filters?: boolean;
  signal?: AbortSignal;
}

export interface VndbResponse<T> {
  results: T[];
  count?: number;
  more?: boolean;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function requestVndb<T>(
  url: string,
  init: RequestInit,
  options?: { retryOnRateLimit?: boolean }
): Promise<T> {
  const maxAttempts = options?.retryOnRateLimit === false ? 1 : 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      throw new VndbApiError(
        'Unable to reach VNDB. Check your internet connection.',
        0,
        { isNetworkError: true }
      );
    }

    if (response.status === 429 && attempt < maxAttempts - 1) {
      const retryAfterHeader = response.headers.get('Retry-After');
      const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 5000)
          : Math.pow(2, attempt) * 1000;
      await sleep(delayMs, init.signal ?? undefined);
      continue;
    }

    if (!response.ok) {
      let detail = '';
      try {
        detail = await response.text();
      } catch {
        // Ignore response body read error
      }
      const message =
        response.status === 401
          ? 'Invalid or expired VNDB API token.'
          : response.status === 429
          ? 'VNDB rate limit reached. Please wait a moment and try again.'
          : `VNDB API error (${response.status}): ${detail || response.statusText}`;
      throw new VndbApiError(message, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  throw new VndbApiError('VNDB request failed after retries.', 429);
}

export const fetchVndb = async <T>({
  endpoint,
  signal,
  ...body
}: FetchOptions): Promise<VndbResponse<T>> => {
  return requestVndb<VndbResponse<T>>(
    `${API_BASE_URL}/${endpoint}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    },
    { retryOnRateLimit: true }
  );
};

// --- Data Models ---

export interface VNImage {
  id: string;
  url: string;
  thumbnail?: string;
  dims?: [number, number];
  thumbnail_dims?: [number, number];
  sexual: number;
  violence: number;
  votecount?: number;
}

export interface ExtLink {
  url: string;
  label: string;
  name: string;
  id?: string;
}

export interface VNDeveloper {
  id: string;
  name: string;
  original?: string | null;
  type?: 'co' | 'in' | 'ng' | string;
}

export interface VNTagEntry {
  id: string;
  name?: string;
  category?: 'cont' | 'ero' | 'tech' | string;
  rating: number;
  spoiler: 0 | 1 | 2;
  lie?: boolean;
}

export interface VNRelation {
  id: string;
  title: string;
  alttitle?: string | null;
  relation: string;
  relation_official: boolean;
  rating?: number | null;
  released?: string | null;
  image?: VNImage | null;
}

export interface VNStaffEntry {
  id: string;
  name: string;
  original?: string | null;
  role: string;
  note?: string | null;
  eid?: number | null;
}

export interface VNVoiceActor {
  note?: string | null;
  staff: {
    id: string;
    name: string;
    original?: string | null;
  };
  character: {
    id: string;
    name: string;
  };
}

export interface VN {
  id: string;
  title: string;
  alttitle: string | null;
  released?: string | null;
  olang?: string;
  devstatus?: number;
  length?: number | null;
  length_minutes?: number | null;
  length_votes?: number;
  average?: number | null;
  rating: number | null;
  votecount?: number;
  platforms?: string[];
  languages?: string[];
  developers?: VNDeveloper[];
  image: VNImage | null;
  description: string | null;
  tags?: VNTagEntry[];
}

export interface VNDetail extends VN {
  aliases?: string[];
  screenshots?: VNImage[];
  relations?: VNRelation[];
  staff?: VNStaffEntry[];
  va?: VNVoiceActor[];
  extlinks?: ExtLink[];
}

export interface CharacterTrait {
  id: string;
  name: string;
  group_id?: string;
  group_name?: string;
  spoiler: 0 | 1 | 2;
  lie?: boolean;
  sexual?: boolean;
}

export interface CharacterVN {
  id: string;
  title: string;
  alttitle?: string | null;
  role: 'main' | 'primary' | 'side' | 'appears' | string;
  spoiler: number;
  released?: string | null;
  rating?: number | null;
  image?: VNImage | null;
}

export interface Character {
  id: string;
  name: string;
  original: string | null;
  aliases?: string[];
  image: VNImage | null;
  description: string | null;
  blood_type?: string | null;
  height?: number | null;
  weight?: number | null;
  bust?: number | null;
  waist?: number | null;
  hips?: number | null;
  cup?: string | null;
  age?: number | null;
  birthday?: [number, number] | null;
  sex?: [string | null, string | null] | null;
  gender?: [string | null, string | null] | null;
  vns?: CharacterVN[];
  traits?: CharacterTrait[];
}

export interface ReleaseLanguage {
  lang: string;
  mtl: boolean;
  main: boolean;
}

export interface ReleaseProducer {
  id: string;
  name: string;
  developer: boolean;
  publisher: boolean;
}

export interface Release {
  id: string;
  title: string;
  alttitle?: string | null;
  released: string | null;
  languages: ReleaseLanguage[];
  platforms: string[];
  minage?: number | null;
  official?: boolean;
  freeware?: boolean;
  patch?: boolean;
  has_ero?: boolean;
  uncensored?: boolean | null;
  voiced?: number | null;
  engine?: string | null;
  resolution?: string | [number, number] | null;
  notes?: string | null;
  producers?: ReleaseProducer[];
  extlinks?: ExtLink[];
}

export interface Tag {
  id: string;
  name: string;
  category: 'cont' | 'ero' | 'tech' | string;
  vn_count?: number;
}

export interface Quote {
  id: string;
  quote: string;
  score: number;
  vn?: {
    id: string;
    title: string;
  };
  character?: {
    id: string;
    name: string;
  } | null;
}

export interface VndbStats {
  chars: number;
  producers: number;
  releases: number;
  staff: number;
  tags: number;
  traits: number;
  vn: number;
}

export interface AuthInfo {
  id: string;
  username: string;
  permissions: string[];
}

export interface UserInfo {
  id: string;
  username: string;
  lengthvotes?: number;
  lengthvotes_sum?: number;
}

export interface UserLabel {
  id: number;
  label: string;
  private: boolean;
  count?: number;
}

export interface UserListEntry {
  id: string;
  vote: number | null;
  notes?: string | null;
  started?: string | null;
  finished?: string | null;
  added?: number;
  lastmod?: number;
  labels: { id: number; label: string }[];
  vn?: VN;
}

export interface StaffAlias {
  aid: number;
  name: string;
  latin?: string | null;
  ismain: boolean;
}

export interface StaffDetail {
  id: string;
  aid: number;
  ismain: boolean;
  name: string;
  original?: string | null;
  lang?: string | null;
  gender?: 'm' | 'f' | string | null;
  description?: string | null;
  aliases?: StaffAlias[];
  extlinks?: ExtLink[];
}

export interface StaffVNCredit extends VN {
  staff?: {
    id: string;
    role: string;
    note?: string | null;
  }[];
}

// --- Field Presets ---

// Lean card projection (omits bulky description for Search/Profile lists)
const VN_CARD_FIELDS =
  'id, title, alttitle, released, olang, devstatus, length, length_minutes, rating, votecount, platforms, languages, developers{id,name}, image{id,url,thumbnail,dims,sexual,violence}';

// Home discovery projection (includes description for the featured hero spotlight)
const VN_SUMMARY_FIELDS = `${VN_CARD_FIELDS}, length_votes, description`;

const VN_DETAIL_FIELDS =
  'id, title, alttitle, aliases, olang, devstatus, released, languages, platforms, length, length_minutes, length_votes, average, rating, votecount, description, image{id,url,thumbnail,dims,sexual,violence}, developers{id,name,original,type}, extlinks{url,label,name}, relations{id,title,alttitle,relation,relation_official,rating,released,image{id,url,thumbnail,sexual,violence}}, screenshots{id,url,thumbnail,dims,sexual,violence}, staff{id,name,original,role,note}, va{note,staff{id,name,original},character{id,name}}, tags{id,name,category,rating,spoiler,lie}';

// Lean character list projection for search results and VN cast grids
const CHARACTER_LIST_FIELDS =
  'id, name, original, image{id,url,dims,sexual,violence}, vns{id,title,role,spoiler}';

const CHARACTER_DETAIL_FIELDS =
  'id, name, original, aliases, description, image{id,url,dims,sexual,violence}, blood_type, height, weight, bust, waist, hips, cup, age, birthday, sex, gender, vns{id,title,alttitle,role,spoiler,released,rating,image{id,url,thumbnail,sexual,violence}}, traits{id,name,group_id,group_name,spoiler,lie,sexual}';

const RELEASE_FIELDS =
  'id, title, alttitle, released, languages{lang,mtl,main}, platforms, minage, official, freeware, patch, has_ero, uncensored, voiced, engine, resolution, notes, producers{id,name,developer,publisher}, extlinks{url,label,name}';

const STAFF_DETAIL_FIELDS =
  'id, aid, ismain, name, original, lang, gender, description, extlinks{url,label,name}, aliases{aid,name,latin,ismain}';

const STAFF_VN_FIELDS = `${VN_CARD_FIELDS}, staff{id,role,note}`;

const STAFF_CHARACTER_FIELDS =
  'id, name, original, image{id,url,dims,sexual,violence}, vns{id,title,role,rating,spoiler}';

// --- Discovery & Browse Calls ---

export type DiscoverCategory =
  | 'top_rated'
  | 'most_popular'
  | 'new_releases'
  | 'upcoming';

export const fetchVNsByCategory = async (
  category: DiscoverCategory,
  page: number = 1,
  results: number = 20,
  signal?: AbortSignal
) => {
  const fields = page === 1 ? VN_SUMMARY_FIELDS : VN_CARD_FIELDS;

  switch (category) {
    case 'most_popular':
      return fetchVndb<VN>({
        endpoint: 'vn',
        filters: ['id', '>=', 'v1'],
        sort: 'votecount',
        reverse: true,
        results,
        page,
        fields,
        signal,
      });
    case 'new_releases':
      return fetchVndb<VN>({
        endpoint: 'vn',
        filters: [
          'and',
          ['released', '<=', 'today'],
          ['released', '!=', 'TBA'],
          ['votecount', '>=', 5],
        ],
        sort: 'released',
        reverse: true,
        results,
        page,
        fields,
        signal,
      });
    case 'upcoming':
      return fetchVndb<VN>({
        endpoint: 'vn',
        filters: [
          'and',
          ['released', '>', 'today'],
          ['released', '!=', 'TBA'],
        ],
        sort: 'released',
        reverse: false,
        results,
        page,
        fields,
        signal,
      });
    case 'top_rated':
    default:
      return fetchVndb<VN>({
        endpoint: 'vn',
        filters: ['votecount', '>=', 50],
        sort: 'rating',
        reverse: true,
        results,
        page,
        fields,
        signal,
      });
  }
};

export interface AdvancedSearchParams {
  query?: string;
  sort?: 'searchrank' | 'rating' | 'votecount' | 'released' | 'title';
  reverse?: boolean;
  page?: number;
  results?: number;
  platform?: string | null;
  language?: string | null;
  length?: number | null;
  tagId?: string | null;
  includeTagIds?: string[];
  excludeTagIds?: string[];
  minYear?: number | null;
  maxYear?: number | null;
  minRating?: number | null;
  producerId?: string | null;
  devStatus?: number | null;
  signal?: AbortSignal;
}

export const searchVNsAdvanced = async ({
  query,
  sort,
  reverse,
  page = 1,
  results = 20,
  platform,
  language,
  length,
  tagId,
  includeTagIds,
  excludeTagIds,
  minYear,
  maxYear,
  minRating,
  producerId,
  devStatus,
  signal,
}: AdvancedSearchParams) => {
  const predicates: unknown[][] = [];
  const trimmed = query?.trim() || '';

  if (trimmed.length > 0) {
    predicates.push(['search', '=', trimmed]);
  }
  if (platform) {
    predicates.push(['platform', '=', platform]);
  }
  if (language) {
    predicates.push(['lang', '=', language]);
  }
  if (length) {
    predicates.push(['length', '=', length]);
  }

  // Combine legacy single tagId and multi-tag includeTagIds without duplicates
  const allIncludeTags = new Set<string>(includeTagIds ?? []);
  if (tagId) allIncludeTags.add(tagId);
  for (const tid of allIncludeTags) {
    predicates.push(['tag', '=', [tid, 0, 1.0]]);
  }

  for (const tid of excludeTagIds ?? []) {
    if (!allIncludeTags.has(tid)) {
      predicates.push(['tag', '!=', tid]);
    }
  }

  if (typeof minYear === 'number' && Number.isFinite(minYear) && minYear >= 1970) {
    predicates.push(['released', '>=', `${Math.floor(minYear)}-01-01`]);
  }
  if (typeof maxYear === 'number' && Number.isFinite(maxYear) && maxYear >= 1970) {
    predicates.push(['released', '<=', `${Math.floor(maxYear)}-12-31`]);
  }
  if (typeof minRating === 'number' && Number.isFinite(minRating) && minRating >= 1) {
    predicates.push(['rating', '>=', Math.round(minRating * 10)]);
  }

  if (producerId) {
    predicates.push(['developer', '=', ['id', '=', producerId]]);
  }
  if (devStatus !== undefined && devStatus !== null) {
    predicates.push(['devstatus', '=', devStatus]);
  }

  let filters: unknown[] | undefined;
  if (predicates.length === 1) {
    filters = predicates[0];
  } else if (predicates.length > 1) {
    filters = ['and', ...predicates];
  } else {
    filters = ['votecount', '>=', 20];
  }

  const effectiveSort =
    sort && (sort !== 'searchrank' || trimmed.length > 0)
      ? sort
      : trimmed.length > 0
      ? 'searchrank'
      : 'rating';

  const effectiveReverse =
    reverse !== undefined
      ? reverse
      : effectiveSort === 'title'
      ? false
      : true;

  return fetchVndb<VN>({
    endpoint: 'vn',
    filters,
    sort: effectiveSort,
    reverse: effectiveReverse,
    results,
    page,
    fields: VN_CARD_FIELDS,
    signal,
  });
};

export const searchCharacters = async (
  query: string,
  page: number = 1,
  signal?: AbortSignal
) => {
  const trimmed = query.trim();
  return fetchVndb<Character>({
    endpoint: 'character',
    filters: trimmed ? ['search', '=', trimmed] : ['id', '>=', 'c1'],
    sort: trimmed ? 'searchrank' : 'id',
    reverse: trimmed ? true : false,
    results: 24,
    page,
    fields: CHARACTER_LIST_FIELDS,
    signal,
  });
};

export const searchTags = async (query: string, signal?: AbortSignal) => {
  const trimmed = query.trim();
  return fetchVndb<Tag>({
    endpoint: 'tag',
    filters: trimmed ? ['search', '=', trimmed] : ['id', '>=', 'g1'],
    sort: trimmed ? 'searchrank' : 'vn_count',
    reverse: true,
    results: 15,
    fields: 'id, name, category, vn_count',
    signal,
  });
};

// --- Detail Calls ---

export const fetchVNDetails = async (
  vnId: string,
  signal?: AbortSignal
): Promise<VNDetail | null> => {
  const data = await fetchVndb<VNDetail>({
    endpoint: 'vn',
    filters: ['id', '=', vnId],
    results: 1,
    fields: VN_DETAIL_FIELDS,
    signal,
  });
  return data.results[0] || null;
};

export const fetchVNCharacters = async (
  vnId: string,
  page: number = 1,
  signal?: AbortSignal
) => {
  return fetchVndb<Character>({
    endpoint: 'character',
    filters: ['vn', '=', ['id', '=', vnId]],
    results: 40,
    page,
    fields: CHARACTER_LIST_FIELDS,
    signal,
  });
};

export const fetchCharacterDetails = async (
  charId: string,
  signal?: AbortSignal
): Promise<Character | null> => {
  const data = await fetchVndb<Character>({
    endpoint: 'character',
    filters: ['id', '=', charId],
    results: 1,
    fields: CHARACTER_DETAIL_FIELDS,
    signal,
  });
  return data.results[0] || null;
};

export const fetchVNReleases = async (
  vnId: string,
  page: number = 1,
  signal?: AbortSignal
) => {
  return fetchVndb<Release>({
    endpoint: 'release',
    filters: ['vn', '=', ['id', '=', vnId]],
    results: 50,
    page,
    sort: 'released',
    reverse: true,
    fields: RELEASE_FIELDS,
    signal,
  });
};

export const fetchVNQuotes = async (vnId: string, signal?: AbortSignal) => {
  return fetchVndb<Quote>({
    endpoint: 'quote',
    filters: ['vn', '=', ['id', '=', vnId]],
    sort: 'score',
    reverse: true,
    results: 5,
    fields: 'id, quote, score, character{id,name}',
    signal,
  });
};

export const fetchSimilarVNs = async (
  vnId: string,
  tagIds: string[],
  results: number = 10,
  signal?: AbortSignal
): Promise<VN[]> => {
  const uniqueTags = Array.from(new Set(tagIds.filter(Boolean))).slice(0, 3);
  if (uniqueTags.length === 0) return [];

  const predicates: unknown[][] = [
    ['id', '!=', vnId],
    ['votecount', '>=', 20],
    ...uniqueTags.map((tid) => ['tag', '=', [tid, 0, 1.5]]),
  ];

  const data = await fetchVndb<VN>({
    endpoint: 'vn',
    filters: ['and', ...predicates],
    sort: 'rating',
    reverse: true,
    results,
    page: 1,
    fields: VN_CARD_FIELDS,
    signal,
  });

  if (data.results.length >= 4 || uniqueTags.length <= 1) {
    return data.results;
  }

  // Broaden gracefully to the primary tag when multi-tag intersection is sparse
  const fallback = await fetchVndb<VN>({
    endpoint: 'vn',
    filters: [
      'and',
      ['id', '!=', vnId],
      ['votecount', '>=', 20],
      ['tag', '=', [uniqueTags[0], 0, 1.5]],
    ],
    sort: 'rating',
    reverse: true,
    results,
    page: 1,
    fields: VN_CARD_FIELDS,
    signal,
  });
  return fallback.results;
};

export const fetchStaffDetails = async (
  staffId: string,
  signal?: AbortSignal
): Promise<StaffDetail | null> => {
  const mainRes = await fetchVndb<StaffDetail>({
    endpoint: 'staff',
    filters: ['and', ['id', '=', staffId], ['ismain', '=', 1]],
    results: 1,
    fields: STAFF_DETAIL_FIELDS,
    signal,
  });
  if (mainRes.results[0]) return mainRes.results[0];

  // Fallback without ismain filter in case entry has non-standard alias setup
  const fallbackRes = await fetchVndb<StaffDetail>({
    endpoint: 'staff',
    filters: ['id', '=', staffId],
    results: 1,
    fields: STAFF_DETAIL_FIELDS,
    signal,
  });
  return fallbackRes.results[0] || null;
};

export const fetchStaffVNs = async (
  staffId: string,
  page: number = 1,
  results: number = 24,
  signal?: AbortSignal
) => {
  return fetchVndb<StaffVNCredit>({
    endpoint: 'vn',
    filters: ['staff', '=', ['id', '=', staffId]],
    sort: 'rating',
    reverse: true,
    results,
    page,
    fields: STAFF_VN_FIELDS,
    signal,
  });
};

export const fetchStaffVoicedCharacters = async (
  staffId: string,
  page: number = 1,
  results: number = 24,
  signal?: AbortSignal
) => {
  return fetchVndb<Character>({
    endpoint: 'character',
    filters: ['seiyuu', '=', ['id', '=', staffId]],
    sort: 'id',
    reverse: false,
    results,
    page,
    fields: STAFF_CHARACTER_FIELDS,
    signal,
  });
};

export const fetchRandomQuote = async (
  signal?: AbortSignal
): Promise<Quote | null> => {
  const data = await fetchVndb<Quote>({
    endpoint: 'quote',
    filters: ['random', '=', 1],
    results: 1,
    fields: 'id, quote, score, vn{id,title}, character{id,name}',
    signal,
  });
  return data.results[0] || null;
};

export const fetchVndbStats = async (
  signal?: AbortSignal
): Promise<VndbStats> => {
  return requestVndb<VndbStats>(
    `${API_BASE_URL}/stats`,
    { method: 'GET', signal },
    { retryOnRateLimit: true }
  );
};

// --- Authenticated User & List Calls ---

export const fetchAuthInfo = async (
  token: string,
  signal?: AbortSignal
): Promise<AuthInfo> => {
  return requestVndb<AuthInfo>(
    `${API_BASE_URL}/authinfo`,
    {
      method: 'GET',
      headers: {
        Authorization: `Token ${token.trim()}`,
      },
      signal,
    },
    { retryOnRateLimit: true }
  );
};

export const fetchUserInfo = async (
  userId: string,
  signal?: AbortSignal
): Promise<UserInfo | null> => {
  const data = await requestVndb<Record<string, UserInfo | null>>(
    `${API_BASE_URL}/user?q=${encodeURIComponent(userId)}&fields=lengthvotes,lengthvotes_sum`,
    { method: 'GET', signal },
    { retryOnRateLimit: true }
  );
  return data[userId] || null;
};

export const fetchUserLabels = async (
  token: string,
  userId: string,
  signal?: AbortSignal
): Promise<UserLabel[]> => {
  const data = await requestVndb<{ labels?: UserLabel[] }>(
    `${API_BASE_URL}/ulist_labels?user=${encodeURIComponent(userId)}&fields=count`,
    {
      method: 'GET',
      headers: {
        Authorization: `Token ${token.trim()}`,
      },
      signal,
    },
    { retryOnRateLimit: true }
  );
  return data.labels || [];
};

export interface FetchUserListOptions {
  page?: number;
  results?: number;
  labelId?: number | null;
  sort?: 'lastmod' | 'vote' | 'rating' | 'title' | 'released' | 'added';
  reverse?: boolean;
  signal?: AbortSignal;
}

export const fetchUserList = async (
  token: string,
  userId: string,
  options: FetchUserListOptions = {}
): Promise<VndbResponse<UserListEntry>> => {
  const {
    page = 1,
    results = 30,
    labelId = null,
    sort = 'lastmod',
    reverse = sort !== 'title',
    signal,
  } = options;

  const body: Record<string, unknown> = {
    user: userId,
    results,
    page,
    sort,
    reverse,
    fields: `id, vote, notes, started, finished, added, lastmod, labels{id,label}, vn{${VN_CARD_FIELDS}}`,
  };

  if (labelId !== null) {
    body.filters = ['label', '=', labelId];
  }

  return requestVndb<VndbResponse<UserListEntry>>(
    `${API_BASE_URL}/ulist`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${token.trim()}`,
      },
      body: JSON.stringify(body),
      signal,
    },
    { retryOnRateLimit: true }
  );
};

export const fetchUserListEntry = async (
  token: string,
  userId: string,
  vnId: string,
  signal?: AbortSignal
): Promise<VndbResponse<UserListEntry>> => {
  return requestVndb<VndbResponse<UserListEntry>>(
    `${API_BASE_URL}/ulist`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${token.trim()}`,
      },
      body: JSON.stringify({
        user: userId,
        filters: ['vn', '=', ['id', '=', vnId]],
        results: 1,
        fields: 'id, vote, notes, started, finished, labels{id,label}',
      }),
      signal,
    },
    { retryOnRateLimit: true }
  );
};

export const updateUserList = async (
  token: string,
  vnId: string,
  options: {
    labels_set?: number[];
    labels_unset?: number[];
    vote?: number | null;
    notes?: string | null;
    started?: string | null;
    finished?: string | null;
  }
): Promise<boolean> => {
  await requestVndb<void>(
    `${API_BASE_URL}/ulist/${vnId}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${token.trim()}`,
      },
      body: JSON.stringify(options),
    },
    { retryOnRateLimit: false }
  );
  return true;
};

export const deleteUserListEntry = async (
  token: string,
  vnId: string
): Promise<boolean> => {
  await requestVndb<void>(
    `${API_BASE_URL}/ulist/${vnId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Token ${token.trim()}`,
      },
    },
    { retryOnRateLimit: false }
  );
  return true;
};
