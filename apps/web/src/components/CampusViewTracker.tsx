'use client';

import { useEffect } from 'react';
import { API_BASE_URL } from '@/lib/api-data';

export function CampusViewTracker({
  collegeId,
  offeringId,
}: {
  collegeId: string;
  offeringId?: string;
}) {
  useEffect(() => {
    if (!collegeId) return;
    fetch(`${API_BASE_URL}/analytics/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        collegeId,
        eventType: offeringId ? 'OFFERING_VIEW' : 'PAGE_VIEW',
        offeringId: offeringId || undefined,
      }),
    }).catch(() => undefined);
  }, [collegeId, offeringId]);

  return null;
}
