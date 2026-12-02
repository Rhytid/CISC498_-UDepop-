import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export type User = Doc<"users">;

// Resolves the user document for the current Convex Auth session.
// Returns null when the request is unauthenticated (or no user exists yet).
export async function getCurrentUser(
  ctx: QueryCtx | MutationCtx,
): Promise<User | null> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) {
    return null;
  }
  return await ctx.db.get(userId);
}

// Like getCurrentUser but throws for unauthenticated requests.
// Used by every mutation (and query) that requires a logged-in user.
export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<User> {
  const user = await getCurrentUser(ctx);
  if (user === null) {
    throw new Error("Not authenticated");
  }
  return user;
}

// Canonical ordering of a conversation's two participants so that the
// "same" pair of users always produces the same (userA, userB).
export function orderPair<T extends string>(
  a: T,
  b: T,
): { userA: T; userB: T } {
  return a < b ? { userA: a, userB: b } : { userA: b, userB: a };
}

export async function getOrCreateConversationForListing(
  ctx: MutationCtx,
  user: User,
  listingId: Id<"listings">,
): Promise<Doc<"conversations">> {
  const listing = await ctx.db.get(listingId);
  if (listing === null) {
    throw new Error("Listing not found");
  }
  if (listing.ownerId === user._id) {
    throw new Error("You can't message yourself about your own listing");
  }

  const { userA, userB } = orderPair(user._id, listing.ownerId);
  const existing = await ctx.db
    .query("conversations")
    .withIndex("by_listing_pair", (q) =>
      q.eq("listingId", listingId).eq("userA", userA).eq("userB", userB),
    )
    .first();
  if (existing !== null) {
    return existing;
  }

  const now = Date.now();
  const id = await ctx.db.insert("conversations", {
    userA,
    userB,
    listingId,
    lastMessage: "",
    unreadCount: 0,
    unreadCountA: 0,
    unreadCountB: 0,
    archivedbyA: false,
    archivedbyB: false,
    createdAt: now,
    updatedAt: now,
  });
  const created = await ctx.db.get(id);
  if (created === null) {
    throw new Error("Could not create conversation");
  }
  return created;
}

// Inserts an in-app notification for a user. Called from other mutations
// (messages.send, reviews.create, listings.markSold).
export async function notify(
  ctx: MutationCtx,
  args: {
    userId: Id<"users">;
    actorId?: Id<"users">;
    type: "message" | "review" | "price_drop" | "sold" | "follow" | "NEW_LISTING";
    body: string;
    snippet?: string;
    listingId?: Id<"listings">;
    conversationId?: Id<"conversations">;
    entityId?: string;
    targetPath?: string;
  },
) {
  await ctx.db.insert("notifications", {
    userId: args.userId,
    ...(args.actorId ? { actorId: args.actorId } : {}),
    type: args.type,
    body: args.body,
    ...(args.snippet ? { snippet: args.snippet } : {}),
    listingId: args.listingId,
    conversationId: args.conversationId,
    ...(args.entityId ? { entityId: args.entityId } : {}),
    ...(args.targetPath ? { targetPath: args.targetPath } : {}),
    read: false,
    createdAt: Date.now(),
    readAt: Date.now(),
  });
}
