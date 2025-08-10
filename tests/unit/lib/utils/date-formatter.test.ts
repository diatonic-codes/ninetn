import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatDate, formatRelativeTime } from '$lib/utils/date-formatter';

describe('date-formatter', () => {
  describe('formatDate', () => {
    test('should format valid date object correctly', () => {
      const date = new Date('2025-05-11T14:30:00');
      const result = formatDate(date);
      expect(result).toBe('2025年5月11日 14:30');
    });

    test('should format valid date string correctly', () => {
      const dateString = '2025-12-25T09:15:30';
      const result = formatDate(dateString);
      expect(result).toBe('2025年12月25日 9:15');
    });

    test('should pad single digit minutes with zero', () => {
      const date = new Date('2025-01-01T15:05:00');
      const result = formatDate(date);
      expect(result).toBe('2025年1月1日 15:05');
    });

    test('should return error message for invalid date string', () => {
      const result = formatDate('invalid-date');
      expect(result).toBe('無効な日付');
    });

    test('should return error message for invalid date object', () => {
      const invalidDate = new Date('invalid');
      const result = formatDate(invalidDate);
      expect(result).toBe('無効な日付');
    });
  });

  describe('formatRelativeTime', () => {
    let mockNow: Date;

    beforeEach(() => {
      // Fix current time to May 11, 2025, 15:00:00
      mockNow = new Date('2025-05-11T15:00:00');
      vi.useFakeTimers();
      vi.setSystemTime(mockNow);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test('should return "たった今" for date within 60 seconds', () => {
      const date = new Date('2025-05-11T14:59:30'); // 30 seconds ago
      const result = formatRelativeTime(date);
      expect(result).toBe('たった今');
    });

    test('should return minutes ago for date within 1 hour', () => {
      const date = new Date('2025-05-11T14:55:00'); // 5 minutes ago
      const result = formatRelativeTime(date);
      expect(result).toBe('5分前');
    });

    test('should return hours ago for date within 24 hours', () => {
      const date = new Date('2025-05-11T12:00:00'); // 3 hours ago
      const result = formatRelativeTime(date);
      expect(result).toBe('3時間前');
    });

    test('should return days ago for date within 1 week', () => {
      const date = new Date('2025-05-09T15:00:00'); // 2 days ago
      const result = formatRelativeTime(date);
      expect(result).toBe('2日前');
    });

    test('should return formatted date for date older than 1 week', () => {
      const date = new Date('2025-05-01T10:30:00'); // 10 days ago
      const result = formatRelativeTime(date);
      expect(result).toBe('2025年5月1日 10:30');
    });

    test('should work with date string input', () => {
      const dateString = '2025-05-11T14:30:00'; // 30 minutes ago
      const result = formatRelativeTime(dateString);
      expect(result).toBe('30分前');
    });

    test('should return error message for invalid date', () => {
      const result = formatRelativeTime('invalid-date');
      expect(result).toBe('無効な日付');
    });

    test('should return "1分前" for exactly 60 seconds ago', () => {
      const date = new Date('2025-05-11T14:59:00'); // exactly 60 seconds ago
      const result = formatRelativeTime(date);
      expect(result).toBe('1分前');
    });

    test('should return "1時間前" for exactly 60 minutes ago', () => {
      const date = new Date('2025-05-11T14:00:00'); // exactly 60 minutes ago
      const result = formatRelativeTime(date);
      expect(result).toBe('1時間前');
    });

    test('should return "1日前" for exactly 24 hours ago', () => {
      const date = new Date('2025-05-10T15:00:00'); // exactly 24 hours ago
      const result = formatRelativeTime(date);
      expect(result).toBe('1日前');
    });
  });
});
