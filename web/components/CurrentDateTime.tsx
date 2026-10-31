"use client";

import { useEffect, useState } from "react";

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const timeFormatter = new Intl.DateTimeFormat("ru-RU", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatDateTime(date: Date) {
  const formattedDate = dateFormatter.format(date);
  const capitalizedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  return `${capitalizedDate} · ${timeFormatter.format(date)}`;
}

export function CurrentDateTime() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <time
      dateTime={now?.toISOString()}
      className="text-sm font-normal whitespace-nowrap text-muted-foreground"
    >
      {now ? formatDateTime(now) : ""}
    </time>
  );
}
