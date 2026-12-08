import { useState, type FormEvent } from 'react';
import { getRayfinClient } from '@/lib/rayfin-client';

const SAFE_FILENAME = /[^a-zA-Z0-9._-]+/gu;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export function DesignSubmission({
  ownerId,
  onSubmitted,
}: {
  ownerId: string;
  onSubmitted: () => void;
}) {
  const [name, setName] = useState('');
  const [story, setStory] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !file || !rulesAccepted || pending) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setError('Choose a PNG or JPEG image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('The image must be 25 MB or smaller.');
      return;
    }

    setPending(true);
    setError(null);
    setSaved(false);
    const objectPath = `${crypto.randomUUID()}-${file.name.replace(SAFE_FILENAME, '-')}`;
    let uploaded = false;
    try {
      const client = await getRayfinClient();
      await client.storage.ShoeDesignImage.upload(objectPath, file, {
        contentType: file.type,
      });
      uploaded = true;
      await client.data.ShoeDesign.create({
        name: trimmedName,
        story: story.trim(),
        image_path: objectPath,
        owner_id: ownerId,
        createdAt: new Date(),
      });
      setName('');
      setStory('');
      setFile(null);
      setRulesAccepted(false);
      setSaved(true);
      onSubmitted();
    } catch (submitError) {
      let cleanupMessage = '';
      if (uploaded) {
        try {
          await (await getRayfinClient()).storage.ShoeDesignImage.delete(objectPath);
        } catch (cleanupError) {
          console.error('The uploaded shoe image could not be removed.', cleanupError);
          cleanupMessage = ' The uploaded image may need to be removed by an administrator.';
        }
      }
      console.error('The shoe design could not be submitted.', submitError);
      setError(
        `The design could not be submitted. Confirm the image is a PNG or JPEG and try again.${cleanupMessage}`
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-500">
      <div className="grid gap-500 sm:grid-cols-2">
        <div className="grid gap-200">
          <label htmlFor="design-name" className="text-300 font-semibold">
            Design name
          </label>
          <input
            id="design-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={99}
            required
            placeholder="Give your design a name"
            className="h-11 rounded-lg border border-input bg-background px-300 text-300 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-200 text-muted-foreground">99 characters maximum.</span>
        </div>
        <div className="grid gap-200">
          <label htmlFor="design-file" className="text-300 font-semibold">
            Shoe design image
          </label>
          <input
            id="design-file"
            type="file"
            accept="image/png,image/jpeg"
            required
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="min-h-11 rounded-lg border border-input bg-background px-300 py-200 text-300 file:mr-300 file:rounded-full file:border-0 file:bg-secondary file:px-300 file:py-100 file:text-200 file:font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-200 text-muted-foreground">
            PNG or JPEG, up to 25 MB.
          </span>
        </div>
      </div>
      <div className="grid gap-200">
        <label htmlFor="design-story" className="text-300 font-semibold">
          Tell the story of your design (optional)
        </label>
        <textarea
          id="design-story"
          value={story}
          onChange={(event) => setStory(event.target.value)}
          maxLength={2000}
          rows={4}
          className="rounded-lg border border-input bg-background px-300 py-200 text-300 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="What inspired your design?"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-300 rounded-lg border border-border bg-background p-400">
        <input
          type="checkbox"
          checked={rulesAccepted}
          onChange={(event) => setRulesAccepted(event.target.checked)}
          required
          className="mt-100 size-5 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span className="text-300 leading-300">
          I confirm this design follows the contest rules: no product names,
          logos, or trademarks; positive and inclusive content; bold, solid
          graphics; and no edits to laces or soles.
        </span>
      </label>
      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 p-300 text-300 text-destructive">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="rounded-lg bg-primary/10 p-300 text-300 text-primary">
          Your design is in the gallery.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || !file || !rulesAccepted}
        className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-600 text-300 font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? 'Submitting…' : 'Submit design'}
      </button>
    </form>
  );
}
