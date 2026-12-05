"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { languageForPath } from "@/lib/document-language";

export function DocumentLanguage({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.lang = languageForPath(pathname, signedIn);
  }, [pathname, signedIn]);
  return null;
}
