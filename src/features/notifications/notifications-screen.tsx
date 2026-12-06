import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { router, type Href } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useTheme } from "@/shared/hooks/use-theme";

type Notification = NonNullable<ReturnType<typeof useQuery<typeof api.notifications.list>>> extends (infer T)[] | null ? T : never;

function relativeTime(timestamp: number) {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return new Date(timestamp).toLocaleDateString();
}

function notificationIcon(type: string): keyof typeof Ionicons.glyphMap {
  if (type === "review") return "star";
  if (type === "follow") return "person-add";
  if (type === "NEW_LISTING") return "pricetag";
  if (type === "price_drop") return "pricetag";
  if (type === "sold") return "checkmark";
  return "chatbubble";
}

function destination(item: Notification): Href | null {
  if (item.targetPath) return item.targetPath as Href;
  if (item.conversationId) {
    return { pathname: "/messages", params: { conversationId: item.conversationId } };
  }
  if (item.type === "review" && item.actorId) {
    return { pathname: "/a-user", params: { id: item.actorId } };
  }
  if (item.type === "follow" && item.actorId) {
    return { pathname: "/a-user", params: { id: item.actorId } };
  }
  if (item.listingId) {
    return { pathname: "/listing-details", params: { id: item.listingId } };
  }
  return null;
}

export default function NotificationsScreen() {
  const theme = useTheme();
  const notifications = useQuery(api.notifications.list);
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const toggleRead = useMutation(api.notifications.toggleRead);
  const removeNotification = useMutation(api.notifications.remove);
  const [menuItem, setMenuItem] = useState<Notification | null>(null);
  const [markAllHovered, setMarkAllHovered] = useState(false);

  const { unread, earlier } = useMemo(() => {
    const rows = notifications ?? [];
    return {
      unread: rows.filter((item) => !item.read),
      earlier: rows.filter((item) => item.read),
    };
  }, [notifications]);

  const openNotification = async (item: Notification) => {
    if (!item.read) await markRead({ id: item._id as Id<"notifications"> });
    const href = destination(item);
    if (href) router.push(href);
  };

  const renderRow = (item: Notification) => {
    const actorName = item.actor
      ? `${item.actor.firstName} ${item.actor.lastName}`.trim()
      : "UDepop";
    const action = item.type === "review"
      ? "left you a review"
      : item.type === "follow"
        ? "started following you"
      : item.type === "NEW_LISTING"
        ? "published a new listing"
      : item.type === "price_drop"
        ? "lowered the price on"
        : item.type === "sold"
          ? "marked as sold"
          : "sent you a message";
    const subject = item.listing?.title ? ` “${item.listing.title}”` : "";
    const copy = item.type === "message" && item.snippet
      ? item.snippet
      : item.type === "review" && item.snippet
        ? item.snippet
        : item.type === "price_drop" && item.snippet
          ? item.snippet
          : "";
    return (
      <View
        key={item._id}
        style={[
          styles.row,
          { backgroundColor: item.read ? theme.background : theme.backgroundElement },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.body}, ${relativeTime(item.createdAt)}`}
          onPress={() => void openNotification(item)}
          style={({ pressed }) => [
            styles.rowMain,
            pressed && { backgroundColor: theme.secondary },
          ]}
        >
          <View style={styles.avatarWrap}>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.primary }]}>
                <Ionicons name="notifications" size={23} color={theme.textLight} />
              </View>
            )}
            <View style={[styles.typeBadge, { backgroundColor: theme.accent }]}>
              <Ionicons name={notificationIcon(item.type)} size={12} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.copy}>
            <Text numberOfLines={2} style={[styles.message, { color: theme.text }]}>
              <Text style={styles.actor}>{actorName}</Text>{` ${action}${subject}`}
            </Text>
            {copy ? <Text numberOfLines={1} style={[styles.snippet, { color: theme.primary }]}>{copy}</Text> : null}
            <Text style={styles.timestamp}>{relativeTime(item.createdAt)}</Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notification options"
          onPress={() => setMenuItem(item)}
          style={styles.moreButton}
        >
          <Ionicons name="ellipsis-horizontal" size={21} color="#555555" />
        </Pressable>
      </View>
    );
  };

  const menuAction = async (action: "toggle" | "delete") => {
    if (!menuItem) return;
    const id = menuItem._id as Id<"notifications">;
    setMenuItem(null);
    if (action === "toggle") await toggleRead({ id });
    else await removeNotification({ id });
  };

  if (notifications === undefined) {
    return (
      <View style={[styles.page, { backgroundColor: theme.background }]}>
        <View style={[styles.panel, { backgroundColor: theme.background, borderColor: "#111111" }]}>
          <View style={styles.center}><ActivityIndicator color={theme.primary} /></View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={[styles.panel, { backgroundColor: theme.background, borderColor: "#111111" }]}>
        <View style={[styles.header, { borderBottomColor: "#111111" }]}>
          <Text style={[styles.title, { color: theme.text }]}>Notifications</Text>
          {unread.length > 0 && (
            <Pressable
              onPress={() => void markAllRead()}
              onHoverIn={() => setMarkAllHovered(true)}
              onHoverOut={() => setMarkAllHovered(false)}
              accessibilityRole="button"
              style={[
                styles.markAllButton,
                {
                  borderColor: theme.primary,
                  backgroundColor: markAllHovered ? theme.primary : "transparent",
                },
              ]}
            >
              <Text style={[styles.markAll, { color: markAllHovered ? theme.textLight : theme.primary }]}>Mark all as read</Text>
            </Pressable>
          )}
        </View>
        {notifications === null ? (
          <View style={styles.empty}><Ionicons name="lock-closed-outline" size={34} color="#555555" /><Text style={{ color: theme.text }}>Sign in to view your notifications.</Text></View>
        ) : notifications.length === 0 ? (
          <View style={styles.empty}><Ionicons name="notifications-outline" size={40} color="#555555" /><Text style={[styles.emptyTitle, { color: theme.text }]}>You’re all caught up</Text><Text style={styles.emptyMessage}>New messages, reviews, and listing updates will show here.</Text></View>
        ) : (
          <ScrollView contentContainerStyle={styles.feed}>
            {unread.length > 0 && <Text style={[styles.sectionTitle, { color: theme.text }]}>New</Text>}
            {unread.map(renderRow)}
            {earlier.length > 0 && <Text style={[styles.sectionTitle, { color: theme.text }]}>Earlier</Text>}
            {earlier.map(renderRow)}
          </ScrollView>
        )}
      </View>
      <Modal transparent visible={menuItem !== null} animationType="fade" onRequestClose={() => setMenuItem(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuItem(null)}>
          <View style={[styles.menu, { backgroundColor: theme.background }]}>
            <Pressable style={styles.menuAction} onPress={() => void menuAction("toggle")}>
              <Ionicons name={menuItem?.read ? "mail-unread-outline" : "mail-open-outline"} size={20} color={theme.text} />
              <Text style={[styles.menuText, { color: theme.text }]}>{menuItem?.read ? "Mark as unread" : "Mark as read"}</Text>
            </Pressable>
            <Pressable style={styles.menuAction} onPress={() => void menuAction("delete")}>
              <Ionicons name="trash-outline" size={20} color={theme.accentDark} />
              <Text style={[styles.menuText, { color: theme.accentDark }]}>Delete notification</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: 0, padding: 20 },
  panel: { flex: 1, minHeight: 0, borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  header: { minHeight: 76, paddingHorizontal: 22, paddingVertical: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  markAllButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  markAll: { fontSize: 14, fontWeight: "700" },
  feed: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 24, alignSelf: "center", width: "100%", maxWidth: 850 },
  sectionTitle: { fontSize: 17, fontWeight: "800", paddingHorizontal: 6, paddingTop: 12, paddingBottom: 7 },
  row: { minHeight: 88, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 8, gap: 8, borderWidth: 1, borderColor: "#A9A19C", borderRadius: 12, marginBottom: 8, overflow: "hidden" },
  rowMain: { flex: 1, minWidth: 0, minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 9, paddingHorizontal: 6, paddingVertical: 4 },
  avatarWrap: { width: 58, height: 58, position: "relative" },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#D8D8D8" },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  typeBadge: { position: "absolute", right: -2, bottom: -1, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, minWidth: 0, justifyContent: "center", gap: 3 },
  message: { fontSize: 15, lineHeight: 20 },
  actor: { fontWeight: "800" },
  snippet: { fontSize: 13, lineHeight: 17 },
  timestamp: { fontSize: 12, color: "#555555" },
  moreButton: { width: 38, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700" },
  emptyMessage: { color: "#555555", textAlign: "center" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.25)", justifyContent: "flex-end", padding: 14 },
  menu: { width: "100%", maxWidth: 480, alignSelf: "center", borderRadius: 16, padding: 8, marginBottom: 12, elevation: 8 },
  menuAction: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12 },
  menuText: { fontSize: 15, fontWeight: "600" },
});
