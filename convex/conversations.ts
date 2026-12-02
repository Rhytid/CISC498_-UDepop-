import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import {
  getCurrentUser,
  getOrCreateConversationForListing,
  requireUser,
} from "./lib";

type Conversation = Doc<"conversations">;

// Joins the other participant and a small listing summary onto a conversation.
async function summarize(
  ctx: QueryCtx,
  conversation: Conversation,
  meId: Id<"users">,
) {
  const otherId =
    conversation.userA === meId ? conversation.userB : conversation.userA;
  const {
    unreadCountA,
    unreadCountB,
    archivedbyA,
    archivedbyB,
    ...conversationData
  } = conversation;
  const isA = conversation.userA === meId;
  const [other, listing] = await Promise.all([
    ctx.db.get(otherId),
    ctx.db.get(conversation.listingId),
  ]);
  const profilePicture = other?.profilePicture;
  let profilePictureUrl: string | null = null;
  if (profilePicture) {
    if (profilePicture.startsWith("http")) {
      profilePictureUrl = profilePicture;
    } else {
      try {
        profilePictureUrl = await ctx.storage.getUrl(profilePicture);
      } catch {
        // Older profiles may contain a stale or non-Convex image value.
      }
    }
  }
  return {
    _id: conversation._id,
    _creationTime: conversation._creationTime,
    userA: conversation.userA,
    userB: conversation.userB,
    listingId: conversation.listingId,
    lastMessage: conversation.lastMessage,

    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    archivedForMe:
      (isA ? conversation.archivedbyA : conversation.archivedbyB) ?? false,
    unreadCount:
      (isA ? conversation.unreadCountA : conversation.unreadCountB) ?? 0,
    otherUser:
      other === null
        ? null
        : {
            _id: other._id,
            username: other.username,
            firstName: other.firstName,
            lastName: other.lastName,
            profilePicture: other.profilePicture,
            profilePictureUrl,
          },
    listing:
      listing === null
        ? null
        : {
            _id: listing._id,
            ownerId: listing.ownerId,
            title: listing.title,
            price: listing.price,
            photos: listing.photos,
          },
  };
}

// My conversations, each with the other person + listing summary.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (me === null) {
      return null;
    }

    const [asA, asB] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_userA", (q) => q.eq("userA", me._id))
        .collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_userB", (q) => q.eq("userB", me._id))
        .collect(),
    ]);

    const conversations = [...asA, ...asB]
      .filter((c) => {
        const archivedForMe =
          c.userA === me._id ? c.archivedbyA : c.archivedbyB;
        return c.lastMessage && !archivedForMe;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    return await Promise.all(
      conversations.map((conversation) => summarize(ctx, conversation, me._id)),
    );
  },
});

// One conversation with its other participant + listing summary.
// (Messages themselves come from messages.list.)
export const get = query({
  args: { id: v.id("conversations") },
  handler: async (ctx, args) => {
    const me = await getCurrentUser(ctx);
    if (me === null) {
      return null;
    }
    const conversation = await ctx.db.get(args.id);
    if (conversation === null) {
      return null;
    }
    if (conversation.userA !== me._id && conversation.userB !== me._id) {
      throw new Error("You are not a participant in this conversation");
    }
    return await summarize(ctx, conversation, me._id);
  },
});

// Start (or reuse) a conversation about a listing. The seller is the other
// participant, so this is idempotent per (listing, buyer, seller).
export const startItemConvo = mutation({
  args: { listingId: v.id("listings") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const conversation = await getOrCreateConversationForListing(
      ctx,
      me,
      args.listingId,
    );
    return conversation._id;
  },
});

//Only lists people the user has a convo with
export const listBuyerCandidates = query({
  args: { listingId: v.id("listings") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const listing = await ctx.db.get(args.listingId);
    if (listing === null || listing.ownerId !== me._id) {
      throw new Error("Only the listing owner can do this");
    }

    // by_listing_pair starts with listingId, so a prefix match works
    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_listing_pair", (q) => q.eq("listingId", args.listingId))
      .collect();

    const rows = await Promise.all(
      conversations.map(async (c) => {
        const otherId = c.userA === me._id ? c.userB : c.userA;
        const other = await ctx.db.get(otherId);
        if (other === null) return null;
        return {
          conversationId: c._id,
          buyerId: other._id,
          username: other.username,
          pfp: other.profilePicture,
          lastMessage: c.lastMessage,
          updatedAt: c.updatedAt,
        };
      }),
    );

    return rows
      .filter((r) => r !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

// Mark every message from the other person in this conversation as read.
export const markRead = mutation({
  args: { id: v.id("conversations") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const conversation = await ctx.db.get(args.id);
    if (conversation === null) {
      throw new Error("Conversation not found");
    }
    if (conversation.userA !== me._id && conversation.userB !== me._id) {
      throw new Error("You are not a participant in this conversation");
    }

    const otherId =
      conversation.userA === me._id ? conversation.userB : conversation.userA;
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation_timestamp", (q) =>
        q.eq("conversationId", args.id),
      )
      .collect();
    for (const message of messages) {
      if (message.senderId === otherId && !message.read) {
        await ctx.db.patch(message._id, { read: true });
      }
    }

    await ctx.db.patch(args.id, {
      unreadCount: 0,
      ...(conversation.userA === me._id
        ? { unreadCountA: 0 }
        : { unreadCountB: 0 }),
    });
    return await ctx.db.get(args.id);
  },
});

export const archive = mutation({
  args: { id: v.id("conversations") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const conversation = await ctx.db.get(args.id);
    if (conversation === null) {
      throw new Error("Conversation not found");
    }
    if (conversation.userA !== me._id && conversation.userB !== me._id) {
      throw new Error("You are not a participant in this conversation");
    }
    await ctx.db.patch(
      args.id,
      conversation.userA === me._id
        ? { archivedbyA: true }
        : { archivedbyB: true },
    );
    return await ctx.db.get(args.id);
  },
});
//Lists the archived conversations
export const listArchived = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (me === null) return null;

    const [asA, asB] = await Promise.all([
      ctx.db
        .query("conversations")
        .withIndex("by_userA", (q) => q.eq("userA", me._id))
        .collect(),
      ctx.db
        .query("conversations")
        .withIndex("by_userB", (q) => q.eq("userB", me._id))
        .collect(),
    ]);

    const archived = [...asA, ...asB]
      .filter((c) => {
        const archivedForMe =
          c.userA === me._id ? c.archivedbyA : c.archivedbyB;
        return c.lastMessage && archivedForMe;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    return await Promise.all(archived.map((c) => summarize(ctx, c, me._id)));
  },
});
export const unarchive = mutation({
  args: { id: v.id("conversations") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const conversation = await ctx.db.get(args.id);
    if (conversation === null) {
      throw new Error("asdas");
    }
    if (conversation === null) {
      throw new Error("Conversation not found");
    }
    if (conversation.userA !== me._id && conversation.userB !== me._id) {
      throw new Error("You are not a participant in this conversation");
    }
    await ctx.db.patch(
      args.id,
      conversation.userA === me._id
        ? { archivedbyA: false }
        : { archivedbyB: false },
    );
  },
});
