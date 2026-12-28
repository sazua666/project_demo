import { describe, expect, it } from 'vitest';
import bootScript from '../../public/assets/theme.js?raw';
import { THEME_KEY, resolveTheme } from './theme';

describe('resolveTheme', () => {
  it('follows the system until a choice is saved', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });
  it('keeps the saved choice whatever the system uses', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
  it('ignores a saved value it does not know', () => {
    expect(resolveTheme('sepia', true)).toBe('dark');
    expect(resolveTheme('', false)).toBe('light');
  });
});

it('uses the same storage key as the script that runs before the first paint', () => {
  expect(bootScript).toContain(`'${THEME_KEY}'`);
});
