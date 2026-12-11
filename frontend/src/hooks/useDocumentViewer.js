import { useState, useCallback } from 'react';

export function useDocumentViewer(authFetch, showToast) {
  const [previewDoc, setPreviewDoc] = useState(null);

  const viewDoc = useCallback(
    async (storageKey, meta = {}) => {
      if (!storageKey) {
        showToast?.('File key is missing for this document', 'error');
        return;
      }
      try {
        const res = await authFetch(
          `/api/upload/view-url?key=${encodeURIComponent(storageKey)}&inline=true`,
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          showToast?.(data.detail || 'Could not retrieve document preview', 'error');
          return;
        }
        const { url } = await res.json();
        setPreviewDoc({
          url,
          downloadUrl: url.replace(/([&?])inline=true\b/, '$1inline=false'),
          storageKey,
          filename: meta.filename || storageKey,
          subtitle: meta.subtitle || '',
        });
      } catch {
        showToast?.('Network error opening document', 'error');
      }
    },
    [authFetch, showToast],
  );

  const closePreview = useCallback(() => setPreviewDoc(null), []);

  return { previewDoc, viewDoc, closePreview };
}
