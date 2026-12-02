// MessagesPage supplies its data and opens the selected chat.
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useTheme } from "@/shared/hooks/use-theme";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import type { Conversation } from "../types";
import { ConversationCard } from "./conversation-card";
import { ConversationSearch } from "./conversation-search";

export function ConversationList({
  conversations,
  loading,
  search,
  onSearchChange,
  selectedId,
  photoUrls,
  refreshing,
  isMobile,
  onRefresh,
  onSelect,
}: {
  conversations?: Conversation[] | null;
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  selectedId?: string;
  photoUrls?: Record<string, string | null>;
  refreshing: boolean;
  isMobile: boolean;
  onRefresh: () => void;
  onSelect: (id: Conversation["_id"]) => void;
}) {
  const theme = useTheme();
  const normalizedSearch = search.trim().toLocaleLowerCase();

  // Archive toggle: the inbox comes from the `conversations` prop, the
  // archived view subscribes to its own query only while it's open.
  const [showArchived, setShowArchived] = useState(false);
  const archived = useQuery(
    api.conversations.listArchived,
    showArchived ? {} : "skip",
  );

  const source: Conversation[] | null | undefined = showArchived
    ? archived
    : conversations;
  const isLoading = showArchived ? archived === undefined : loading;

  const filtered = (source ?? []).filter((conversation) => {
    if (!normalizedSearch) {
      return true;
    }

    return [
      conversation.otherUser?.firstName,
      conversation.otherUser?.lastName,
      conversation.otherUser?.username,
      conversation.listing?.title,
      conversation.lastMessage,
    ]
      .filter(Boolean)
      .some((value) => value?.toLocaleLowerCase().includes(normalizedSearch));
  });

  return (
    <View
      style={[
        styles.container,
        isMobile && styles.mobileContainer,
        {
          backgroundColor: theme.background,
          borderColor: theme.backgroundSelected,
        },
      ]}
    >
      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {showArchived ? "Archived" : "Messages"}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {showArchived
              ? "Conversations you've archived"
              : "Buyer and seller conversations"}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh conversations"
          disabled={refreshing}
          onPress={onRefresh}
          style={({ pressed }) => [
            styles.refreshButton,
            pressed && styles.pressed,
          ]}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={theme.textSecondary} />
          ) : (
            <Ionicons
              name="refresh-outline"
              size={20}
              color={theme.textSecondary}
            />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            showArchived ? "Back to inbox" : "View archived conversations"
          }
          onPress={() => setShowArchived((value) => !value)}
          style={({ pressed }) => [
            styles.toggleButton,
            { borderColor: theme.backgroundSelected },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.toggleText, { color: theme.text }]}>
            {showArchived ? "Back to inbox" : "Archived"}
          </Text>
        </Pressable>
      </View>

      <ConversationSearch value={search} onChangeText={onSearchChange} />

      {isLoading ? (
        <ConversationSkeletons />
      ) : source === null ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Sign in to view messages
          </Text>
        </View>
      ) : (source?.length ?? 0) === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name={showArchived ? "archive-outline" : "chatbubbles-outline"}
            size={32}
            color={theme.textSecondary}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            {showArchived
              ? "No archived conversations"
              : "No conversations yet"}
          </Text>
          {!showArchived && (
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              You don&apos;t have any conversations yet. Start messaging a
              seller from a listing.
            </Text>
          )}
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            No conversations match your search.
          </Text>
        </View>
      ) : (
        <FlatList
          style={styles.list}
          data={filtered}
          keyExtractor={(conversation) => conversation._id}
          renderItem={({ item }) => (
            <ConversationCard
              conversation={item}
              selected={item._id === selectedId}
              photoUrls={photoUrls}
              onPress={() => onSelect(item._id)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

function ConversationSkeletons() {
  const theme = useTheme();

  return (
    <View
      accessibilityLabel="Loading conversations"
      style={styles.skeletonList}
    >
      {[0, 1, 2, 3].map((item) => (
        <View key={item} style={styles.skeletonRow}>
          <View
            style={[
              styles.skeletonAvatar,
              { backgroundColor: theme.backgroundSelected },
            ]}
          />
          <View style={styles.skeletonCopy}>
            <View
              style={[
                styles.skeletonLine,
                { backgroundColor: theme.backgroundSelected, width: "65%" },
              ]}
            />
            <View
              style={[
                styles.skeletonLine,
                { backgroundColor: theme.backgroundSelected, width: "90%" },
              ]}
            />
            <View
              style={[
                styles.skeletonLine,
                { backgroundColor: theme.backgroundSelected, width: "48%" },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 340,
    maxWidth: "42%",
    minWidth: 260,
    flexDirection: "column",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    overflow: "hidden",
    minHeight: 0,
  },
  mobileContainer: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    flex: 1,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headingCopy: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleButton: {
    height: 36,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleText: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    paddingBottom: 8,
  },
  list: {
    flex: 1,
    minHeight: 0,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    maxWidth: 280,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  skeletonList: {
    gap: 12,
    paddingTop: 4,
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
  },
  skeletonAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  skeletonCopy: {
    flex: 1,
    gap: 7,
  },
  skeletonLine: {
    height: 8,
    borderRadius: 4,
  },
  pressed: {
    opacity: 0.65,
  },
});
