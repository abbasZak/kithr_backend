export const parseTimestamp = (value) => {
    if (value === undefined || value === null || value === '') {
        return { provided: false, date: null };
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return { provided: true, invalid: true, date: null };
    }
    return { provided: true, invalid: false, date };
};