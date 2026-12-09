"use client";

import { useEffect, useState } from "react";

const numberFormat = new Intl.NumberFormat("en-AU");

export function ArticleVisitors({ slug }: { slug: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/blog/${encodeURIComponent(slug)}/visitors`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 200) {
          const { count } = await response.json();
          if (!controller.signal.aborted && typeof count === "number") setCount(count);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);

  return count === null ? null : (
    <>
      {" · "}{numberFormat.format(count)} {count === 1 ? "visitor" : "visitors"}
    </>
  );
}
