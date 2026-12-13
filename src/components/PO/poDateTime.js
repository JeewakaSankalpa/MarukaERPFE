const PO_TIME_ZONE = "Asia/Colombo";

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: PO_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
});

export const formatPoCreatedAt = (timestamp) => {
    if (timestamp === null || timestamp === undefined || timestamp === "") return "Not recorded";

    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "Not recorded";

    const parts = Object.fromEntries(dateTimeFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
    const dayPeriod = (parts.dayPeriod || "").toUpperCase();
    return `${parts.day}/${parts.month}/${parts.year}, ${parts.hour}:${parts.minute}:${parts.second} ${dayPeriod}`;
};
