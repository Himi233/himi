import {
	formatCalendarDate,
	formatInstantDateTimeInSiteTimeZone,
} from "./content-date";

export function formatDateToYYYYMMDD(date: Date): string {
	return formatCalendarDate(date);
}

export {
	differenceInUtcCalendarDays,
	type LastUpdatedNoticeState,
	normalizeMinimumAgeDays,
	resolveLastUpdatedNoticeState,
} from "../ui/scripts/last-updated-notice";

/** 动态流时间戳：YYYY-MM-DD HH:mm（站点时区，用于社交式短内容） */
export function formatDateToYYYYMMDDHHmm(date: Date): string {
	return formatInstantDateTimeInSiteTimeZone(date);
}
