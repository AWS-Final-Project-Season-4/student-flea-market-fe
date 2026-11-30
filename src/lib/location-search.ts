export interface MeetupPlaceSuggestion {
  id: string;
  title: string;
  address: string;
  wardNote?: string;
  lat?: number;
  lon?: number;
  source: 'preset' | 'osm' | 'photon';
}

export interface ParsedMeetupMessage {
  title: string;
  address: string;
  note?: string;
  mapsUrl: string;
}

interface PresetPlaceEntry {
  id: string;
  title: string;
  address: string;
  wardNote?: string;
  lat: number;
  lon: number;
  aliases: string[];
}

export const POPULAR_MEETUP_PLACES: PresetPlaceEntry[] = [
  {
    id: 'preset-vinhomes-grand-park',
    title: 'Vinhomes Grand Park',
    address: 'Đường Nguyễn Xiển & Phước Thiện, Phường Long Bình, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Long Bình (sáp nhập từ P. Long Thạnh Mỹ & Long Bình cũ)',
    lat: 10.8424,
    lon: 106.8434,
    aliases: [
      'vinhomes grand park',
      'vinhomes grandpark',
      'grand park',
      'grandpark',
      'vhgp',
      'vinhomes q9',
      'vinhomes quan 9',
      'vinhomes thu duc',
      'nguyen xien',
    ],
  },
  {
    id: 'preset-vincom-grand-park',
    title: 'Vincom Mega Mall Grand Park',
    address: '88 Phước Thiện, Vinhomes Grand Park, Phường Long Bình, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Long Bình (khu vực Long Thạnh Mỹ cũ)',
    lat: 10.8436,
    lon: 106.8407,
    aliases: ['vincom grand park', 'vincom mega mall grand park', 'vincom vinhomes', 'vincom q9'],
  },
  {
    id: 'preset-fptu-hcm',
    title: 'Trường Đại học FPT TP.HCM',
    address: 'Lô E2a-7, Đường D1, Khu Công nghệ cao, Phường Tăng Nhơn Phú, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Tăng Nhơn Phú (khu vực Long Thạnh Mỹ / CNC cũ)',
    lat: 10.8411,
    lon: 106.8099,
    aliases: [
      'dai hoc fpt',
      'dh fpt',
      'fpt university',
      'fptu',
      'fpt hcm',
      'fpt tphcm',
      'fpt khu cong nghe cao',
      'khu cnc',
    ],
  },
  {
    id: 'preset-fptu-hanoi',
    title: 'Trường Đại học FPT Hà Nội (Hòa Lạc)',
    address: 'Khu Công nghệ cao Hòa Lạc, Km29 Đại lộ Thăng Long, Xã Hòa Lạc, Thành phố Hà Nội',
    wardNote: 'Xã Hòa Lạc (huyện Thạch Thất cũ)',
    lat: 21.0133,
    lon: 105.5271,
    aliases: ['fpt ha noi', 'dai hoc fpt ha noi', 'fpt hoa lac', 'fptu hn'],
  },
  {
    id: 'preset-ktx-khu-a',
    title: 'KTX Khu A ĐHQG TP.HCM',
    address: 'Đường Tạ Quang Bửu, Khu đô thị ĐHQG, Phường Đông Hòa, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Đông Hòa (sáp nhập từ Dĩ An, Bình Dương cũ vào TP.HCM)',
    lat: 10.8781,
    lon: 106.8062,
    aliases: ['ktx khu a', 'ky tuc xa khu a', 'khu a dhqg', 'lang dai hoc', 'lang dh'],
  },
  {
    id: 'preset-ktx-khu-b',
    title: 'KTX Khu B ĐHQG TP.HCM',
    address: 'Đường Mạc Đĩnh Chi, Khu đô thị ĐHQG, Phường Đông Hòa, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Đông Hòa (khu vực Dĩ An cũ, trực thuộc TP.HCM)',
    lat: 10.8824,
    lon: 106.7824,
    aliases: ['ktx khu b', 'ky tuc xa khu b', 'khu b dhqg', 'lang dai hoc'],
  },
  {
    id: 'preset-nvh-sinh-vien',
    title: 'Nhà văn hóa Sinh viên TP.HCM (Làng ĐH)',
    address: 'Lưu Hữu Phước, Khu đô thị ĐHQG, Phường Đông Hòa, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Đông Hòa, TP.HCM',
    lat: 10.8753,
    lon: 106.8007,
    aliases: ['nha van hoa sinh vien', 'nvhsv', 'nha van hoa sv', 'lang dai hoc'],
  },
  {
    id: 'preset-uit',
    title: 'Trường Đại học Công nghệ Thông tin (UIT)',
    address: 'Khu phố 6, Khu đô thị ĐHQG, Phường Linh Xuân, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Linh Xuân (sáp nhập từ P. Linh Trung & Linh Xuân cũ)',
    lat: 10.8700,
    lon: 106.8031,
    aliases: ['uit', 'dai hoc cong nghe thong tin', 'dh cntt', 'linh trung'],
  },
  {
    id: 'preset-hcmute',
    title: 'Trường Đại học Sư phạm Kỹ thuật TP.HCM (HCMUTE)',
    address: 'Số 1 Võ Văn Ngân, Phường Thủ Đức, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Thủ Đức (sáp nhập từ P. Linh Chiểu, Bình Thọ cũ)',
    lat: 10.8507,
    lon: 106.7719,
    aliases: ['su pham ky thuat', 'spkt', 'hcmute', 'vo van ngan'],
  },
  {
    id: 'preset-uel',
    title: 'Trường Đại học Kinh tế - Luật (UEL)',
    address: '669 Quốc lộ 1A, Phường Linh Xuân, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Linh Xuân (sáp nhập từ P. Linh Xuân & Linh Trung cũ)',
    lat: 10.8706,
    lon: 106.7782,
    aliases: ['uel', 'kinh te luat', 'dai hoc kinh te luat'],
  },
  {
    id: 'preset-gigamall',
    title: 'TTTM Gigamall Thủ Đức',
    address: '240-242 Phạm Văn Đồng, Phường Hiệp Bình, Thành phố Hồ Chí Minh',
    wardNote: 'Phường Hiệp Bình (sáp nhập từ P. Hiệp Bình Chánh cũ)',
    lat: 10.8278,
    lon: 106.7215,
    aliases: ['gigamall', 'pham van dong', 'hiep binh chanh'],
  },
];

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
}

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
}

export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandSearchQuery(raw: string): string {
  return raw
    .replace(/([a-z\u00C0-\u024F])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchPresetPlaces(rawQuery: string): MeetupPlaceSuggestion[] {
  const norm = normalizeVietnameseText(rawQuery);
  if (!norm) return [];

  const tokens = norm.split(' ').filter((t) => t.length > 0);
  return POPULAR_MEETUP_PLACES.filter((entry) => {
    const haystack = [entry.title, entry.address, entry.wardNote ?? '', ...entry.aliases]
      .map(normalizeVietnameseText)
      .join(' ');

    if (haystack.includes(norm)) return true;
    return tokens.every((tok) => haystack.includes(tok));
  }).map((entry) => ({
    id: entry.id,
    title: entry.title,
    address: entry.address,
    wardNote: entry.wardNote,
    lat: entry.lat,
    lon: entry.lon,
    source: 'preset' as const,
  }));
}

function formatPhotonLabel(f: PhotonFeature): MeetupPlaceSuggestion | null {
  const p = f.properties;
  const parts = [
    ...new Set(
      [
        p.name,
        [p.housenumber, p.street].filter(Boolean).join(' '),
        p.district,
        p.city,
        p.state,
        p.country,
      ].filter(Boolean)
    ),
  ];
  const full = parts.join(', ').slice(0, 200);
  if (full.length < 6) return null;

  const title = (p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || full.split(',')[0]).trim();
  const [lon, lat] = f.geometry.coordinates;

  return {
    id: `photon-${lat.toFixed(5)}-${lon.toFixed(5)}-${title}`,
    title,
    address: full,
    lat,
    lon,
    source: 'photon',
  };
}

async function fetchNominatimPlaces(
  query: string,
  signal?: AbortSignal
): Promise<MeetupPlaceSuggestion[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('countrycodes', 'vn');
  url.searchParams.set('limit', '5');
  url.searchParams.set('accept-language', 'vi');

  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as NominatimItem[];

  return (data ?? []).map((item) => {
    const title = (item.name || item.display_name.split(',')[0] || query).trim();
    return {
      id: `osm-${item.place_id}`,
      title,
      address: item.display_name.slice(0, 220),
      lat: Number.parseFloat(item.lat),
      lon: Number.parseFloat(item.lon),
      source: 'osm' as const,
    };
  });
}

async function fetchPhotonPlaces(
  query: string,
  signal?: AbortSignal
): Promise<MeetupPlaceSuggestion[]> {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '5');
  url.searchParams.set('lat', '10.8231');
  url.searchParams.set('lon', '106.6297');
  // Photon has no Vietnamese; without this it follows Accept-Language (e.g. fr -> "Hồ Chí Minh-Ville").
  url.searchParams.set('lang', 'default');

  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: PhotonFeature[] };

  return (data.features ?? [])
    .map(formatPhotonLabel)
    .filter((item): item is MeetupPlaceSuggestion => item !== null);
}

/**
 * Smart meetup place search:
 * 1) Curated campus/landmark matches with updated 2025 post-merger wards (instant)
 * 2) OpenStreetMap Nominatim + Photon live geocoding for POIs & street addresses
 */
export async function searchMeetupPlaces(
  query: string,
  signal?: AbortSignal
): Promise<MeetupPlaceSuggestion[]> {
  const expanded = expandSearchQuery(query);
  if (expanded.length < 2) return [];

  const presetHits = matchPresetPlaces(expanded);
  if (expanded.length < 3) {
    return presetHits.slice(0, 6);
  }

  const [osmRes, photonRes] = await Promise.allSettled([
    fetchNominatimPlaces(expanded, signal),
    fetchPhotonPlaces(expanded, signal),
  ]);

  if (signal?.aborted) return presetHits;

  const liveHits: MeetupPlaceSuggestion[] = [
    ...(osmRes.status === 'fulfilled' ? osmRes.value : []),
    ...(photonRes.status === 'fulfilled' ? photonRes.value : []),
  ];

  const merged: MeetupPlaceSuggestion[] = [...presetHits];
  const seenKeys = new Set(presetHits.map((p) => normalizeVietnameseText(p.title)));

  for (const item of liveHits) {
    const key = normalizeVietnameseText(item.address);
    const titleKey = normalizeVietnameseText(item.title);
    if (seenKeys.has(key) || (item.source !== 'preset' && seenKeys.has(titleKey))) {
      continue;
    }
    seenKeys.add(key);
    merged.push(item);
    if (merged.length >= 8) break;
  }

  return merged;
}

/**
 * Backwards-compatible string suggestions used by Post Item & Transaction modals.
 */
export async function searchPhotonAddresses(
  query: string,
  signal?: AbortSignal
): Promise<string[]> {
  const places = await searchMeetupPlaces(query, signal);
  return [
    ...new Set(
      places.map((p) =>
        p.source === 'preset' ? `${p.title} — ${p.address}` : p.address
      )
    ),
  ].slice(0, 6);
}

export function buildGoogleMapsUrl(place: Pick<MeetupPlaceSuggestion, 'title' | 'address' | 'lat' | 'lon'>): string {
  if (
    typeof place.lat === 'number' &&
    typeof place.lon === 'number' &&
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lon)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${place.title} ${place.address}`
  )}`;
}

const MEETUP_PREFIX = '📍 Hẹn gặp tại: ';

export function formatMeetupMessage(
  place: Pick<MeetupPlaceSuggestion, 'title' | 'address' | 'lat' | 'lon'>,
  note?: string
): string {
  const lines = [
    `${MEETUP_PREFIX}${place.title.trim()}`,
    `🏠 ${place.address.trim()}`,
  ];
  const cleanNote = note?.trim();
  if (cleanNote) {
    lines.push(`📝 Ghi chú: ${cleanNote}`);
  }
  lines.push(`🗺️ ${buildGoogleMapsUrl(place)}`);
  return lines.join('\n').slice(0, 990);
}

export function parseMeetupMessage(content: string | null | undefined): ParsedMeetupMessage | null {
  if (!content || !content.startsWith(MEETUP_PREFIX)) return null;

  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return null;
  const title = lines[0].slice(MEETUP_PREFIX.length).trim();
  const addressLine = lines.find((l) => l.startsWith('🏠 '));
  if (!title || !addressLine) return null;

  const address = addressLine.slice(2).trim();
  const noteLine = lines.find((l) => l.startsWith('📝 Ghi chú: '));
  const mapLine = lines.find((l) => l.startsWith('🗺️ http'));

  return {
    title,
    address,
    note: noteLine ? noteLine.slice('📝 Ghi chú: '.length).trim() : undefined,
    mapsUrl:
      mapLine
        ? mapLine.slice(3).trim()
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${title} ${address}`)}`,
  };
}
