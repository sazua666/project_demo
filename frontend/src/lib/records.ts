import type { Entry } from './types';

export const MAX_LOG_ARCHIVE_BYTES = 512 * 1024;
const MAX_LOG_ARCHIVE_RECORDS = 500;

const numbers: Record<string, [string, number, number, boolean?]> = {
  age: ['age', 8, 120, true],
  stress: ['stress', 1, 5, true],
  sleep: ['sleep hours', 0, 24],
  water: ['water intake', 0, 15],
  steps: ['steps', 0, 150000, true],
  exerciseMinutes: ['exercise minutes', 0, 1440, true],
  height: ['height', 70, 265],
  weight: ['weight', 15, 500],
  periodLength: ['period length', 1, 90, true],
};

const choices: Record<string, [string, string[]]> = {
  sleepQuality: ['sleep quality', ['poor', 'fair', 'good', 'great']],
  activity: ['activity level', ['low', 'moderate', 'high']],
  cycleRegularity: ['cycle regularity', ['regular', 'irregular', 'unsure']],
  flow: ['flow level', ['light', 'medium', 'heavy']],
  pregnancy: ['pregnancy possibility', ['yes', 'no', 'unsure']],
  diet: ['diet', ['vegetarian', 'vegan', 'eggetarian', 'non-vegetarian']],
};

const multipleChoices: Record<string, [string, string[]]> = {
  symptoms: ['symptoms', [
    'spotting', 'cramps', 'painful-periods', 'breast-tenderness', 'acne', 'bloating', 'headache',
    'fatigue', 'mood-changes', 'oily-skin', 'dry-skin', 'oily-hair', 'dry-hair', 'hair-fall', 'hirsutism',
  ]],
  hairAreas: ['areas of excess hair', ['face', 'chin', 'lower-belly', 'chest', 'back', 'other']],
  redFlags: ['symptoms needing medical attention', [
    'heavy-bleeding', 'heavy-bleeding-with-symptoms', 'fainting', 'severe-pelvic-pain',
    'fever-pelvic-pain', 'possible-pregnancy-with-pain-or-bleeding', 'rapid-hair-growth',
  ]],
  foodPreferences: ['food preferences', [
    'high-protein', 'quick-meals', 'budget-friendly', 'north-indian',
    'south-indian', 'dairy-free', 'gluten-free',
  ]],
};

const textFields: Record<string, [string, number]> = {
  exerciseType: ['exercise type', 80],
  notes: ['notes', 600],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) {
    return false;
  }
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function today() {
  const date = new Date();
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function validateDate(value: unknown, maxDate: string, label: string, optional = false): string | null {
  if (optional && value === null) return null;
  if (!isCalendarDate(value)) throw new Error(`Enter a valid ${label} in YYYY-MM-DD format.`);
  if (value > maxDate) {
    const boundary = optional ? 'the check-in date' : 'today';
    throw new Error(`The ${label} must be on or before ${boundary}.`);
  }
  return value;
}

function validateRecord(record: unknown, maxDate: string): Entry {
  if (!isObject(record)) throw new Error('Each check-in must be a JSON object.');

  const date = validateDate(record.date, maxDate, 'check-in date') as string;
  const periodDate = validateDate(record.periodDate ?? null, date, 'most recent period start', true);
  const previousPeriodDate = validateDate(record.previousPeriodDate ?? null, date, 'previous period start', true);
  if (previousPeriodDate && periodDate && previousPeriodDate >= periodDate) {
    throw new Error('The previous period start must come before the most recent period start.');
  }
  const clean: Record<string, unknown> = { date, periodDate, previousPeriodDate };

  for (const [key, [label, min, max, whole]] of Object.entries(numbers)) {
    const value = record[key] ?? null;
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value)))) {
      const type = whole ? 'a whole number' : 'a number';
      throw new Error(`Enter ${type} between ${min} and ${max} for ${label}.`);
    }
    clean[key] = value;
  }

  for (const [key, [label, options]] of Object.entries(choices)) {
    const value = record[key] ?? null;
    if (value !== null && !options.includes(value as string)) {
      throw new Error(`The ${label} has an unrecognized value.`);
    }
    clean[key] = value;
  }

  for (const [key, [label, options]] of Object.entries(multipleChoices)) {
    const values = record[key] ?? [];
    if (!Array.isArray(values) || values.length > options.length || !values.every(value => options.includes(value))) {
      throw new Error(`The ${label} must be a list of recognized choices.`);
    }
    clean[key] = [...new Set(values)];
  }

  for (const [key, [label, max]] of Object.entries(textFields)) {
    const value = record[key] ?? '';
    if (typeof value !== 'string' || value.length > max) {
      throw new Error(`The ${label} must be text of at most ${max} characters.`);
    }
    clean[key] = value;
  }
  return clean as Entry;
}

export function parseLogArchive(text: unknown): { entries: Entry[] } {
  if (typeof text !== 'string') throw new Error('Choose a PMOSathi JSON export to import.');
  if (text.length > MAX_LOG_ARCHIVE_BYTES || new TextEncoder().encode(text).length > MAX_LOG_ARCHIVE_BYTES) {
    throw new Error('Choose a PMOSathi JSON export that is 512 KB or smaller.');
  }

  let archive;
  try {
    archive = JSON.parse(text);
  } catch {
    throw new Error('This file is invalid JSON. Choose a JSON export from PMOSathi.');
  }

  if (!isObject(archive) || !Array.isArray(archive.entries)) {
    throw new Error('The JSON file must contain a PMOSathi check-in list.');
  }
  if (archive.entries.length > MAX_LOG_ARCHIVE_RECORDS) {
    throw new Error(`An import can contain up to ${MAX_LOG_ARCHIVE_RECORDS} check-ins.`);
  }

  const maxDate = today();
  const validDates = new Set();
  const entries = archive.entries.map((record: unknown, index: number) => {
    let clean;
    try {
      clean = validateRecord(record, maxDate);
    } catch (error) {
      throw new Error(`Check-in ${index + 1}. ${(error as Error).message}`);
    }
    if (validDates.has(clean.date)) {
      throw new Error(`The file contains multiple check-ins for ${clean.date}. Keep one check-in per date and try again.`);
    }
    validDates.add(clean.date);
    return clean;
  });

  return { entries };
}
