"use client";

import { useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { cancelMediaUpload, deleteOwnedMedia, finalizeMediaUpload, prepareMediaUpload } from "../media/actions";
import { uploadMediaFile } from "../../lib/media/browser-uploader";
import { IMAGE_MIME_TYPES, MEDIA_SIZE_LIMITS, VIDEO_MIME_TYPES, type MediaKind, type SupportedMediaType } from "../../lib/media/types";
import { createPost } from "./actions";

export function PostComposer({ signedIn }: { signedIn: boolean }) {
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    if (selected.length === 0) return;
    const hasVideo = selected.some((file) => VIDEO_MIME_TYPES.includes(file.type as SupportedMediaType));
    const allowedCount = hasVideo ? selected.length === 1 : selected.length <= 4;
    const valid = allowedCount && selected.every((file) => {
      const kind: MediaKind = VIDEO_MIME_TYPES.includes(file.type as SupportedMediaType) ? "video" : "image";
      const mimeAllowed = kind === "video"
        ? VIDEO_MIME_TYPES.includes(file.type as SupportedMediaType)
        : IMAGE_MIME_TYPES.includes(file.type as SupportedMediaType);
      return mimeAllowed && file.size > 0 && file.size <= MEDIA_SIZE_LIMITS[kind];
    });
    if (!valid) {
      setNotice("Attach up to 4 images or one video. Images can be 10 MB each; videos can be 25 MB.");
      event.currentTarget.value = "";
      return;
    }
    setFiles(selected);
    setNotice("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedBody = body;
    const submittedFiles = files;
    const anonymousChoice = anonymous;
    setNotice("");
    startTransition(async () => {
      const mediaIds: string[] = [];
      try {
        for (const [index, file] of submittedFiles.entries()) {
          const mediaKind: MediaKind = VIDEO_MIME_TYPES.includes(file.type as SupportedMediaType) ? "video" : "image";
          setNotice(`Preparing media ${index + 1} of ${submittedFiles.length}…`);
          const prepared = await prepareMediaUpload({ mediaKind, mimeType: file.type, byteSize: file.size });
          if (!prepared.intent) throw new Error(prepared.error ?? "We couldn't prepare this file.");

          const upload = await uploadMediaFile(prepared.intent, file);
          if (!upload.ok) {
            await cancelMediaUpload(prepared.intent.mediaId);
            throw new Error(upload.message ?? "The upload failed.");
          }
          const finalized = await finalizeMediaUpload(prepared.intent.mediaId);
          if (!finalized.ok || !finalized.mediaId) {
            await cancelMediaUpload(prepared.intent.mediaId);
            throw new Error(finalized.error ?? "We couldn't verify this file.");
          }
          mediaIds.push(finalized.mediaId);
        }

        setNotice("Sharing your post…");
        const result = await createPost({ body: submittedBody, anonymous: anonymousChoice, mediaIds });
        if (!result.ok) {
          await Promise.all(mediaIds.map((mediaId) => deleteOwnedMedia(mediaId)));
          setNotice(result.message);
          return;
        }
        setBody("");
        setFiles([]);
        setNotice(result.message);
        window.location.reload();
      } catch (error) {
        await Promise.all(mediaIds.map((mediaId) => deleteOwnedMedia(mediaId)));
        setNotice(error instanceof Error ? error.message : "We couldn't share that post. Please try again.");
      }
    });
  }

  if (!signedIn) return <p className="live-feed-compose-prompt"><a href="/auth?mode=login&returnTo=%2Ffeed">Sign in</a> to share with your campus.</p>;

  return (
    <form className="live-feed-composer" onSubmit={submit}>
      <label htmlFor="post-body">What’s happening on campus?</label>
      <textarea id="post-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={10000} rows={3} />
      <label className="live-feed-media-picker" htmlFor="post-media">Add photos or a video <span>Images up to 10 MB · one video up to 25 MB</span></label>
      <input className="live-feed-file-input" id="post-media" type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm" multiple capture="environment" onChange={chooseFiles} disabled={pending} />
      {files.length > 0 && <ul className="live-feed-selected-files" aria-label="Selected media">{files.map((file) => <li key={`${file.name}-${file.size}`}>{file.name}<span>{Math.ceil(file.size / 1024 / 1024)} MB</span></li>)}</ul>}
      <div className="live-feed-composer-footer">
        <label className="live-feed-anon-choice"><input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} disabled={pending} /> Post anonymously</label>
        <button className="live-feed-more" type="submit" disabled={pending || (!body.trim() && files.length === 0)}>{pending ? "Sharing…" : "Share post"}</button>
      </div>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}
