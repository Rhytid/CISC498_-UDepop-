// Signed-in user's profile, marketplace actions, and listing feed.
import ItemCard from "@/features/listings/components/itemCard";
import { NewItem } from "@/features/listings/components/newItem";
import { useListingActions } from "@/features/listings/hooks/listingActions";
import { useTheme } from "@/shared/hooks/use-theme";
import ProfilePicture from "@/shared/ui/profilePicture";
import { api } from "@convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

export default function ProfileScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isMobile = width < 900;
  const me = useQuery(api.users.getMe);
  const rating = useQuery(
    api.reviews.getRating,
    me?._id ? { userId: me._id } : "skip",
  );
  const currentUserId = me?._id;
  const followSummary = useQuery(
    api.follows.summary,
    currentUserId ? { userId: currentUserId } : "skip",
  );
  const [showPopup, setShowPopup] = useState(false);
  const [showRatings, setShowRatings] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileUsername, setProfileUsername] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [listingsWidth, setListingsWidth] = useState(0);
  const updateProfile = useMutation(api.users.updateProfile);
  const { addListing, deleteListing, sellList } = useListingActions();

  const reviews = useQuery(
    api.reviews.listByUser,
    showRatings && currentUserId ? { userId: currentUserId } : "skip",
  );
  const myListings = useQuery(
    api.listings.listByUser,
    currentUserId ? { userId: currentUserId } : "skip",
  );

  if (me === undefined || (currentUserId && myListings === undefined)) {
    return (
      <View style={[styles.loading, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  const listings = myListings ?? [];
  const hasRating = Boolean(rating && rating.count > 0);
  const averageRating = hasRating ? rating!.average : 0;
  const name =
    [me?.firstName, me?.lastName].filter(Boolean).join(" ") || "Your name";
  const columns = Math.max(1, Math.floor(listingsWidth / 280));
  const listingCardWidth =
    listingsWidth > 0 ? listingsWidth / columns - 20 : 300;

  const openEditProfile = () => {
    setProfileName([me?.firstName, me?.lastName].filter(Boolean).join(" "));
    setProfileUsername(me?.username ?? "");
    setProfileBio(me?.bio ?? "");
    setProfileError(null);
    setShowEditProfile(true);
  };

  const saveProfile = async () => {
    const [firstName, ...lastNameParts] = profileName.trim().split(/\s+/);
    const username = profileUsername.trim();
    if (!firstName || !username) {
      setProfileError("Name and username are required.");
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    try {
      await updateProfile({
        firstName,
        lastName: lastNameParts.join(" "),
        username,
        bio: profileBio.trim(),
      });
      setShowEditProfile(false);
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : "Could not save your profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.content, { maxWidth: 1240 }]}>
        <View
          style={[styles.profileGrid, isMobile && styles.profileGridMobile]}
        >
          <View
            style={[
              styles.identityColumn,
              isMobile && styles.identityColumnMobile,
            ]}
          >
            <ProfilePicture
              size={isMobile ? 148 : 190}
              onPress={openEditProfile}
            />
            <View
              style={[
                styles.nameCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
              ]}
            >
              <Text
                numberOfLines={2}
                style={[styles.fullName, { color: theme.text }]}
              >
                {name}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.primary,
              },
            ]}
          >
            <View style={styles.handleRow}>
              <View style={styles.handleCell}>
                <Text
                  numberOfLines={1}
                  style={[styles.handle, { color: theme.text }]}
                >
                  @{me?.username ?? "username"}
                </Text>
              </View>
              <View
                style={[
                  styles.followersCell,
                  { borderLeftColor: theme.primary },
                ]}
              >
                <Text style={[styles.metricLabel, { color: theme.text }]}>
                  Followers
                </Text>
                <Text style={[styles.followersCount, { color: theme.text }]}>
                  {followSummary?.followers ?? "—"}
                </Text>
                <Text style={[styles.followingCount, { color: theme.primary }]}>
                  Following {followSummary?.following ?? "—"}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.bioSection,
                {
                  borderTopColor: theme.primary,
                  borderBottomColor: theme.primary,
                },
              ]}
            >
              <Text style={[styles.bioLabel, { color: theme.text }]}>Bio</Text>
              <Text style={[styles.bioText, { color: theme.text }]}>
                {me?.bio?.trim() ||
                  "Add a short bio to tell buyers a little about yourself."}
              </Text>
              {me?.location?.trim() ? (
                <View style={styles.locationRow}>
                  <Ionicons
                    name="location-outline"
                    size={15}
                    color={theme.primary}
                  />
                  <Text style={[styles.locationText, { color: theme.primary }]}>
                    {me.location}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.statsRow}>
              <View
                style={[styles.statCell, { borderRightColor: theme.primary }]}
              >
                <Text style={[styles.statValue, { color: theme.text }]}>
                  {listings.length}
                </Text>
                <Text style={[styles.statLabel, { color: theme.text }]}>
                  Listings
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View your reviews"
                onPress={() => setShowRatings(true)}
                style={({ pressed }) => [
                  styles.ratingCell,
                  pressed && styles.pressed,
                ]}
              >
                <View>
                  <Text style={[styles.statLabel, { color: theme.text }]}>
                    Rating
                  </Text>
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    {hasRating ? averageRating.toFixed(1) : "—"}
                  </Text>
                </View>
                <View style={styles.stars}>
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Ionicons
                      key={star}
                      name={
                        hasRating && star < Math.round(averageRating)
                          ? "star"
                          : "star-outline"
                      }
                      size={18}
                      color="#D99B20"
                    />
                  ))}
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={[styles.actionSection, { borderColor: theme.primary }]}>
          <View style={[styles.divider, { backgroundColor: theme.primary }]} />
          <View style={[styles.actions, isMobile && styles.actionsMobile]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPopup(true)}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
                pressed && { backgroundColor: theme.primary },
              ]}
            >
              {({ pressed }) => (
                <>
                  <Ionicons
                    name="add-circle-outline"
                    size={22}
                    color={pressed ? theme.textLight : theme.primary}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      { color: pressed ? theme.textLight : theme.primary },
                    ]}
                  >
                    Create New Listing
                  </Text>
                </>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/bookmarks")}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
                pressed && { backgroundColor: theme.primary },
              ]}
            >
              {({ pressed }) => (
                <>
                  <Ionicons
                    name="bookmark-outline"
                    size={21}
                    color={pressed ? theme.textLight : theme.primary}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      { color: pressed ? theme.textLight : theme.primary },
                    ]}
                  >
                    Bookmarked
                  </Text>
                </>
              )}
            </Pressable>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.primary }]} />
        </View>

        <View
          style={styles.listingsSection}
          onLayout={(event) => setListingsWidth(event.nativeEvent.layout.width)}
        >
          <Text style={[styles.listingsHeading, { color: theme.text }]}>
            My Listings:
          </Text>
          {listings.length === 0 ? (
            <Text style={[styles.emptyListings, { color: theme.primary }]}>
              You don’t have any listings yet.
            </Text>
          ) : (
            <View style={styles.itemContainer}>
              {listings.map((item) => (
                <ItemCard
                  key={item._id}
                  listing={item}
                  cardWidth={listingCardWidth}
                  currentUserId={item.ownerId}
                  onSellListing={sellList}
                  onDeleteListing={deleteListing}
                />
              ))}
            </View>
          )}
        </View>
      </View>

      <NewItem
        visible={showPopup}
        onClose={() => setShowPopup(false)}
        onSubmit={addListing}
      />

      <Modal
        visible={showEditProfile}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditProfile(false)}
      >
        <View style={styles.editProfileBackdrop}>
          <View
            style={[
              styles.editProfileModal,
              { backgroundColor: theme.background, borderColor: theme.primary },
            ]}
          >
            <View style={styles.editProfileHeader}>
              <Text style={[styles.reviewsTitle, { color: theme.text }]}>
                Edit Profile
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close profile editor"
                onPress={() => setShowEditProfile(false)}
              >
                <Ionicons name="close" size={26} color={theme.text} />
              </Pressable>
            </View>
            <View style={styles.editPicture}>
              <ProfilePicture size={104} />
              <Text style={[styles.inputHint, { color: theme.primary }]}>
                Tap your photo to change it
              </Text>
            </View>
            <Text style={[styles.inputLabel, { color: theme.text }]}>Name</Text>
            <TextInput
              value={profileName}
              onChangeText={setProfileName}
              placeholder="First and last name"
              placeholderTextColor={theme.primary}
              style={[
                styles.profileInput,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
              ]}
              autoCapitalize="words"
            />
            <Text style={[styles.inputLabel, { color: theme.text }]}>
              Username
            </Text>
            <TextInput
              value={profileUsername}
              onChangeText={setProfileUsername}
              placeholder="username"
              placeholderTextColor={theme.primary}
              style={[
                styles.profileInput,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[styles.inputLabel, { color: theme.text }]}>Bio</Text>
            <TextInput
              value={profileBio}
              onChangeText={setProfileBio}
              placeholder="Tell buyers a little about yourself"
              placeholderTextColor={theme.primary}
              multiline
              textAlignVertical="top"
              style={[
                styles.profileInput,
                styles.bioInput,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.primary,
                },
              ]}
            />
            {profileError ? (
              <Text accessibilityRole="alert" style={styles.profileError}>
                {profileError}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={savingProfile}
              onPress={() => void saveProfile()}
              style={({ pressed }) => [
                styles.saveProfileButton,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}
            >
              {savingProfile ? (
                <ActivityIndicator color={theme.textLight} />
              ) : (
                <Text
                  style={[styles.saveProfileText, { color: theme.textLight }]}
                >
                  Save Changes
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showRatings}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRatings(false)}
      >
        <View style={styles.reviewsWindow}>
          <View
            style={[
              styles.reviewsContent,
              { backgroundColor: theme.background, borderColor: theme.primary },
            ]}
          >
            <View style={styles.reviewModalHeader}>
              <Text style={[styles.reviewsTitle, { color: theme.text }]}>
                User Reviews
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close reviews"
                onPress={() => setShowRatings(false)}
              >
                <Ionicons name="close" size={26} color={theme.text} />
              </Pressable>
            </View>
            {rating && rating.count > 0 ? (
              <Text style={[styles.reviewSummary, { color: theme.text }]}>
                {averageRating.toFixed(1)} average · {rating.count}{" "}
                {rating.count === 1 ? "review" : "reviews"}
              </Text>
            ) : (
              <Text style={[styles.reviewSummary, { color: theme.primary }]}>
                No ratings yet
              </Text>
            )}
            <ScrollView style={styles.reviewsList}>
              {reviews === undefined ? (
                <ActivityIndicator color={theme.primary} />
              ) : reviews.length === 0 ? (
                <Text style={{ color: theme.primary }}>No reviews yet.</Text>
              ) : (
                reviews.map((review) => (
                  <View
                    key={review._id}
                    style={[
                      styles.reviewContainer,
                      { borderBottomColor: theme.primary },
                    ]}
                  >
                    <Text style={[styles.reviewer, { color: theme.text }]}>
                      @{review.rater?.username ?? "Anonymous"}
                    </Text>
                    <View style={styles.reviewStars}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                          key={star}
                          name={star <= review.score ? "star" : "star-outline"}
                          size={17}
                          color="#D99B20"
                        />
                      ))}
                    </View>
                    {review.comment ? (
                      <Text style={{ color: theme.text }}>
                        {review.comment}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  pageContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
    alignItems: "center",
  },
  content: { width: "100%", gap: 22 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  profileGrid: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 20,
  },
  profileGridMobile: { flexDirection: "column", gap: 18 },
  identityColumn: {
    width: "32%",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  identityColumnMobile: { width: "100%", paddingVertical: 8 },
  nameCard: {
    maxWidth: "100%",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  fullName: { fontSize: 21, fontWeight: "800", textAlign: "center" },
  infoCard: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  handleRow: { flexDirection: "row", minHeight: 82 },
  handleCell: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  handle: { fontSize: 31, fontWeight: "800" },
  followersCell: {
    width: 132,
    borderLeftWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 14,
    gap: 3,
  },
  metricLabel: { fontSize: 14, fontWeight: "600" },
  followersCount: { fontSize: 22, fontWeight: "700" },
  followingCount: { fontSize: 11, fontWeight: "600" },
  bioSection: {
    minHeight: 146,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 15,
    justifyContent: "center",
    gap: 7,
  },
  bioLabel: { fontSize: 16, fontWeight: "700" },
  bioText: { fontSize: 16, lineHeight: 23 },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  locationText: { fontSize: 13, fontWeight: "600" },
  statsRow: { flexDirection: "row", minHeight: 68 },
  statCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 18,
    borderRightWidth: 1,
  },
  statValue: { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 14, fontWeight: "600" },
  ratingCell: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
  },
  stars: { flexDirection: "row", gap: 1 },
  actionSection: { width: "100%", gap: 16 },
  divider: { height: 2, width: "100%", borderRadius: 2 },
  actions: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    gap: 28,
    paddingHorizontal: 28,
  },
  actionsMobile: { flexDirection: "column", gap: 12, paddingHorizontal: 4 },
  actionButton: {
    flex: 1,
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  actionText: { fontSize: 17, fontWeight: "700" },
  listingsSection: { width: "100%", gap: 12 },
  listingsHeading: { fontSize: 24, fontWeight: "800" },
  emptyListings: { fontSize: 15, paddingVertical: 10 },
  itemContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "flex-start",
  },
  pressed: { opacity: 0.78 },
  editProfileBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  editProfileModal: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "90%",
    borderWidth: 1,
    borderRadius: 18,
    padding: 22,
  },
  editProfileHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  editPicture: { alignItems: "center", gap: 6, marginVertical: 16 },
  inputLabel: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 6,
  },
  inputHint: { fontSize: 12 },
  profileInput: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  bioInput: { minHeight: 100 },
  profileError: { color: "#B3261E", marginTop: 10 },
  saveProfileButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    marginTop: 18,
    paddingHorizontal: 16,
  },
  saveProfileText: { fontSize: 15, fontWeight: "800" },
  reviewsWindow: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  reviewsContent: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "82%",
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  reviewModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reviewsTitle: { fontSize: 22, fontWeight: "800" },
  reviewSummary: { marginTop: 8, fontSize: 14, fontWeight: "600" },
  reviewsList: { marginTop: 14 },
  reviewContainer: { gap: 6, paddingVertical: 12, borderBottomWidth: 1 },
  reviewer: { fontWeight: "700" },
  reviewStars: { flexDirection: "row", gap: 2 },
});
