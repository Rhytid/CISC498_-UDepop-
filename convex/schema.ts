import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,

  users: defineTable({
    email: v.string(),
    username: v.string(),
    firstName: v.string(),
    lastName: v.string(),

    dateJoined: v.number(),
    bio: v.string(),
    location: v.string(),
    profilePicture: v.string(),

    defaultListingSort: v.optional(
      v.union(
        v.literal("newest"),
        v.literal("oldest"),
        v.literal("priceLow"),
        v.literal("priceHigh"),
      )
    ),

    showLocation: v.optional(v.boolean()),
  })
    .index("by_username", ["username"])
    .searchIndex("search_username", { searchField: "username" })
    .searchIndex("search_firstName", { searchField: "firstName" })
    .searchIndex("search_lastName", { searchField: "lastName" }),

  listings: defineTable({
    ownerId: v.id("users"),

    price: v.number(),
    title: v.string(),
    description: v.string(),
    category: v.string(),
    condition: v.optional(v.string()),
    tags: v.array(v.string()),
    photos: v.array(v.string()),
    // Denormalized "title + description + tags" for full-text search.
    searchText: v.string(),
    // Soft-delete marker used by markSold (keeps sold items out of `list`).
    sold: v.boolean(),

    //Replace this with the actual call
    followingOnly: v.optional(v.any()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner_createdAt", ["ownerId", "createdAt"])
    .index("by_sold_createdAt", ["sold", "createdAt"])
    .searchIndex("search_listings", {
      searchField: "searchText",
      filterFields: ["sold"],
    }),

  saved: defineTable({
    userId: v.id("users"),
    listingId: v.id("listings"),
    savedAt: v.number(),
  })
    .index("by_user_listing", ["userId", "listingId"])
    // Reverse lookup for future listing price/availability notifications.
    .index("by_listing", ["listingId"]),

  conversations: defineTable({
    userA: v.id("users"),
    userB: v.id("users"),
    listingId: v.id("listings"),

    lastMessage: v.string(),
    // Kept for older callers; per-participant counts drive current UI badges.
    unreadCount: v.number(),
    unreadCountA: v.optional(v.number()),
    unreadCountB: v.optional(v.number()),

    // Existing deployments may still have per-participant archive flags.
    archived: v.optional(v.boolean()),
    archivedbyA: v.optional(v.boolean()),
    archivedbyB: v.optional(v.boolean()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userA", ["userA"])
    .index("by_userB", ["userB"])
    .index("by_listing_pair", ["listingId", "userA", "userB"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    body: v.string(),
    timestamp: v.number(),
    read: v.boolean(),
    messageType: v.string(),
    linkLabel: v.optional(v.string()),
    linkPath: v.optional(v.string()), // "text" | "image" | "system"
  }).index("by_conversation_timestamp", ["conversationId", "timestamp"]),

  reviews: defineTable({
    raterId: v.id("users"),
    rateeId: v.id("users"),
    listingId: v.id("listings"),

    score: v.number(), // 1-5
    comment: v.string(),

    createdAt: v.number(),
  })
    .index("by_ratee", ["rateeId"])
    .index("by_rater", ["raterId"])
    .index("by_rater_ratee_listing", ["raterId", "rateeId", "listingId"]),

  follows: defineTable({
    followerId: v.id("users"),
    followingId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_follower", ["followerId"])
    .index("by_following", ["followingId"])
    .index("by_pair", ["followerId", "followingId"]),

  notifications: defineTable({
    userId: v.id("users"), // recipient
    actorId: v.optional(v.id("users")),
    type: v.string(), // "message" | "review" | "price_drop" | "sold" | "follow" | "NEW_LISTING"
    body: v.string(),
    snippet: v.optional(v.string()),
    listingId: v.optional(v.id("listings")),
    conversationId: v.optional(v.id("conversations")),
    entityId: v.optional(v.string()),
    targetPath: v.optional(v.string()),
    read: v.boolean(),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user_createdAt", ["userId", "createdAt"])
    .index("by_user_read_createdAt", ["userId", "read", "createdAt"]),
});
