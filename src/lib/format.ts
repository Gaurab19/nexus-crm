const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export const formatDate = (value: Date | string) => dateFormat.format(new Date(value));
/** Rendered on the server, which doesn't know the reader's time zone, so it says which one it used. */
export const formatDateTime = (value: Date) => `${dateTimeFormat.format(value)} UTC`;
export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
