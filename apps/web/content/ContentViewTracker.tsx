"use client";

import { useEffect } from "react";
import { trackEvent, type ContentType } from "@/lib/analytics";

type ContentViewTrackerProps = {
  contentId: string;
  contentType: ContentType;
};

export function ContentViewTracker({ contentId, contentType }: ContentViewTrackerProps) {
  useEffect(() => {
    trackEvent({ name: "content_viewed", properties: { contentId, contentType } });
  }, [contentId, contentType]);

  return null;
}
