export interface ResolvedLiveStream {
  provider: "youtube";
  sourceId: string;
  videoId: string;
  title: string;
  isLive?: boolean;
  publishedText?: string;
  manifestUrl: string;
  /** The publisher allows this video in YouTube's embedded player. */
  embeddable?: boolean;
  watchUrl: string;
  posterUrl?: string;
  resolvedAt: number;
  expiresAt: number;
}
