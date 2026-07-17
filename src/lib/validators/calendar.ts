import { z } from 'zod';

export const calendarRangeInput = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});
export type CalendarRangeInput = z.infer<typeof calendarRangeInput>;

export const scheduleItemInput = z
  .object({
    id: z.string().min(1),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
  })
  .refine((d) => new Date(d.endAt) >= new Date(d.startAt), {
    message: 'endAt phải >= startAt',
    path: ['endAt'],
  });
export type ScheduleItemInput = z.infer<typeof scheduleItemInput>;

export const updateScheduleInput = scheduleItemInput;
export type UpdateScheduleInput = z.infer<typeof updateScheduleInput>;
