import type { Doc } from "@convex/_generated/dataModel";

let preview: Doc<"listings"> | null = null;

export function cacheListingPreview(listing: Doc<"listings">) {
  preview = listing;
}

export function takeListingPreview(
  listingId: string,
): Doc<"listings"> | null {
  if (preview?._id !== listingId) return null;
  const cached = preview;
  preview = null;
  return cached;
}
