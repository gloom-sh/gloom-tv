import type { ResolvedLiveStream } from "./types";
import { buildYoutubeLiveEmbedUrl, isYoutubeEmbedUrl } from "./youtube-embed";

const INCOMPATIBLE_CODECS = "manifestIncompatibleCodecsError";

export function isIncompatibleCodecError(message: string | null): boolean {
  return message === INCOMPATIBLE_CODECS || message?.endsWith(`: ${INCOMPATIBLE_CODECS}`) === true;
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
 */
export function desktopMediaSource(stream: ResolvedLiveStream, origin?: string, useEmbed = false): string {
  if (!isYoutubeEmbedUrl(stream.manifestUrl) && !(useEmbed && stream.embeddable === true)) return stream.manifestUrl;
  return buildYoutubeLiveEmbedUrl(stream.videoId, { muted: true, origin, widgetReferrer: origin });
}
