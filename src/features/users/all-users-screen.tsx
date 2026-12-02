import { Picker } from "@react-native-picker/picker";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useTheme } from "@/shared/hooks/use-theme";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";

export default function AllUsersScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [sortBy, setSortBy] = useState<"username" | "reviews" | "listings">(
    "username",
  );
  const [search, setSearch] = useState("");
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);
  const [pendingFollowId, setPendingFollowId] = useState<Id<"users"> | null>(null);
  const me = useQuery(api.users.getMe);
  const followingIds = useQuery(api.follows.followingIds);
  const followUser = useMutation(api.follows.follow);
  const unfollowUser = useMutation(api.follows.unfollow);

  const searchedUsers = useQuery(
    api.users.search,
    search.trim() ? { query: search.trim(), followingOnly } : "skip"
  );

  const { results, status, loadMore } = usePaginatedQuery(
    api.users.listAll,
    { sortBy, followingOnly },
    { initialNumItems: 20 }
  );

  const usersShown = search.trim()
    ? (searchedUsers?.map((user) => ({
        _id: user._id,
        username: user.username,
        pfp: user.profilePicture,
        firstName: user.firstName,
        lastName: user.lastName,
      })) ?? []
    : results ?? [];

  const profilePictureIds = [
    ...new Set(
      usersShown
        .map((user) => user.pfp)
        .filter((picture): picture is string => Boolean(picture && !picture.startsWith("http"))),
    ),
  ];
  const profilePictureUrls = useQuery(
    api.storage.getUrls,
    profilePictureIds.length > 0
      ? { storageIds: profilePictureIds }
      : "skip",
  );

  const toggleFollow = async (userId: Id<"users">) => {
    setPendingFollowId(userId);
    setFollowError(null);
    try {
      if (followingIds?.includes(userId)) {
        await unfollowUser({ userId });
      } else {
        await followUser({ userId });
      }
    } catch (error) {
      setFollowError(
        error instanceof Error ? error.message : "Could not update follow status.",
      );
    } finally {
      setPendingFollowId(null);
    }
  };

  if (results === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <FlatList
      style={[styles.list, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      data={usersShown}
      keyExtractor={(user) => user._id}
      ListHeaderComponent={
        <View>
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.heading, { color: theme.text }]}>
                All Users
              </Text>
              <Text style={{ color: theme.textSecondary }}>
                Discover other users
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={23}
              color={theme.textSecondary}
            />
            <TextInput
              placeholder="Search by name or username"
              placeholderTextColor={theme.textSecondary}
              value={search}
              onChangeText={setSearch}
              style={[styles.searchInput, { color: theme.text }]}
            ></TextInput>
          </View>
          <View style={styles.orgRow}>
            <Text style={{ color: theme.textSecondary, fontSize: 16 }}>
              Browse profiles
            </Text>
            <View
              style={[
                styles.pickerContainer,
                { borderColor: theme.backgroundSelected },
              ]}
            >
              <Picker
                selectedValue={sortBy}
                onValueChange={(value) => setSortBy(value)}
                style={{
                  width: "100%",
                  height: 44,
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderWidth: 0,
                }}
              >
              </TextInput>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: !followingOnly }}
                onPress={() => setFollowingOnly(false)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 18,
                  backgroundColor: followingOnly ? theme.backgroundElement : theme.primary,
                }}
              >
                <Text style={{ color: followingOnly ? theme.text : theme.textLight, fontWeight: "700" }}>
                  All users
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: followingOnly }}
                onPress={() => setFollowingOnly(true)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 18,
                  backgroundColor: followingOnly ? theme.primary : theme.backgroundElement,
                }}
              >
                <Text style={{ color: followingOnly ? theme.textLight : theme.text, fontWeight: "700" }}>
                  Following
                </Text>
              </Pressable>
            </View>
            {followError ? (
              <Text style={{ color: "#dc2626", marginBottom: 12 }}>{followError}</Text>
            ) : null}
            <View style={styles.orgRow}>
              <Text style={{ color: theme.textSecondary, fontSize: 16 }}>
                Browse profiles
              </Text>
              <View style={[styles.pickerContainer, { borderColor: theme.backgroundSelected },
                ]}
              >
                <Picker
                  selectedValue={sortBy}
                  onValueChange={(value) => setSortBy(value)}
                  style={{
                    width: "100%",
                    height: 44,
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                    borderWidth: 0,
                  }}
                >
                  <Picker.Item label="Username (A-Z)" value="username"/>
                  <Picker.Item label="Highest Rated" value="reviews"/>
                  <Picker.Item label="Most Listings" value="listings"/>
                </Picker>
              </View>
            </View>
          </View>
        </View>
      }
      ListEmptyComponent={
        search.trim() && searchedUsers === undefined ? (
          <ActivityIndicator />
        ) : (
          <Text style={{ color: theme.textSecondary, textAlign: "center" }}>
            {followingOnly && me === null
              ? "Sign in to see users you follow."
              : followingOnly && !search.trim()
                ? "You aren’t following anyone yet. Follow users to see them here."
                : "No users found."}
          </Text>
        )
      }

      renderItem={({ item }) => (
        <View
          style={[
            styles.userRow,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.backgroundSelected,
            },
          ]}
        >
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/a-user",
                params: { id: item._id },
              })
            }
            style={({ pressed }) => [
              {
                flexDirection: "row",
                alignItems: "center",
                flex: 1,
                minWidth: 0,
                gap: 12,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Image
              source={
                item.pfp?.startsWith("http")
                  ? { uri: item.pfp }
                  : item.pfp && profilePictureUrls?.[item.pfp]
                    ? { uri: profilePictureUrls[item.pfp] }
                    : require("@/assets/images/default-profile-picture.png")
              }
              style={styles.avatar}
            />
            <View style={{ minWidth: 0 }}>
              <Text style={[styles.name, { color: theme.text }]}>
                {[item.firstName, item.lastName].filter(Boolean).join(" ") ||
                  item.username}
              </Text>
              <Text style={[styles.username, { color: theme.textSecondary }]}>
                @{item.username}
              </Text>
            </View>
          </Pressable>
          {me && me._id !== item._id ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                followingIds?.includes(item._id)
                  ? `Unfollow ${item.username}`
                  : `Follow ${item.username}`
              }
              disabled={
                pendingFollowId === item._id || followingIds === undefined
              }
              onPress={() => void toggleFollow(item._id)}
              style={{
                borderWidth: 1,
                borderColor: theme.primary,
                borderRadius: 18,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: followingIds?.includes(item._id)
                  ? theme.primary
                  : "transparent",
                opacity: pendingFollowId === item._id ? 0.6 : 1,
              }}
            >
              <Text
                style={{
                  color: followingIds?.includes(item._id)
                    ? theme.textLight
                    : theme.primary,
                  fontWeight: "700",
                }}
              >
                {followingIds?.includes(item._id) ? "Following" : "Follow"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      ListFooterComponent={
        !search.trim() && status === "CanLoadMore" ? (
          <Pressable
            onPress={() => loadMore(5)}
            style={({ pressed }) => [
              styles.loadMore,
              { backgroundColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}
          >
            <Text style={{ color: theme.text }}>Load More</Text>
          </Pressable>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { padding: 16, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  heading: { fontSize: 28, fontWeight: "800", marginBottom: 5 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
  },
  pickerContainer: {
    width: 200,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
    justifyContent: "center",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 15,
    borderWidth: 1,
    borderRadius: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },

  headerIcon: {
    backgroundColor: "#607D8B",
    padding: 12,
    borderRadius: 15,
  },

  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
  },

  orgRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 20,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#cccccc",
  },
  name: { fontSize: 17, fontWeight: "bold" },
  username: { fontSize: 13, marginTop: 3 },
  loadMore: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 10,
  },
  pressed: { opacity: 0.7 },
});
