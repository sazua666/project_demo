// One day's check-in, as the app stores it in the browser and on the server (WellnessEntry in backend/models.py).
export type Entry = {
  date: string;
  age?: number | null;
  stress?: number | null;
  sleep?: number | null;
  sleepQuality?: string | null;
  water?: number | null;
  steps?: number | null;
  activity?: string | null;
  exerciseType?: string;
  exerciseMinutes?: number | null;
  weight?: number | null;
  height?: number | null;
  cycleRegularity?: string | null;
  periodDate?: string | null;
  previousPeriodDate?: string | null;
  periodLength?: number | null;
  flow?: string | null;
  symptoms?: string[];
  hairAreas?: string[];
  redFlags?: string[];
  pregnancy?: string | null;
  diet?: string | null;
  foodPreferences?: string[];
  notes?: string;
};

export type SessionUser = { full_name: string; email: string; phone: string; track: string };
export type SessionInfo = { enabled: boolean; authenticated: boolean; user?: SessionUser | null; demo?: boolean };
