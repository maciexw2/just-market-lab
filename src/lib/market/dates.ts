const dayMs = 86_400_000;

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function monthsBefore(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const end = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0));
  result.setUTCDate(Math.min(day, end.getUTCDate()));
  return result;
}

export function weekdaysAfter(day: string, count: number): string[] {
  let time = Date.parse(day);
  const result: string[] = [];
  while (result.length < count) {
    time += dayMs;
    const date = new Date(time);
    if (date.getUTCDay() % 6 !== 0) result.push(isoDay(date));
  }
  return result;
}
