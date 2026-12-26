export type OperatorId =
  | 'basoetta'
  | 'yia'
  | 'kualanamu'
  | 'whoosh'
  | 'mrtj'
  | 'lrtj'
  | 'lrt_jabodebek'
  | 'krl_jabodetabek'
  | 'lrt_palembang';

export type DataKind =
  | 'live_availability'
  | 'official_timetable'
  | 'official_headway'
  | 'gtfs_schedule';

export interface OperatorInfo {
  id: OperatorId;
  name: string;
  region: string;
  dataKind: DataKind;
  bookingUrl: string;
  sourceUrl: string;
  notes: string;
}

export interface Station {
  operator: OperatorId;
  code: string;
  name: string;
  aliases: string[];
  order: number;
  /** Operator-specific internal ID (e.g. MRTJ datum ID) */
  externalId?: number;
}

export interface FareOption {
  seatClass: string;
  fareIdr: number;
  availability: string;
}

export interface Departure {
  trainNo?: string;
  trainName?: string;
  depart: string;
  arrive?: string;
  durationMin?: number;
  fareIdr?: number;
  seatsAvailable?: number | string;
  fareOptions?: FareOption[];
  /** Intermediate station names strictly between origin and destination (when known). */
  intermediateStops?: string[];
}

export interface DepartureResult {
  operator: OperatorInfo;
  origin: Station;
  destination: Station;
  date: string;
  timezone: 'Asia/Jakarta';
  fetchedAt: string;
  departures: Departure[];
  /** Shared intermediate station names when all trains on this route make identical stops. */
  corridorStops?: string[];
  note?: string;
}
