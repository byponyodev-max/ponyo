export const seasonalCampaignKeys = [
  "spring",
  "summer",
  "autumn",
  "winter",
  "halloween",
  "christmas",
] as const;

export type SeasonalCampaignKey = (typeof seasonalCampaignKeys)[number];

export function getSeasonalCampaign(date: Date): SeasonalCampaignKey {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("A valid date is required to select the seasonal campaign.");
  }

  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const monthPart = dateParts.find((part) => part.type === "month")?.value;
  const dayPart = dateParts.find((part) => part.type === "day")?.value;
  if (!monthPart || !dayPart) {
    throw new RangeError("Unable to determine the Tokyo calendar date.");
  }

  const month = Number(monthPart);
  const day = Number(dayPart);
  if (month === 10) return "halloween";
  if (month === 12 && day <= 25) return "christmas";
  if (month === 12 || month <= 2) return "winter";
  if (month <= 5) return "spring";
  if (month <= 8) return "summer";
  return "autumn";
}
