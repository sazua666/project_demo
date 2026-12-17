import { describe, expect, it } from 'vitest';
import { calculateBmi, getGuidance, sources } from './guidance';
import { parseLogArchive } from './records';
import { timeAgo } from './dates';
import { safeNext } from './navigation';

describe('guidance', () => {
  it('puts emergency signs before everything else', () => {
    const result = getGuidance({ date: '2026-12-01', redFlags: ['severe-pelvic-pain'], symptoms: ['acne'] }, new Date('2026-12-02T12:00:00'));
    expect(result.level).toBe('urgent');
    expect(result.urgency).toBe('emergency');
    expect(result.insights).toEqual([]);
    expect(result.meals).toEqual([]);
  });

  it('suggests a clinician visit for irregular cycles in adults', () => {
    const result = getGuidance({ date: '2026-12-01', age: 24, cycleRegularity: 'irregular' }, new Date('2026-12-02T12:00:00'));
    expect(result.level).toBe('soon');
    expect(result.flags.map(flag => flag.title)).toContain('Irregular cycle pattern');
    expect(result.flags[0].sourceIds).toEqual(['cycles']);
  });

  it('asks for a first check-in when nothing is logged', () => {
    expect(getGuidance({ date: '2026-12-01' }).level).toBe('insufficient');
  });

  it('calculates adult BMI only', () => {
    expect(calculateBmi(58, 164, 30)).toBe(21.6);
    expect(calculateBmi(58, 164, 17)).toBeNull();
    expect(calculateBmi('', 164)).toBeNull();
  });

  it('cites PCOS/PMOS sources only', () => {
    expect(sources.map(source => source.id)).toEqual(['cycles', 'pmos-name']);
  });
});

describe('log archives', () => {
  it('accepts a valid export and drops unknown fields', () => {
    const { entries } = parseLogArchive(JSON.stringify({ entries: [{ date: '2026-12-01', sleep: 7, extra: 'x' }] }));
    expect(entries[0].sleep).toBe(7);
    expect(entries[0]).not.toHaveProperty('extra');
  });

  it('refuses duplicates, bad values and non-JSON', () => {
    expect(() => parseLogArchive('{')).toThrow(/invalid JSON/);
    expect(() => parseLogArchive(JSON.stringify({ entries: [{ date: '2026-12-01', stress: 9 }] }))).toThrow(/stress/);
    expect(() => parseLogArchive(JSON.stringify({ entries: [{ date: '2026-12-01' }, { date: '2026-12-01' }] }))).toThrow(/multiple/);
  });
});

describe('small helpers', () => {
  it('writes friendly times for Bloom Circle', () => {
    const now = new Date('2026-12-17T12:00:00Z');
    expect(timeAgo('2026-12-17 11:59:30', now)).toBe('just now');
    expect(timeAgo('2026-12-17 09:00:00', now)).toBe('3h ago');
    expect(timeAgo('2026-12-15 12:00:00', now)).toBe('2d ago');
  });

  it('only returns to addresses inside the app after sign-in', () => {
    expect(safeNext('/dashboard/bloom-circle')).toBe('/dashboard/bloom-circle');
    expect(safeNext('/dashboard/bloom-circle/12')).toBe('/dashboard/bloom-circle/12');
    expect(safeNext('/bloom-circle')).toBe('/dashboard/overview');
    expect(safeNext('/dashboard/chat')).toBe('/dashboard/chat');
    expect(safeNext('https://evil.example')).toBe('/dashboard/overview');
    expect(safeNext('//evil.example')).toBe('/dashboard/overview');
    expect(safeNext(null)).toBe('/dashboard/overview');
  });
});
