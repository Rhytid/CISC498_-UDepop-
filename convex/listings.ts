import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, notify, requireUser } from "./lib";

// Fields a client may write when creating/editing a listing. Owner, sold flag
// and timestamps are derived server-side.
const listingInput = {
  title: v.string(),
  description: v.string(),
  category: v.string(),
  condition: v.optional(v.string()),
  price: v.number(),
  tags: v.array(v.string()),
  photos: v.array(v.string()),
};

// Full-text search payload, kept in sync with title/description/tags/condition.
function buildSearchText(args: {
  title: string;
  description: string;
  condition?: string;
  tags: string[];
}) {
  return [args.title, args.description, args.condition ?? "", ...args.tags]
    .join(" ")
    .toLowerCase();
}
//Adds something to the list
export const create = mutation({
  args: listingInput,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const listingId = await ctx.db.insert("listings", {
      ownerId: user._id,
      title: args.title,
      description: args.description,
      category: args.category,
      ...(args.condition !== undefined ? { condition: args.condition } : {}),
      price: args.price,
      tags: args.tags,
      photos: args.photos,
      searchText: buildSearchText(args),
      sold: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.notifications.fanOutNewListing, {
      listingId,
    });
    return listingId;
  },
});

export const list = query({
  args: {
    searchText: v.optional(v.string()),
    category: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    includeSold: v.optional(v.boolean()),
    followingOnly: v.optional(v.boolean()),
    paginationOpts: v.optional(
      v.object({ numItems: v.number(), cursor: v.union(v.string(), v.null()) }),
    ),
  },
  handler: async (ctx, args) => {
    const paginationOpts = args.paginationOpts ?? {
      numItems: 50,
      cursor: null,
    };
    const includeSold = args.includeSold ?? false;

    if (args.followingOnly) {
      const user = await getCurrentUser(ctx);
      if (user === null) {
        return {
          page: [],
          isDone: true,
          continueCursor: "0",
          followedSellerCount: 0,
        };
      }

      const follows = await ctx.db
        .query("follows")
        .withIndex("by_follower", (q) => q.eq("followerId", user._id))
        .collect();
      const followedListings = await Promise.all(
        follows.map(async ({ followingId }) => {
          const base = args.searchText
            ? ctx.db
                .query("listings")
                .withSearchIndex("search_listings", (q) =>
                  q.search("searchText", args.searchText as string).eq("sold", false),
                )
                .filter((q) => q.eq(q.field("ownerId"), followingId))
            : ctx.db
                .query("listings")
                .withIndex("by_owner_createdAt", (q) =>
                  q.eq("ownerId", followingId),
                )
                .order("desc");

          return await base
            .filter((q) => {
              const conditions = [
                q.eq(q.field("sold"), false),
                q.eq(q.field("ownerId"), followingId),
              ];
              if (args.category !== undefined) {
                conditions.push(q.eq(q.field("category"), args.category));
              }
              if (args.minPrice !== undefined) {
                conditions.push(q.gte(q.field("price"), args.minPrice));
              }
              if (args.maxPrice !== undefined) {
                conditions.push(q.lte(q.field("price"), args.maxPrice));
              }
              return q.and(...conditions);
            })
            .collect();
        }),
      );
      const listings = followedListings
        .flat()
        .sort(
          (a, b) =>
            b.createdAt - a.createdAt || b._id.localeCompare(a._id),
        );
      const cursor = paginationOpts.cursor;
      const start = cursor === null ? 0 : Number(cursor);
      if (!Number.isSafeInteger(start) || start < 0) {
        throw new Error("Invalid listings pagination cursor");
      }
      const end = start + paginationOpts.numItems;

      return {
        page: listings.slice(start, end),
        isDone: end >= listings.length,
        continueCursor: String(end),
        followedSellerCount: follows.length,
      };
    }

    const base = args.searchText
      ? ctx.db
          .query("listings")
          .withSearchIndex("search_listings", (q) =>
            q.search("searchText", args.searchText as string).eq("sold", false),
          )
      : includeSold
        ? ctx.db.query("listings").order("desc")
        : ctx.db
            .query("listings")
            .withIndex("by_sold_createdAt", (q) => q.eq("sold", false))
            .order("desc");

    const results = await base
      .filter((q) => {
        const conditions = [];
        if (args.category !== undefined) {
          conditions.push(q.eq(q.field("category"), args.category));
        }
        if (args.minPrice !== undefined) {
          conditions.push(q.gte(q.field("price"), args.minPrice));
        }
        if (args.maxPrice !== undefined) {
          conditions.push(q.lte(q.field("price"), args.maxPrice));
        }
        if (conditions.length === 0) {
          return true;
        }
        if (conditions.length === 1) {
          return conditions[0];
        }
        return q.and(...conditions);
      })
      .paginate(paginationOpts);
    return { ...results, followedSellerCount: 0 };
  },
});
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
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});
export const get = query({
  args: { id: v.id("listings") },
  handler: async (ctx, args) => {
    const listing = await ctx.db.get(args.id);
    if (listing === null) {
      return null;
    }
    const seller = await ctx.db.get(listing.ownerId);
    return {
      ...listing,
      seller:
        seller === null
          ? null
          : {
              _id: seller._id,
              username: seller.username,
              firstName: seller.firstName,
              lastName: seller.lastName,
              profilePicture: seller.profilePicture,
              location: seller.location,
              dateJoined: seller.dateJoined,
            },
    };
  },
});

// All listings by a seller -> powers /username/listings.
export const listByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("listings")
      .withIndex("by_owner_createdAt", (q) => q.eq("ownerId", args.userId))
      .order("desc")
      .collect();
  },
});

export const update = mutation({
  args: { id: v.id("listings"), ...listingInput },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { id, ...fields } = args;

    const listing = await ctx.db.get(id);
    if (listing === null) {
      throw new Error("Listing not found");
    }
    if (listing.ownerId !== user._id) {
      throw new Error("You can only edit your own listings");
    }

    await ctx.db.patch(id, {
      ...fields,
      searchText: buildSearchText(fields),
      updatedAt: Date.now(),
    });
    if (fields.price < listing.price) {
      const saves = await ctx.db.query("saved")
        .withIndex("by_listing", (q) => q.eq("listingId", id)).collect();
      for (const save of saves) {
        if (save.userId !== user._id) {
          await notify(ctx, {
            userId: save.userId,
            actorId: user._id,
            type: "price_drop",
            body: `Price dropped on "${listing.title}" to $${fields.price.toFixed(2)}.`,
            snippet: `$${listing.price.toFixed(2)} → $${fields.price.toFixed(2)}`,
            listingId: listing._id,
          });
        }
      }
    }
    return await ctx.db.get(id);
  },
});

//Function to remove a listing
export const remove = mutation({
  args: { id: v.id("listings") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const listing = await ctx.db.get(args.id);
    if (listing === null) {
      throw new Error("Listing not found");
    }
    if (listing.ownerId !== user._id) {
      throw new Error("You can only delete your own listings");
    }

    // Keep bookmarks so their owners can see that the listing was removed.
    // Future removal notifications can be emitted before deleting the listing.
    await ctx.db.delete(args.id);
    return { deleted: true };
  },
});

// Mark as sold (or un-sold) instead of hard-deleting.
export const markSold = mutation({
  args: { id: v.id("listings"), sold: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const listing = await ctx.db.get(args.id);
    if (listing === null) {
      throw new Error("Listing not found");
    }
    if (listing.ownerId !== user._id) {
      throw new Error("You can only update your own listings");
    }

    await ctx.db.patch(args.id, { sold: args.sold, updatedAt: Date.now() });
    if (listing.sold && !args.sold) {
      await ctx.scheduler.runAfter(
        0,
        internal.notifications.fanOutNewListing,
        { listingId: listing._id },
      );
    }

    // When an item sells, let everyone who saved it know.
    if (args.sold && !listing.sold) {
      const saves = await ctx.db
        .query("saved")
        .withIndex("by_listing", (q) => q.eq("listingId", args.id))
        .collect();
      for (const save of saves) {
        if (save.userId !== user._id) {
          await notify(ctx, {
            userId: save.userId,
            actorId: user._id,
            type: "sold",
            body: `"${listing.title}" was just marked as sold.`,
            listingId: listing._id,
          });
        }
      }
    }

    return await ctx.db.get(args.id);
  },
});

// Full-text search across titles/descriptions/tags.
export const search = query({
  args: {
    query: v.string(),
    includeSold: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const query = args.query.trim();
    if (query === "") {
      return [];
    }
    const base = ctx.db
      .query("listings")
      .withSearchIndex("search_listings", (q) => q.search("searchText", query));
    if (args.includeSold) {
      return await base.take(20);
    }
    return await base.filter((q) => q.eq(q.field("sold"), false)).take(20);
  },
});
