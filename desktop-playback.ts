import type { ResolvedLiveStream } from "./types";
import { buildYoutubeLiveEmbedUrl, isYoutubeEmbedUrl } from "./youtube-embed";

/** The host's report of media this runtime cannot decode; the pane reuses it for an embed it cannot. */
export const INCOMPATIBLE_CODECS = "manifestIncompatibleCodecsError";
/** AAC in MP4: the only audio YouTube serves for a live stream, in its embedded player as in its HLS. */
const AAC = 'audio/mp4; codecs="mp4a.40.2"';
/** Opus in WebM: the open audio format a video also has once YouTube processes it as a replay. */
const OPUS = 'audio/webm; codecs="opus"';

/** Whether this runtime's media pipeline accepts a type, or undefined when it cannot say. */
export type MediaTypeSupport = (type: string) => boolean | undefined;

function runtimeMediaSupport(): MediaTypeSupport {
  const source = (globalThis as { MediaSource?: { isTypeSupported?: (type: string) => boolean } }).MediaSource;
  return (type) => typeof source?.isTypeSupported === "function" ? source.isTypeSupported(type) : undefined;
}

export function isIncompatibleCodecError(message: string | null): boolean {
  return message === INCOMPATIBLE_CODECS || message?.endsWith(`: ${INCOMPATIBLE_CODECS}`) === true;
}

/**
 * Whether YouTube's embedded player can play this stream here. A Chromium built
 * without proprietary codecs, such as the one the Windows x64 desktop app
 * ships, has no AAC, and a live stream has no other audio: its player stays
 * unstarted or reports error 5, so trying it only delays the explanation.
 * Replays also carry Opus and do play there. A runtime without MediaSource
 * to ask still gets the embed.
 */
export function canPlayYoutubeEmbed(
  stream: Pick<ResolvedLiveStream, "isLive">,
  supports: MediaTypeSupport = runtimeMediaSupport(),
): boolean {
  if (supports(AAC) !== false) return true;
  return stream.isLive === false && supports(OPUS) !== false;
}

export function desktopPlaybackFailure(message: string | null, watchUrl: string) {
  return {
    message: isIncompatibleCodecError(message)
      ? "This desktop app doesn't support the video format for this stream."
      : "This stream couldn't play in the desktop app.",
    open: { label: "Open in browser", url: watchUrl },
  };
}

/**
 * The desktop plays the resolved HLS manifest directly. `useEmbed` asks for the
 * same video in YouTube's embedded player instead, for a runtime that cannot
 * decode the manifest; it applies only where the publisher allows embedding.
 * The caller checks `canPlayYoutubeEmbed` first.
 */
export function desktopMediaSource(stream: ResolvedLiveStream, origin?: string, useEmbed = false): string {
  if (!isYoutubeEmbedUrl(stream.manifestUrl) && !(useEmbed && stream.embeddable === true)) return stream.manifestUrl;
  return buildYoutubeLiveEmbedUrl(stream.videoId, { muted: true, origin, widgetReferrer: origin });
}
