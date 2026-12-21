import {
  formatCompactNumber,
  formatLanguage,
  formatLengthBadge,
  formatLengthSummary,
  formatMinutes,
  formatPlatform,
  formatRating,
  formatRatingShort,
  formatReleaseDate,
  formatReleaseYear,
} from '../utils/vndbFormatters';

describe('vndbFormatters', () => {
  describe('formatMinutes', () => {
    it('returns null for empty, zero, or negative values', () => {
      expect(formatMinutes(null)).toBeNull();
      expect(formatMinutes(undefined)).toBeNull();
      expect(formatMinutes(0)).toBeNull();
      expect(formatMinutes(-15)).toBeNull();
    });

    it('formats sub-hour, exact hour, and mixed durations', () => {
      expect(formatMinutes(45)).toBe('45m');
      expect(formatMinutes(60)).toBe('1h');
      expect(formatMinutes(125)).toBe('2h 5m');
    });

    it('rounds fractional minutes cleanly without producing 60m', () => {
      expect(formatMinutes(59.6)).toBe('1h');
      expect(formatMinutes(119.7)).toBe('2h');
      expect(formatMinutes(60.4)).toBe('1h');
    });
  });

  describe('formatLengthSummary & formatLengthBadge', () => {
    it('combines exact minutes with tier label when both are available', () => {
      expect(formatLengthSummary(5, 4396)).toEqual({
        primary: '73h 16m',
        secondary: 'Very Long',
      });
    });

    it('falls back to tier label and range when minutes are absent', () => {
      expect(formatLengthSummary(2, null)).toEqual({
        primary: 'Short',
        secondary: '2 - 10 hours',
      });
      expect(formatLengthSummary(null, null)).toEqual({
        primary: 'Unknown',
        secondary: null,
      });
    });

    it('formats compact length badges', () => {
      expect(formatLengthBadge(3, 900)).toBe('~15h');
      expect(formatLengthBadge(1, 25)).toBe('25m');
      expect(formatLengthBadge(2, null)).toBe('2-10h');
      expect(formatLengthBadge(null, null)).toBeNull();
    });
  });

  describe('rating and compact number formatters', () => {
    it('scales VNDB 10-100 ratings to 1.00-10.00', () => {
      expect(formatRating(90.2)).toBe('9.02');
      expect(formatRatingShort(90.2)).toBe('9.0');
      expect(formatRating(null)).toBeNull();
      expect(formatRatingShort(undefined)).toBeNull();
    });

    it('formats compact vote counts', () => {
      expect(formatCompactNumber(950)).toBe('950');
      expect(formatCompactNumber(6540)).toBe('6.5k');
      expect(formatCompactNumber(1250000)).toBe('1.3M');
    });
  });

  describe('date, language, and platform formatters', () => {
    it('formats full, month, year, and TBA release dates', () => {
      expect(formatReleaseDate('2009-10-30')).toBe('Oct 30, 2009');
      expect(formatReleaseDate('2026-05')).toBe('May 2026');
      expect(formatReleaseDate('2027')).toBe('2027');
      expect(formatReleaseDate('TBA')).toBe('TBA');
      expect(formatReleaseYear('2009-10-30')).toBe('2009');
      expect(formatReleaseYear('TBA')).toBe('TBA');
    });

    it('formats known and unknown language/platform codes', () => {
      expect(formatLanguage('en')).toBe('English');
      expect(formatLanguage('ja')).toBe('Japanese');
      expect(formatLanguage('zz')).toBe('ZZ');
      expect(formatPlatform('swi')).toBe('Switch');
      expect(formatPlatform('win')).toBe('Windows');
      expect(formatPlatform('xyz')).toBe('XYZ');
    });
  });
});
