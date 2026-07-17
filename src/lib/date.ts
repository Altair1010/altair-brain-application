// src/lib/date.ts — timezone helpers. Asia/Ho_Chi_Minh là APP_TZ duy nhất.
import { startOfDay, endOfDay, startOfWeek } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';

export const APP_TZ = 'Asia/Ho_Chi_Minh';

/** Trả về Date (UTC instant) tương ứng đầu ngày theo APP_TZ. */
export function startOfToday(now: Date = new Date()): Date {
  const nowInTz = toZonedTime(now, APP_TZ);
  const startInTz = startOfDay(nowInTz);
  return fromZonedTime(startInTz, APP_TZ);
}

/** Trả về Date (UTC instant) tương ứng cuối ngày theo APP_TZ. */
export function endOfToday(now: Date = new Date()): Date {
  const nowInTz = toZonedTime(now, APP_TZ);
  const endInTz = endOfDay(nowInTz);
  return fromZonedTime(endInTz, APP_TZ);
}

/** Trả về Date (UTC instant) đầu tuần chứa now (tuần bắt đầu Thứ Hai) theo APP_TZ. */
export function startOfWeekMonday(now: Date = new Date()): Date {
  const inTz = toZonedTime(now, APP_TZ);
  const weekStartInTz = startOfWeek(inTz, { weekStartsOn: 1 });
  return fromZonedTime(weekStartInTz, APP_TZ);
}

/** Trả về Date (UTC instant) đầu ngày mai theo APP_TZ. */
export function startOfTomorrow(now: Date = new Date()): Date {
  const nowInTz = toZonedTime(now, APP_TZ);
  const tomorrowInTz = startOfDay(new Date(nowInTz.getTime() + 24 * 60 * 60 * 1000));
  return fromZonedTime(startOfDay(tomorrowInTz), APP_TZ);
}

/** Trả về Date (UTC instant) cuối ngày mai theo APP_TZ. */
export function endOfTomorrow(now: Date = new Date()): Date {
  const nowInTz = toZonedTime(now, APP_TZ);
  const tomorrowInTz = startOfDay(new Date(nowInTz.getTime() + 24 * 60 * 60 * 1000));
  return fromZonedTime(endOfDay(tomorrowInTz), APP_TZ);
}

/** Trả về Date (UTC instant) cuối tuần chứa now (Chủ Nhật 23:59:59) theo APP_TZ. */
export function endOfWeekSunday(now: Date = new Date()): Date {
  const inTz = toZonedTime(now, APP_TZ);
  // Tuần bắt đầu Thứ Hai → Chủ Nhật = startOfWeekMonday + 6 ngày
  const weekStartInTz = startOfWeek(inTz, { weekStartsOn: 1 });
  const weekEndInTz = endOfDay(new Date(weekStartInTz.getTime() + 6 * 24 * 60 * 60 * 1000));
  return fromZonedTime(weekEndInTz, APP_TZ);
}
