export interface CityAdm4Default {
  adm4: string;
  name: string;
  aliases: string[];
}

/**
 * Verified city-center ADM4 defaults for major Indonesian cities.
 * Every code is verified live against api.bmkg.go.id/publik/prakiraan-cuaca.
 */
export const MAJOR_CITY_ADM4: readonly CityAdm4Default[] = [
  {
    adm4: '31.71.01.1001',
    name: 'Jakarta Pusat',
    aliases: ['jakarta', 'dki jakarta', 'jakpus', 'gambir', 'monas', 'thamrin'],
  },
  {
    adm4: '31.74.07.1001',
    name: 'Jakarta Selatan',
    aliases: ['jaksel', 'kebayoran baru', 'melawai', 'scbd', 'senopati', 'sudirman'],
  },
  {
    adm4: '31.72.02.1001',
    name: 'Jakarta Utara',
    aliases: ['jakut', 'tanjung priok', 'kelapa gading', 'pik', 'pluit'],
  },
  {
    adm4: '31.73.01.1001',
    name: 'Jakarta Barat',
    aliases: ['jakbar', 'cengkareng', 'puri', 'grogol'],
  },
  {
    adm4: '31.75.01.1001',
    name: 'Jakarta Timur',
    aliases: ['jaktim', 'matraman', 'rawamangun', 'halim'],
  },
  {
    adm4: '12.71.01.1001',
    name: 'Medan',
    aliases: ['kota medan', 'medan kota', 'sumatera utara', 'sumut'],
  },
  {
    adm4: '35.78.07.1001',
    name: 'Surabaya',
    aliases: ['kota surabaya', 'sby', 'genteng'],
  },
  {
    adm4: '32.73.09.1001',
    name: 'Bandung',
    aliases: ['kota bandung', 'bdg'],
  },
  {
    adm4: '34.71.01.1001',
    name: 'Yogyakarta',
    aliases: ['jogja', 'yogya', 'diy', 'kota yogyakarta'],
  },
  {
    adm4: '51.71.01.1001',
    name: 'Denpasar',
    aliases: ['bali', 'kota denpasar', 'sanur'],
  },
  {
    adm4: '51.03.01.1001',
    name: 'Kuta / Badung',
    aliases: ['kuta', 'badung', 'seminyak', 'canggu', 'tuban', 'ngurah rai'],
  },
  {
    adm4: '33.74.01.1001',
    name: 'Semarang',
    aliases: ['kota semarang', 'smg'],
  },
  {
    adm4: '73.71.01.1001',
    name: 'Makassar',
    aliases: ['kota makassar', 'ujung pandang'],
  },
  {
    adm4: '16.71.01.1001',
    name: 'Palembang',
    aliases: ['kota palembang'],
  },
  {
    adm4: '64.71.01.1001',
    name: 'Balikpapan',
    aliases: ['kota balikpapan'],
  },
  {
    adm4: '21.71.01.1002',
    name: 'Batam',
    aliases: ['kota batam'],
  },
  {
    adm4: '33.72.01.1001',
    name: 'Solo / Surakarta',
    aliases: ['solo', 'surakarta', 'kota surakarta'],
  },
  {
    adm4: '35.73.01.1001',
    name: 'Malang',
    aliases: ['kota malang'],
  },
  {
    adm4: '36.71.01.1001',
    name: 'Tangerang',
    aliases: ['kota tangerang', 'soetta', 'cgk'],
  },
  {
    adm4: '36.74.01.1001',
    name: 'Tangerang Selatan',
    aliases: ['tangsel', 'bsd', 'serpong', 'bintaro'],
  },
  {
    adm4: '32.75.01.1001',
    name: 'Bekasi',
    aliases: ['kota bekasi'],
  },
  {
    adm4: '32.76.01.1006',
    name: 'Depok',
    aliases: ['kota depok'],
  },
  {
    adm4: '32.71.01.1001',
    name: 'Bogor',
    aliases: ['kota bogor'],
  },
  {
    adm4: '11.71.01.2001',
    name: 'Banda Aceh',
    aliases: ['aceh', 'kota banda aceh'],
  },
  {
    adm4: '13.71.01.1001',
    name: 'Padang',
    aliases: ['kota padang'],
  },
  {
    adm4: '14.71.01.1002',
    name: 'Pekanbaru',
    aliases: ['kota pekanbaru', 'riau'],
  },
  {
    adm4: '61.71.01.1002',
    name: 'Pontianak',
    aliases: ['kota pontianak'],
  },
  {
    adm4: '71.71.01.1001',
    name: 'Manado',
    aliases: ['kota manado'],
  },
  {
    adm4: '63.71.01.1001',
    name: 'Banjarmasin',
    aliases: ['kota banjarmasin'],
  },
  {
    adm4: '18.71.01.1003',
    name: 'Bandar Lampung',
    aliases: ['lampung', 'kota bandar lampung'],
  },
  {
    adm4: '52.71.01.1004',
    name: 'Mataram',
    aliases: ['lombok', 'kota mataram'],
  },
  {
    adm4: '91.71.01.1001',
    name: 'Jayapura',
    aliases: ['kota jayapura', 'papua'],
  },
];

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Resolve a major Indonesian city name or alias to its default city-center ADM4 code.
 */
export function resolveCityAdm4(query: string): CityAdm4Default | undefined {
  const q = normalize(query);
  if (!q) return undefined;

  for (const city of MAJOR_CITY_ADM4) {
    if (normalize(city.name) === q || city.aliases.some((a) => a === q)) {
      return city;
    }
  }

  for (const city of MAJOR_CITY_ADM4) {
    if (normalize(city.name).startsWith(q) || city.aliases.some((a) => a.startsWith(q))) {
      return city;
    }
  }

  for (const city of MAJOR_CITY_ADM4) {
    if (normalize(city.name).includes(q) || city.aliases.some((a) => a.includes(q))) {
      return city;
    }
  }

  return undefined;
}
