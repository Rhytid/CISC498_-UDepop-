import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, notify, requireUser } from "./lib";

export const summary = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (user === null) return null;

    const [followers, following, me] = await Promise.all([
      ctx.db
        .query("follows")
        .withIndex("by_following", (q) => q.eq("followingId", args.userId))
        .collect(),
      ctx.db
        .query("follows")
        .withIndex("by_follower", (q) => q.eq("followerId", args.userId))
        .collect(),
      getCurrentUser(ctx),
    ]);

    const relationship = me && me._id !== args.userId
      ? await ctx.db
          .query("follows")
          .withIndex("by_pair", (q) =>
            q.eq("followerId", me._id).eq("followingId", args.userId),
          )
          .first()
      : null;

    return {
      followers: followers.length,
      following: following.length,
      isFollowing: relationship !== null,
      isSelf: me?._id === args.userId,
    };
  },
});

export const followingIds = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (me === null) return [];
    const follows = await ctx.db
      .query("follows")
      .withIndex("by_follower", (q) => q.eq("followerId", me._id))
      .collect();
    return follows.map((follow) => follow.followingId);
  },
});

export const follow = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    if (me._id === args.userId) {
      throw new Error("You cannot follow yourself");
    }
    const target = await ctx.db.get(args.userId);
    if (target === null) throw new Error("User not found");

    const existing = await ctx.db
      .query("follows")
      .withIndex("by_pair", (q) =>
        q.eq("followerId", me._id).eq("followingId", args.userId),
      )
      .first();
    if (existing !== null) return { followed: true, created: false };

    await ctx.db.insert("follows", {
      followerId: me._id,
      followingId: args.userId,
      createdAt: Date.now(),
    });
    await notify(ctx, {
      userId: args.userId,
      actorId: me._id,
      type: "follow",
      body: `${me.firstName} ${me.lastName} started following you.`,
      snippet: `@${me.username}`,
      targetPath: `/a-user?id=${me._id}`,
    });

    return { followed: true, created: true };
  },
});

export const unfollow = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const existing = await ctx.db
      .query("follows")
      .withIndex("by_pair", (q) =>
        q.eq("followerId", me._id).eq("followingId", args.userId),
      )
      .first();
    if (existing !== null) await ctx.db.delete(existing._id);
    return { followed: false };
  },
});
