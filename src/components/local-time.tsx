"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime } from "@/lib/format";

const absolute = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const neverChanges = () => () => {};

function relative(value: Date) {
  const minutes = Math.floor((Date.now() - value.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return absolute.format(value);
}

/** The server doesn't know the reader's time zone, so it sends UTC and the browser replaces it with local time. */
export function LocalTime({ value }: { value: Date }) {
  const text = useSyncExternalStore(neverChanges, () => relative(value), () => formatDateTime(value));
  const title = useSyncExternalStore(neverChanges, () => absolute.format(value), () => formatDateTime(value));
  return <time dateTime={value.toISOString()} title={title}>{text}</time>;
}
