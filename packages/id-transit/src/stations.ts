import type { OperatorId, OperatorInfo, Station } from './types.js';

export const OPERATORS: Record<OperatorId, OperatorInfo> = {
  basoetta: {
    id: 'basoetta',
    name: 'KA Bandara Soekarno-Hatta (Commuter Line Basoetta)',
    region: 'Jakarta / Jabodetabek (CGK)',
    dataKind: 'live_availability',
    bookingUrl: 'https://airport-train.kci.id/',
    sourceUrl: 'https://airport-train.kci.id/train-schedule',
    notes: 'Live departures, exact fares, and real-time seat availability from PT KCI.',
  },
  yia: {
    id: 'yia',
    name: 'KA Bandara Yogyakarta (YIA)',
    region: 'Yogyakarta (YIA)',
    dataKind: 'live_availability',
    bookingUrl: 'https://airport-train.kci.id/',
    sourceUrl: 'https://airport-train.kci.id/train-schedule',
    notes: 'Live departures, exact fares, and real-time seat availability from PT KCI.',
  },
  kualanamu: {
    id: 'kualanamu',
    name: 'KA Bandara Kualanamu / Srilelawangsa (Railink)',
    region: 'Medan / North Sumatra (KNO)',
    dataKind: 'live_availability',
    bookingUrl: 'https://reservation.railink.co.id/',
    sourceUrl:
      'https://reservationsvc.railink.co.id/api/service/artsmidapp/middleware/schedule/arts_getschedule_ibook_queue',
    notes: 'Live departures, exact fares, and real-time seat availability from PT Railink.',
  },
  whoosh: {
    id: 'whoosh',
    name: 'Whoosh High-Speed Railway (KCIC)',
    region: 'Jakarta – Bandung',
    dataKind: 'live_availability',
    bookingUrl: 'https://ticket.kcic.co.id/webTrade/#/home/index',
    sourceUrl: 'https://ticket.kcic.co.id/ticket/ticketCache/query',
    notes: 'Live departures, dynamic pricing per seat class, and seat availability from PT KCIC.',
  },
  mrtj: {
    id: 'mrtj',
    name: 'MRT Jakarta (North–South Line)',
    region: 'Jakarta',
    dataKind: 'official_timetable',
    bookingUrl: 'https://jakartamrt.co.id/id/jadwal-keberangkatan',
    sourceUrl: 'https://beweb-dev.jakartamrt.co.id/middleware/api/datum',
    notes: 'Official weekday/weekend departure timetable across all 13 North–South stations.',
  },
  lrtj: {
    id: 'lrtj',
    name: 'LRT Jakarta',
    region: 'Jakarta',
    dataKind: 'official_headway',
    bookingUrl: 'https://www.lrtjakarta.co.id/jadwal.html',
    sourceUrl: 'https://www.lrtjakarta.co.id/jadwal.html',
    notes:
      'Live station-to-station fare and travel duration from LRT Jakarta (10-min headway, 05:30–23:00 WIB).',
  },
  lrt_jabodebek: {
    id: 'lrt_jabodebek',
    name: 'LRT Jabodebek (Bekasi & Cibubur Lines)',
    region: 'Jakarta / Bekasi / Depok',
    dataKind: 'gtfs_schedule',
    bookingUrl: 'https://www.kai.id/',
    sourceUrl: 'https://files.mobilitydatabase.org/mdb-3693/latest.zip',
    notes:
      'LRT Jabodebek data: ModaHub by PetakPeta (modahub.petakpeta.com) and © OpenStreetMap contributors, ODbL 1.0.',
  },
  krl_jabodetabek: {
    id: 'krl_jabodetabek',
    name: 'KRL Commuter Line Jabodetabek (Bogor, Cikarang, Rangkasbitung, Tangerang, Tanjung Priok, Nambo)',
    region: 'Jakarta / Jabodetabek',
    dataKind: 'gtfs_schedule',
    bookingUrl: 'https://commuterline.id/',
    sourceUrl: 'https://modahub.petakpeta.com/gtfs/krl-jabodetabek.zip',
    notes:
      'GAPEKA 2026 schedule across all 6 Jabodetabek KRL lines. Data: ModaHub by PetakPeta (modahub.petakpeta.com) and © OpenStreetMap contributors, ODbL 1.0.',
  },
  lrt_palembang: {
    id: 'lrt_palembang',
    name: 'LRT Sumatera Selatan (Palembang Airport – DJKA)',
    region: 'Palembang / South Sumatra (PLM)',
    dataKind: 'gtfs_schedule',
    bookingUrl: 'https://lrtsumsel.com/',
    sourceUrl: 'https://files.mobilitydatabase.org/mdb-3642/latest.zip',
    notes:
      '13 stations (DJKA to Bandara SMB II, Rp5.000 city / Rp10.000 airport). Data: ModaHub by PetakPeta (modahub.petakpeta.com) and © OpenStreetMap contributors, ODbL 1.0.',
  },
};

export const LRT_PALEMBANG_ALIASES: Record<string, string[]> = {
  bandara: ['plm', 'smb ii', 'sultan mahmud badaruddin', 'airport', 'bandara palembang'],
  ampera: ['jembatan ampera', 'palembang'],
  jakabaring: ['jsc', 'jakabaring sport city'],
};

export const KRL_STATION_ALIASES: Record<string, string[]> = {
  manggarai: ['mri'],
  'jakarta kota': ['jakk', 'kota', 'beos'],
  sudirman: ['sud', 'dukuh atas'],
  'bni city': ['sudb', 'dukuh atas'],
  'tanah abang': ['thb'],
  bogor: ['boo'],
  bekasi: ['bks'],
  cikarang: ['ckr'],
  rangkasbitung: ['rk', 'rangkas'],
  tangerang: ['tng'],
  'tanjung priok': ['tpk', 'priok'],
  depok: ['dp'],
  'depok baru': ['dpb'],
  'universitas indonesia': ['ui'],
  'universitas pancasila': ['up'],
  'jakarta international stadium': ['jis'],
  'kampung bandan': ['kpb'],
  jatinegara: ['jng'],
  'pasar senen': ['pse', 'senen'],
  serpong: ['srp'],
  'rawa buntu': ['ru', 'bsd'],
  cisauk: ['csk', 'intermoda bsd'],
  duri: ['du'],
  tebet: ['teb'],
  gondangdia: ['gdd'],
  cikini: ['cki'],
  juanda: ['jua'],
  'pasar minggu': ['psm'],
  palmerah: ['plm'],
  kebayoran: ['kby'],
  citayam: ['cta'],
  'bojong gede': ['bjd'],
};

export const STATIONS: Station[] = [
  // KA Bandara Basoetta (JABO)
  {
    operator: 'basoetta',
    code: 'BST',
    name: 'Bandara Soekarno-Hatta',
    aliases: ['soetta', 'cgk', 'soekarno hatta', 'bandara soetta', 'shia', 'airport'],
    order: 1,
  },
  {
    operator: 'basoetta',
    code: 'BPR',
    name: 'Batuceper',
    aliases: ['batu ceper', 'tangerang'],
    order: 2,
  },
  {
    operator: 'basoetta',
    code: 'RW',
    name: 'Rawa Buaya',
    aliases: ['rawabuaya'],
    order: 3,
  },
  {
    operator: 'basoetta',
    code: 'DU',
    name: 'Duri',
    aliases: ['stasiun duri'],
    order: 4,
  },
  {
    operator: 'basoetta',
    code: 'SUDB',
    name: 'Sudirman Baru (BNI City)',
    aliases: ['bni city', 'bnicity', 'sudirman baru', 'sudirmanbaru', 'dukuh atas'],
    order: 5,
  },
  {
    operator: 'basoetta',
    code: 'MRI',
    name: 'Manggarai',
    aliases: ['stasiun manggarai'],
    order: 6,
  },
  {
    operator: 'basoetta',
    code: 'DPB',
    name: 'Depok Baru',
    aliases: ['depokbaru', 'depok'],
    order: 7,
  },

  // KA Bandara Yogyakarta (YIA)
  {
    operator: 'yia',
    code: 'YK',
    name: 'Yogyakarta (Tugu)',
    aliases: ['tugu', 'jogja', 'yogya', 'stasiun tugu', 'stasiun yogyakarta'],
    order: 1,
  },
  {
    operator: 'yia',
    code: 'WT',
    name: 'Wates',
    aliases: ['stasiun wates', 'kulon progo'],
    order: 2,
  },
  {
    operator: 'yia',
    code: 'YIA',
    name: 'Bandara Internasional Yogyakarta (YIA)',
    aliases: ['bandara yia', 'yogyakarta airport', 'kulonprogo airport'],
    order: 3,
  },

  // KA Bandara Kualanamu / Srilelawangsa (Medan)
  {
    operator: 'kualanamu',
    code: 'KBG',
    name: 'Kuala Bingai',
    aliases: ['kualabingai', 'stabat'],
    order: 1,
  },
  {
    operator: 'kualanamu',
    code: 'BIJ',
    name: 'Binjai',
    aliases: ['stasiun binjai'],
    order: 2,
  },
  {
    operator: 'kualanamu',
    code: 'MDN',
    name: 'Medan',
    aliases: ['stasiun medan', 'kota medan', 'city railway station'],
    order: 3,
  },
  {
    operator: 'kualanamu',
    code: 'BAP',
    name: 'Bandar Khalipah',
    aliases: ['bandarkhalipah'],
    order: 4,
  },
  {
    operator: 'kualanamu',
    code: 'BTK',
    name: 'Batang Kuis',
    aliases: ['batangkuis'],
    order: 5,
  },
  {
    operator: 'kualanamu',
    code: 'ARB',
    name: 'Araskabu',
    aliases: ['stasiun araskabu'],
    order: 6,
  },
  {
    operator: 'kualanamu',
    code: 'KNM',
    name: 'Bandara Kualanamu (KNO)',
    aliases: ['kno', 'kualanamu', 'kuala namu', 'medan airport', 'bandara kualanamu'],
    order: 7,
  },
  {
    operator: 'kualanamu',
    code: 'LBP',
    name: 'Lubuk Pakam',
    aliases: ['lubukpakam'],
    order: 8,
  },

  // Whoosh (KCIC)
  {
    operator: 'whoosh',
    code: 'IDHMA',
    name: 'Halim',
    aliases: ['stasiun halim', 'jakarta', 'kcic halim', 'whoosh halim'],
    order: 1,
  },
  {
    operator: 'whoosh',
    code: 'IDPGA',
    name: 'Padalarang',
    aliases: ['stasiun padalarang', 'bandung', 'feeder bandung'],
    order: 2,
  },
  {
    operator: 'whoosh',
    code: 'IDTLA',
    name: 'Tegalluar Summarecon',
    aliases: ['tegalluar', 'summarecon', 'stasiun tegalluar'],
    order: 3,
  },

  // MRT Jakarta (North–South Line, ordered South -> North: 1 = Lebak Bulus .. 13 = Bundaran HI)
  {
    operator: 'mrtj',
    code: 'LBB',
    name: 'Lebak Bulus Bank Syariah Indonesia',
    aliases: ['lebak bulus', 'lebakbulus', 'grab'],
    order: 1,
    externalId: 4,
  },
  {
    operator: 'mrtj',
    code: 'FTM',
    name: 'Fatmawati Indomaret',
    aliases: ['fatmawati'],
    order: 2,
    externalId: 33,
  },
  {
    operator: 'mrtj',
    code: 'CPR',
    name: 'Cipete Raya TUKU',
    aliases: ['cipete', 'cipete raya'],
    order: 3,
    externalId: 32,
  },
  {
    operator: 'mrtj',
    code: 'HJN',
    name: 'Haji Nawi',
    aliases: ['hajinawi'],
    order: 4,
    externalId: 34,
  },
  {
    operator: 'mrtj',
    code: 'BLA',
    name: 'Blok A Visa',
    aliases: ['blok a', 'bloka'],
    order: 5,
    externalId: 35,
  },
  {
    operator: 'mrtj',
    code: 'BLM',
    name: 'Blok M BCA',
    aliases: ['blok m', 'blokm'],
    order: 6,
    externalId: 36,
  },
  {
    operator: 'mrtj',
    code: 'ASN',
    name: 'ASEAN',
    aliases: ['asean headquarter', 'sisingamangaraja'],
    order: 7,
    externalId: 5,
  },
  {
    operator: 'mrtj',
    code: 'SNY',
    name: 'Senayan Mastercard',
    aliases: ['senayan', 'fx sudirman', 'gbk'],
    order: 8,
    externalId: 37,
  },
  {
    operator: 'mrtj',
    code: 'IST',
    name: 'Istora Mandiri',
    aliases: ['istora', 'scbd'],
    order: 9,
    externalId: 38,
  },
  {
    operator: 'mrtj',
    code: 'BNH',
    name: 'Bendungan Hilir',
    aliases: ['benhil', 'semanggi'],
    order: 10,
    externalId: 39,
  },
  {
    operator: 'mrtj',
    code: 'STB',
    name: 'Setiabudi Astra',
    aliases: ['setiabudi', 'astra'],
    order: 11,
    externalId: 40,
  },
  {
    operator: 'mrtj',
    code: 'DKA',
    name: 'Dukuh Atas BNI',
    aliases: ['dukuh atas', 'bni', 'sudirman'],
    order: 12,
    externalId: 41,
  },
  {
    operator: 'mrtj',
    code: 'BHI',
    name: 'Bundaran HI Bank Jakarta',
    aliases: ['bundaran hi', 'hi', 'plaza indonesia', 'grand indonesia', 'thamrin'],
    order: 13,
    externalId: 6,
  },

  // LRT Jakarta
  {
    operator: 'lrtj',
    code: 'KPG',
    name: 'Pegangsaan Dua (Kelapa Gading)',
    aliases: ['kelapa gading', 'pegangsaan dua', 'pegangsaan'],
    order: 1,
  },
  {
    operator: 'lrtj',
    code: 'BVU',
    name: 'Boulevard Utara Summarecon Mall',
    aliases: ['boulevard utara', 'mkq', 'mkg', 'summarecon mall kelapa gading'],
    order: 2,
  },
  {
    operator: 'lrtj',
    code: 'BVS',
    name: 'Boulevard Selatan',
    aliases: ['boulevard selatan'],
    order: 3,
  },
  {
    operator: 'lrtj',
    code: 'PUM',
    name: 'Pulomas',
    aliases: ['pulo mas'],
    order: 4,
  },
  {
    operator: 'lrtj',
    code: 'EQT',
    name: 'Equestrian',
    aliases: ['equestrian pulomas'],
    order: 5,
  },
  {
    operator: 'lrtj',
    code: 'VEL',
    name: 'Velodrome',
    aliases: ['rawamangun velodrome'],
    order: 6,
  },
  {
    operator: 'lrtj',
    code: 'RWM',
    name: 'Rawamangun',
    aliases: ['stasiun rawamangun'],
    order: 7,
  },
  {
    operator: 'lrtj',
    code: 'PKA',
    name: 'Pramuka',
    aliases: ['pramuka bpkp'],
    order: 8,
  },
  {
    operator: 'lrtj',
    code: 'MAT',
    name: 'Matraman',
    aliases: ['stasiun matraman'],
    order: 9,
  },
  {
    operator: 'lrtj',
    code: 'PKM',
    name: 'Proklamasi',
    aliases: ['pasar rumput'],
    order: 10,
  },
  {
    operator: 'lrtj',
    code: 'MGI',
    name: 'Manggarai',
    aliases: ['lrt manggarai'],
    order: 11,
  },

  // LRT Jabodebek (Bekasi Line & Cibubur Line, canonical GTFS stop_ids)
  {
    operator: 'lrt_jabodebek',
    code: 'ST_DUKUH_ATAS',
    name: 'Dukuh Atas',
    aliases: ['dukuh atas', 'dka', 'sudirman', 'bni city'],
    order: 1,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_SETIABUDI',
    name: 'Setiabudi',
    aliases: ['setiabudi'],
    order: 2,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_RASUNA_SAID',
    name: 'Rasuna Said',
    aliases: ['rasuna said', 'rasuna'],
    order: 3,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_KUNINGAN',
    name: 'Kuningan',
    aliases: ['kuningan', 'mega kuningan'],
    order: 4,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_PANCORAN',
    name: 'Pancoran',
    aliases: ['pancoran'],
    order: 5,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CIKOKO',
    name: 'Cikoko',
    aliases: ['cikoko', 'cawang krl'],
    order: 6,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CILIWUNG',
    name: 'Ciliwung',
    aliases: ['ciliwung'],
    order: 7,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CAWANG',
    name: 'Cawang',
    aliases: ['cawang', 'cwg'],
    order: 8,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_HALIM',
    name: 'Halim',
    aliases: ['halim', 'whoosh', 'kcic halim', 'hlm'],
    order: 9,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_JATIBENING_BARU',
    name: 'Jatibening Baru',
    aliases: ['jatibening', 'jatibening baru'],
    order: 10,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CIKUNIR_1',
    name: 'Cikunir 1',
    aliases: ['cikunir 1'],
    order: 11,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CIKUNIR_2',
    name: 'Cikunir 2',
    aliases: ['cikunir 2'],
    order: 12,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_BEKASI_BARAT',
    name: 'Bekasi Barat',
    aliases: ['bekasi barat', 'bekasi'],
    order: 13,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_JATI_MULYA',
    name: 'Jati Mulya',
    aliases: ['jati mulya', 'jatimulya', 'jtm'],
    order: 14,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_TMII',
    name: 'TMII',
    aliases: ['tmii', 'taman mini'],
    order: 15,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_KAMPUNG_RAMBUTAN',
    name: 'Kampung Rambutan',
    aliases: ['kampung rambutan', 'rambutan'],
    order: 16,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_CIRACAS',
    name: 'Ciracas',
    aliases: ['ciracas'],
    order: 17,
  },
  {
    operator: 'lrt_jabodebek',
    code: 'ST_HARJAMUKTI',
    name: 'Harjamukti',
    aliases: ['harjamukti', 'cibubur', 'hjm'],
    order: 18,
  },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreStationList(query: string, pool: Station[]): Station[] {
  const q = normalize(query);
  if (!q) return [];

  const scored: Array<{ station: Station; score: number }> = [];

  for (const station of pool) {
    const codeNorm = normalize(station.code);
    const nameNorm = normalize(station.name);
    const aliasesNorm = station.aliases.map(normalize);

    let score = 0;
    if (codeNorm === q) {
      score = 100;
    } else if (nameNorm === q || aliasesNorm.includes(q)) {
      score = 95;
    } else if (nameNorm.startsWith(q) || aliasesNorm.some((a) => a.startsWith(q))) {
      score = 80;
    } else if (nameNorm.includes(q) || aliasesNorm.some((a) => a.includes(q))) {
      score = 65;
    } else if (q.includes(codeNorm) && codeNorm.length >= 3) {
      score = 55;
    } else {
      const tokens = q.split(' ').filter((t) => t.length >= 2);
      if (
        tokens.length > 0 &&
        tokens.every(
          (t) => nameNorm.includes(t) || aliasesNorm.some((a) => a.includes(t)) || codeNorm === t,
        )
      ) {
        score = 50;
      }
    }

    if (score > 0) {
      scored.push({ station, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.station.order - b.station.order)
    .map((entry) => entry.station);
}

export function resolveStations(query: string, operator?: OperatorId): Station[] {
  const pool = operator ? STATIONS.filter((s) => s.operator === operator) : STATIONS;
  return scoreStationList(query, pool);
}

export function findStationExactOrBest(query: string, operator: OperatorId): Station | undefined {
  const matches = resolveStations(query, operator);
  return matches[0];
}
