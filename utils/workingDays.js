const DAY = 24 * 60 * 60 * 1000;

// Reads YYYY-MM-DD as UTC, so daylight saving can't shift the day. Returns null if it isn't a real date.
export const parseDay = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? date : null;
};

// Monday to Friday, including both the first and last day.
// The leave form shows the same count: countWorkingDays in the frontend's workingDays.ts.
export const countWorkingDays = (start, end) => {
    let days = 0;
    for (let time = start.getTime(); time <= end.getTime(); time += DAY) {
        const weekday = new Date(time).getUTCDay();
        if (weekday !== 0 && weekday !== 6) days += 1;
    }
    return days;
};
