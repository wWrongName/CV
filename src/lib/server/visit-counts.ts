import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type VisitCounts = { since: string; through: string; counts: Record<string, number>; botCounts: Record<string, number> };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isDailyCounts(value: unknown): value is Record<string, number> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.entries(value).every(([day, count]) => datePattern.test(day) && Number.isSafeInteger(count) && count >= 0);
}

export function readVisitCounts(): VisitCounts | null {
  const directory = process.env.DATA_DIR || join(process.cwd(), "data");
  try {
    const { since, through, counts, botCounts = {} } = JSON.parse(readFileSync(join(directory, "daily-visits.json"), "utf8")) as Partial<VisitCounts>;
    if (typeof since !== "string" || typeof through !== "string" ||
        !datePattern.test(since) || !datePattern.test(through) || since > through ||
        !isDailyCounts(counts) || !isDailyCounts(botCounts)) {
      return null;
    }
    return { since, through, counts, botCounts };
  } catch {
    return null;
  }
}
