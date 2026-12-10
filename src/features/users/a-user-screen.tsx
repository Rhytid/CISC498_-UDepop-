// Public profile matching the signed-in profile layout, with follow actions.
import ItemCard from "@/features/listings/components/itemCard";
import { Avatar } from "@/features/messaging/components/avatar";
import { useTheme } from "@/shared/hooks/use-theme";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

export default function AUserScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isMobile = width < 900;
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(id) ? id[0] : id;
  const userId = rawId && rawId !== "index" ? (rawId as Id<"users">) : undefined;
  const me = useQuery(api.users.getMe);
  const user = useQuery(api.users.getById, userId ? { userId } : "skip");
  const savedPicture = user?.profilePicture;
  const savedPictureIsUrl = savedPicture?.startsWith("http") ?? false;
  const savedPictureUrls = useQuery(
    api.storage.getUrls,
    savedPicture && !savedPictureIsUrl
      ? { storageIds: [savedPicture] }
      : "skip",
  );
  const listings = useQuery(api.listings.listByUser, userId ? { userId } : "skip");
  const rating = useQuery(api.reviews.getRating, userId ? { userId } : "skip");
  const followSummary = useQuery(api.follows.summary, userId ? { userId } : "skip");
  const followUser = useMutation(api.follows.follow);
  const unfollowUser = useMutation(api.follows.unfollow);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const [listingsWidth, setListingsWidth] = useState(0);

  if (!userId || user === null) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.primary }}>User not found.</Text>
      </View>
    );
  }
  if (user === undefined || listings === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  const isSelf = me?._id === user._id;
  const isFollowing = followSummary?.isFollowing ?? false;
  const columns = Math.max(1, Math.floor(listingsWidth / 280));
  const listingCardWidth = listingsWidth > 0 ? listingsWidth / columns - 20 : 300;
  const hasRating = Boolean(rating && rating.count > 0);
  const averageRating = hasRating ? rating!.average : 0;
  const avatarUri = savedPictureIsUrl
    ? savedPicture
    : savedPicture
      ? savedPictureUrls?.[savedPicture] ?? undefined
      : undefined;

  const toggleFollow = async () => {
    if (!userId || followBusy) return;
    setFollowBusy(true);
    setFollowError("");
    try {
      if (isFollowing) await unfollowUser({ userId });
      else await followUser({ userId });
    } catch (error) {
      setFollowError(error instanceof Error ? error.message : "Could not update follow status.");
    } finally {
      setFollowBusy(false);
    }
  };

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.content, { maxWidth: 1240 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate("/all-users")}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={18} color={theme.primary} />
          <Text style={[styles.backText, { color: theme.primary }]}>All Users</Text>
        </Pressable>

        <View style={[styles.profileGrid, isMobile && styles.profileGridMobile]}>
          <View style={[styles.identityColumn, isMobile && styles.identityColumnMobile]}>
            <Avatar uri={avatarUri} size={isMobile ? 148 : 190} />
            <View style={[styles.nameCard, { backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}>
              <Text numberOfLines={2} style={[styles.fullName, { color: theme.text }]}>
                {[user.firstName, user.lastName].filter(Boolean).join(" ") || user.username}
              </Text>
            </View>
          </View>

          <View style={[styles.infoCard, { backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}>
            <View style={styles.handleRow}>
              <View style={styles.handleCell}>
                <Text numberOfLines={1} style={[styles.handle, { color: theme.text }]}>@{user.username}</Text>
              </View>
              <View style={[styles.followersCell, { borderLeftColor: theme.primary }]}>
                <Text style={[styles.metricLabel, { color: theme.text }]}>Followers</Text>
                <Text style={[styles.followersCount, { color: theme.text }]}>{followSummary?.followers ?? "—"}</Text>
                <Text style={[styles.followingCount, { color: theme.primary }]}>Following {followSummary?.following ?? "—"}</Text>
              </View>
            </View>
            <View style={[styles.bioSection, { borderTopColor: theme.primary, borderBottomColor: theme.primary }]}>
              <Text style={[styles.bioLabel, { color: theme.text }]}>Bio</Text>
              <Text style={[styles.bioText, { color: theme.text }]}>
                {user.bio?.trim() || "This user hasn’t added a bio yet."}
              </Text>
              {user.location?.trim() ? (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={15} color={theme.primary} />
                  {user.location ? (
                    <Text style={[styles.locationText, { color: theme.primary }]}>{user.location}</Text>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View style={styles.statsRow}>
              <View style={[styles.statCell, { borderRightColor: theme.primary }]}>
                <Text style={[styles.statValue, { color: theme.text }]}>{listings.length}</Text>
                <Text style={[styles.statLabel, { color: theme.text }]}>Listings</Text>
              </View>
              <View style={styles.ratingCell}>
                <View>
                  <Text style={[styles.statLabel, { color: theme.text }]}>Rating</Text>
                  <Text style={[styles.statValue, { color: theme.text }]}>{hasRating ? averageRating.toFixed(1) : "—"}</Text>
                </View>
                <View style={styles.stars}>
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Ionicons key={star} name={hasRating && star < Math.round(averageRating) ? "star" : "star-outline"} size={18} color="#D99B20" />
                  ))}
                </View>
              </View>
            </View>
          </View>
        </View>

        {!isSelf ? (
          <View style={[styles.actionSection, { borderColor: theme.primary }]}>
            <View style={[styles.divider, { backgroundColor: theme.primary }]} />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isFollowing, disabled: followBusy }}
                disabled={followBusy}
                onPress={() => void toggleFollow()}
                style={({ pressed }) => [
                  styles.followButton,
                  { backgroundColor: isFollowing ? theme.backgroundElement : theme.primary, borderColor: theme.primary },
                  pressed && styles.pressed,
                ]}
              >
                {followBusy ? (
                  <ActivityIndicator color={isFollowing ? theme.primary : theme.textLight} />
                ) : (
                  <>
                    <Ionicons name={isFollowing ? "person-remove-outline" : "person-add-outline"} size={20} color={isFollowing ? theme.primary : theme.textLight} />
                    <Text style={[styles.followButtonText, { color: isFollowing ? theme.primary : theme.textLight }]}>
                      {isFollowing ? "Unfollow" : "Follow"}
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
            {followError ? <Text accessibilityRole="alert" style={styles.followError}>{followError}</Text> : null}
            <View style={[styles.divider, { backgroundColor: theme.primary }]} />
          </View>
        ) : (
          <View style={[styles.actionSection, { borderColor: theme.primary }]}>
            <View style={[styles.divider, { backgroundColor: theme.primary }]} />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/profile")}
                style={({ pressed }) => [styles.followButton, { backgroundColor: theme.primary, borderColor: theme.primary }, pressed && styles.pressed]}
              >
                <Ionicons name="person-outline" size={20} color={theme.textLight} />
                <Text style={[styles.followButtonText, { color: theme.textLight }]}>My Profile</Text>
              </Pressable>
            </View>
            <View style={[styles.divider, { backgroundColor: theme.primary }]} />
          </View>
        )}

        <View style={styles.listingsSection} onLayout={(event) => setListingsWidth(event.nativeEvent.layout.width)}>
          <Text style={[styles.listingsHeading, { color: theme.text }]}>My Listings:</Text>
          {listings.length === 0 ? (
            <Text style={[styles.emptyListings, { color: theme.primary }]}>No listings yet.</Text>
          ) : (
            <View style={styles.itemContainer}>
              {listings.map((listing) => (
                <ItemCard
                  key={listing._id}
                  listing={listing}
                  cardWidth={listingCardWidth}
                  currentUserId={me?._id}
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  pageContent: { paddingHorizontal: 24, paddingVertical: 24, alignItems: "center" },
  content: { width: "100%", gap: 22 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  backButton: { flexDirection: "row", alignItems: "center", gap: 7, alignSelf: "flex-start", paddingVertical: 4 },
  backText: { fontSize: 14, fontWeight: "700" },
  profileGrid: { width: "100%", flexDirection: "row", alignItems: "stretch", gap: 20 },
  profileGridMobile: { flexDirection: "column", gap: 18 },
  identityColumn: { width: "32%", alignItems: "center", justifyContent: "center", gap: 14 },
  identityColumnMobile: { width: "100%", paddingVertical: 8 },
  nameCard: { maxWidth: "100%", borderWidth: 1, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 9 },
  fullName: { fontSize: 21, fontWeight: "800", textAlign: "center" },
  infoCard: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  handleRow: { flexDirection: "row", minHeight: 82 },
  handleCell: { flex: 1, minWidth: 0, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 14 },
  handle: { fontSize: 31, fontWeight: "800" },
  followersCell: { width: 132, borderLeftWidth: 1, justifyContent: "center", paddingHorizontal: 14, gap: 3 },
  metricLabel: { fontSize: 14, fontWeight: "600" },
  followersCount: { fontSize: 22, fontWeight: "700" },
  followingCount: { fontSize: 11, fontWeight: "600" },
  bioSection: { minHeight: 146, borderTopWidth: 1, borderBottomWidth: 1, paddingHorizontal: 20, paddingVertical: 15, justifyContent: "center", gap: 7 },
  bioLabel: { fontSize: 16, fontWeight: "700" },
  bioText: { fontSize: 16, lineHeight: 23 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  locationText: { fontSize: 13, fontWeight: "600" },
  statsRow: { flexDirection: "row", minHeight: 68 },
  statCell: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 18, borderRightWidth: 1 },
  statValue: { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 14, fontWeight: "600" },
  ratingCell: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 16 },
  stars: { flexDirection: "row", gap: 1 },
  actionSection: { width: "100%", gap: 16 },
  divider: { height: 2, width: "100%", borderRadius: 2 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  followButton: { width: "50%", minHeight: 62, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12 },
  followButtonText: { fontSize: 17, fontWeight: "700" },
  followError: { color: "#B3261E", textAlign: "center", fontSize: 13 },
  listingsSection: { width: "100%", gap: 12 },
  listingsHeading: { fontSize: 24, fontWeight: "800" },
  emptyListings: { fontSize: 15, paddingVertical: 10 },
  itemContainer: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", alignItems: "flex-start" },
  pressed: { opacity: 0.78 },
});
