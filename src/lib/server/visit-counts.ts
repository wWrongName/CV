import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type VisitCounts = { since: string; through: string; counts: Record<string, number> };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function readVisitCounts(): VisitCounts | null {
  const directory = process.env.DATA_DIR || join(process.cwd(), "data");
  try {
    const { since, through, counts } = JSON.parse(readFileSync(join(directory, "daily-visits.json"), "utf8")) as Partial<VisitCounts>;
    if (typeof since !== "string" || typeof through !== "string" ||
        !datePattern.test(since) || !datePattern.test(through) || since > through ||
        !counts || typeof counts !== "object" || Array.isArray(counts) ||
        Object.entries(counts).some(([day, count]) => !datePattern.test(day) || !Number.isSafeInteger(count) || count < 0)) {
      return null;
    }
    return { since, through, counts };
  } catch {
    return null;
  }
}
