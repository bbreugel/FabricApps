import { useEffect, useState } from 'react';

import { getRayfinClient } from '@/lib/rayfin-client';

type Preview =
  | { imagePath: string; status: 'loading' }
  | { imagePath: string; status: 'ready'; url: string }
  | { imagePath: string; status: 'error' };

export function ShoeArtwork({
  imagePath,
  name,
}: {
  imagePath: string;
  name: string;
}) {
  const [preview, setPreview] = useState<Preview>({
    imagePath,
    status: 'loading',
  });

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    void (async () => {
      try {
        const client = await getRayfinClient();
        const result = await client.storage.ShoeDesignImage.download(imagePath);
        const response = new Response(
          result.stream,
          result.contentType ? { headers: { 'Content-Type': result.contentType } } : undefined
        );
        const image = await response.blob();
        if (!image.type.startsWith('image/')) {
          throw new Error('Stored file is not an image');
        }
        objectUrl = URL.createObjectURL(image);
        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setPreview({ imagePath, status: 'ready', url: objectUrl });
      } catch {
        if (!cancelled) setPreview({ imagePath, status: 'error' });
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imagePath]);

  if (preview.imagePath !== imagePath || preview.status === 'loading') {
    return (
      <div
        aria-label={`Loading ${name}`}
        className="flex aspect-video items-center justify-center bg-muted text-muted-foreground"
      >
        <span className="animate-pulse text-300">Loading design…</span>
      </div>
    );
  }

  if (preview.status === 'error') {
    return (
      <div className="flex aspect-video items-center justify-center bg-muted px-400 text-center text-300 text-muted-foreground">
        Preview unavailable. Check your connection or try again.
      </div>
    );
  }

  return (
    <div className="flex aspect-video items-center justify-center overflow-hidden bg-muted p-400">
      <img
        src={preview.url}
        alt={name}
        className="h-full w-full object-contain"
      />
    </div>
  );
}
