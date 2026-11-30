import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./lib";

// Current user's notifications, newest first (null when not authenticated).
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (me === null) {
      return null;
    }
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_createdAt", (q) => q.eq("userId", me._id))
      .order("desc")
      .collect();
    return await Promise.all(notifications.map(async (notification) => {
      const actor = notification.actorId ? await ctx.db.get(notification.actorId) : null;
      const listing = notification.listingId ? await ctx.db.get(notification.listingId) : null;
      const actorProfile = actor ? {
        _id: actor._id,
        firstName: actor.firstName,
        lastName: actor.lastName,
        username: actor.username,
        profilePicture: actor.profilePicture,
      } : null;
      const image = actorProfile?.profilePicture || listing?.photos[0] || null;
      const imageUrl = image && !image.startsWith("http://") && !image.startsWith("https://")
        ? await ctx.storage.getUrl(image)
        : image;
      return {
        ...notification,
        actor: actorProfile,
        listing: listing ? { _id: listing._id, title: listing.title, price: listing.price, sold: listing.sold } : null,
        imageUrl,
      };
    }));
  },
});

export const markRead = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const notification = await ctx.db.get(args.id);
    if (notification === null) {
      throw new Error("Notification not found");
    }
    if (notification.userId !== me._id) {
      throw new Error("This notification does not belong to you");
    }
    await ctx.db.patch(args.id, { read: true, readAt: notification.readAt ?? Date.now() });
    return await ctx.db.get(args.id);
  },
});

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_read_createdAt", (q) => q.eq("userId", me._id).eq("read", false))
      .collect();

    let marked = 0;
    for (const notification of notifications) {
      if (!notification.read) {
        await ctx.db.patch(notification._id, { read: true, readAt: Date.now() });
        marked += 1;
      }
    }
    return { marked };
  },
});

// Number of unread notifications for the current user.
export const unreadCount = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (me === null) {
      return 0;
    }
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_read_createdAt", (q) => q.eq("userId", me._id).eq("read", false))
      .collect();
    return notifications.length;
  },
});

export const toggleRead = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const notification = await ctx.db.get(args.id);
    if (!notification || notification.userId !== me._id) {
      throw new Error("Notification not found");
    }
    await ctx.db.patch(args.id, {
      read: !notification.read,
      readAt: notification.read ? undefined : Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("notifications") },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const notification = await ctx.db.get(args.id);
    if (!notification || notification.userId !== me._id) {
      throw new Error("Notification not found");
    }
    await ctx.db.delete(args.id);
  },
});
