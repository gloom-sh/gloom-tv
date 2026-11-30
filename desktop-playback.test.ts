import { expect, test } from "bun:test";
import { TV_CHANNELS } from "./channels";
import { canPlayYoutubeEmbed, desktopMediaSource, desktopPlaybackFailure, isIncompatibleCodecError } from "./desktop-playback";
import { fallbackTvStream } from "./youtube-embed";

const embed = fallbackTvStream(TV_CHANNELS[0], { videoId: "abcdefghijk" });

test("a resolved HLS source goes to the host unchanged", () => {
  const manifestUrl = "https://manifest.googlevideo.com/live.m3u8";
  const stream = { ...embed, manifestUrl };
  expect(desktopMediaSource(stream)).toBe(manifestUrl);
  expect(desktopMediaSource(stream, "https://example.com")).toBe(manifestUrl);
});

test("the embed replaces direct HLS only when requested and the publisher allows embedding", () => {
  const hls = { ...embed, manifestUrl: "https://manifest.googlevideo.com/live.m3u8" };
  expect(desktopMediaSource({ ...hls, embeddable: true })).toBe(hls.manifestUrl);
  const src = new URL(desktopMediaSource({ ...hls, embeddable: true }, undefined, true));
  expect(`${src.origin}${src.pathname}`).toBe("https://www.youtube.com/embed/abcdefghijk");
  expect(src.searchParams.get("mute")).toBe("1");
  expect(desktopMediaSource({ ...hls, embeddable: false }, undefined, true)).toBe(hls.manifestUrl);
  expect(desktopMediaSource(hls, undefined, true)).toBe(hls.manifestUrl);
});

test("a resolved embed remains available with or without an HTTP origin", () => {
  expect(desktopMediaSource(embed)).toBe(embed.manifestUrl);
  const src = new URL(desktopMediaSource(embed, "https://example.com"));
  expect(src.pathname).toBe("/embed/abcdefghijk");
  expect(src.searchParams.get("mute")).toBe("1");
  expect(src.searchParams.get("origin")).toBe("https://example.com");
});

test("an incompatible manifest offers a direct watch link without exposing the raw error", () => {
  const error = "Stream playback failed: manifestIncompatibleCodecsError";
  expect(isIncompatibleCodecError(error)).toBe(true);
  expect(desktopPlaybackFailure(error, embed.watchUrl)).toEqual({
    message: "This desktop app doesn't support the video format for this stream.",
    open: { label: "Open in browser", url: "https://www.youtube.com/watch?v=abcdefghijk" },
  });
});

test("other media failures remain eligible for recovery without exposing internal details", () => {
  const error = "Stream playback failed: manifestLoadError";
  expect(isIncompatibleCodecError(error)).toBe(false);
  expect(desktopPlaybackFailure(error, embed.watchUrl).message).toBe("This stream couldn't play in the desktop app.");
});

// MediaSource answers of a Chromium built without proprietary codecs, as in the Windows x64 desktop app.
const openCodecsOnly = (type: string) => !/^(?:audio|video)\/mp4; codecs="(?:mp4a|avc1)/.test(type);

test("a live stream skips the embedded player on a runtime without AAC, its only audio", () => {
  expect(canPlayYoutubeEmbed({ isLive: true }, openCodecsOnly)).toBe(false);
  expect(canPlayYoutubeEmbed({}, openCodecsOnly)).toBe(false);
  expect(canPlayYoutubeEmbed({ isLive: true }, () => true)).toBe(true);
});

test("a replay keeps the embedded player when the runtime decodes Opus or AAC", () => {
  expect(canPlayYoutubeEmbed({ isLive: false }, openCodecsOnly)).toBe(true);
  expect(canPlayYoutubeEmbed({ isLive: false }, (type) => type.startsWith("audio/mp4"))).toBe(true);
  expect(canPlayYoutubeEmbed({ isLive: false }, () => false)).toBe(false);
});

test("the runtime's own MediaSource decides, and a runtime without one still gets the embed", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "MediaSource");
  try {
    Reflect.deleteProperty(globalThis, "MediaSource");
    expect(canPlayYoutubeEmbed({ isLive: true })).toBe(true);
    Object.defineProperty(globalThis, "MediaSource", {
      configurable: true, writable: true, value: { isTypeSupported: openCodecsOnly },
    });
    expect(canPlayYoutubeEmbed({ isLive: true })).toBe(false);
    expect(canPlayYoutubeEmbed({ isLive: false })).toBe(true);
  } finally {
    if (original) Object.defineProperty(globalThis, "MediaSource", original);
    else Reflect.deleteProperty(globalThis, "MediaSource");
  }
});
