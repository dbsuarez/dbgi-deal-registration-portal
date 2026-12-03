import type { RankingEntry } from "./api";

export function formatRankingTime(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}

export function rankLabel(entry: RankingEntry) {
  if (entry.is_tied) return `Tied ${entry.rank}`;
  if (entry.tie_decided) return `${entry.rank} (tie decided)`;
  return String(entry.rank);
}
