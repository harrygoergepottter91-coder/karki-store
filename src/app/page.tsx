"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import SplashScreen from "@/components/SplashScreen";

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSplashSeen() {
  return localStorage.getItem("karki_splash_seen") === "true";
}

export default function HomePage() {
  const router = useRouter();
  const splashSeen = useSyncExternalStore(
    subscribeToStorage,
    getSplashSeen,
    () => null,
  );

  useEffect(() => {
    if (splashSeen) {
      router.replace("/shop");
    }
  }, [router, splashSeen]);

  if (splashSeen !== false) {
    return null;
  }

  return <SplashScreen />;
}
