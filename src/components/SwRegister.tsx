"use client";

import { useEffect } from "react";

export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Static caching only in production; development chunks change under the same name.
    const url = process.env.NODE_ENV === "production" ? "/sw.js?static=1" : "/sw.js";
    navigator.serviceWorker.register(url).catch((e) => console.warn("Service worker failed", e));
  }, []);
  return null;
}
