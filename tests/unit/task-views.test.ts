/**
 * tests/unit/task-views.test.ts
 * Kiểm biên 23:59:59 và 00:00:00 theo Asia/Ho_Chi_Minh cho 6 view task.
 */
import { describe, it, expect } from 'vitest';
import { classifyTaskView } from '../../src/lib/repo/task';

// Fixed "now" = Thứ Tư 2026-07-15 12:00:00 +07:00 (UTC+7)
// = 2026-07-15T05:00:00Z
const NOW = new Date('2026-07-15T05:00:00Z');

// Helpers: tạo Date trong timezone VN rồi chuyển về UTC
function vnDate(localStr: string): Date {
  // localStr theo định dạng "YYYY-MM-DDTHH:mm:ss", coi là +07:00
  return new Date(localStr + '+07:00');
}

describe('classifyTaskView — biên 23:59:59 và 00:00:00', () => {
  it('dueAt = 23:59:59 hôm nay (VN) → "today", KHÔNG phải "overdue"', () => {
    const dueAt = vnDate('2026-07-15T23:59:59');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('today');
  });

  it('dueAt = 00:00:00 hôm nay (VN), chưa DONE → "today", KHÔNG phải "overdue"', () => {
    const dueAt = vnDate('2026-07-15T00:00:00');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('today');
  });

  it('dueAt = 23:59:59 hôm qua (VN) → "overdue"', () => {
    const dueAt = vnDate('2026-07-14T23:59:59');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('overdue');
  });

  it('dueAt = 00:00:00 ngày mai (VN) → "tomorrow"', () => {
    const dueAt = vnDate('2026-07-16T00:00:00');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('tomorrow');
  });

  it('dueAt = 23:59:59 ngày mai (VN) → "tomorrow"', () => {
    const dueAt = vnDate('2026-07-16T23:59:59');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('tomorrow');
  });

  it('taskStatus = DONE → "done" bất kể dueAt', () => {
    expect(classifyTaskView(vnDate('2026-07-15T12:00:00'), 'DONE', NOW)).toBe('done');
    expect(classifyTaskView(null, 'DONE', NOW)).toBe('done');
    expect(classifyTaskView(vnDate('2026-07-14T10:00:00'), 'DONE', NOW)).toBe('done');
  });

  it('dueAt = null, chưa DONE → "no-date"', () => {
    expect(classifyTaskView(null, 'TODO', NOW)).toBe('no-date');
  });

  it('dueAt trong tuần này (Thứ Năm) → "this-week"', () => {
    // NOW = Thứ Tư 2026-07-15; Thứ Năm 2026-07-17 vẫn trong tuần
    const dueAt = vnDate('2026-07-17T14:00:00');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('this-week');
  });

  it('hôm nay là Thứ Tư trong tuần, task today cũng thuộc this-week (DB query riêng, đây test biên "today")', () => {
    // classifyTaskView ưu tiên 'today' trước 'this-week' trong function này.
    const dueAt = vnDate('2026-07-15T10:00:00');
    expect(classifyTaskView(dueAt, 'TODO', NOW)).toBe('today');
  });

  it('dueAt quá hạn nhưng taskStatus = DONE → "done" (không phải "overdue")', () => {
    const dueAt = vnDate('2026-07-10T12:00:00');
    expect(classifyTaskView(dueAt, 'DONE', NOW)).toBe('done');
  });
});
