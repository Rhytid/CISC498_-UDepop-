import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { BookmarkToggleButton } from "@/features/bookmarks/components/bookmark-toggle-button";
import { ListingDetailsContent } from "@/features/listings/components/listing-details-content";
import { ListingImageGallery } from "@/features/listings/components/listing-image-gallery";
import MessageButton from "@/features/messaging/components/CallingMessagePopup";
import { ListingEditorModal } from "@/features/listings/listing-editor-screen";
import { takeListingPreview } from "@/features/listings/listing-preview-cache";
import { useTheme } from "@/shared/hooks/use-theme";

export default function ListingDetailModalScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(id) ? id[0] : id;
  const listingId =
    rawId && rawId !== "index" ? (rawId as Id<"listings">) : undefined;
  const [preview, setPreview] = useState(() =>
    rawId ? takeListingPreview(rawId) : null,
  );
  const previousId = useRef(rawId);
  const listingResult = useQuery(
    api.listings.get,
    listingId ? { id: listingId } : "skip",
  );
  const previewSeller = useQuery(
    api.users.getById,
    listingResult === undefined && preview
      ? { userId: preview.ownerId }
      : "skip",
  );
  const listing =
    listingResult === undefined
      ? preview
        ? {
            ...preview,
            seller: previewSeller
              ? {
                  _id: previewSeller._id,
                  username: previewSeller.username,
                  firstName: previewSeller.firstName,
                  lastName: previewSeller.lastName,
                  profilePicture: previewSeller.profilePicture,
                  location: previewSeller.location,
                  dateJoined: previewSeller.dateJoined,
                }
              : null,
          }
        : undefined
      : listingResult;
  const me = useQuery(api.users.getMe);
  const followSummary = useQuery(
    api.follows.summary,
    listing ? { userId: listing.ownerId } : "skip",
  );
  const rating = useQuery(
    api.reviews.getRating,
    listing ? { userId: listing.ownerId } : "skip",
  );
  const sellerListings = useQuery(
    api.listings.listByUser,
    listing ? { userId: listing.ownerId } : "skip",
  );
  const sellerProfilePicture = listing?.seller?.profilePicture;
  const storageIds = useMemo(() => {
    const ids =
      listing?.photos.filter(
        (photo) =>
          !photo.startsWith("http://") && !photo.startsWith("https://"),
      ) ?? [];
    if (
      sellerProfilePicture &&
      !sellerProfilePicture.startsWith("http://") &&
      !sellerProfilePicture.startsWith("https://") &&
      !ids.includes(sellerProfilePicture)
    ) {
      ids.push(sellerProfilePicture);
    }
    return ids;
  }, [listing?.photos, sellerProfilePicture]);
  const photoUrls = useQuery(
    api.storage.getUrls,
    storageIds.length > 0 ? { storageIds } : "skip",
  );
  const sellerProfilePictureUrl = sellerProfilePicture
    ? sellerProfilePicture.startsWith("http://") ||
      sellerProfilePicture.startsWith("https://")
      ? sellerProfilePicture
      : photoUrls?.[sellerProfilePicture]
    : null;
  const follow = useMutation(api.follows.follow);
  const unfollow = useMutation(api.follows.unfollow);
  const markSold = useMutation(api.listings.markSold);
  const removeListing = useMutation(api.listings.remove);
  const [followBusy, setFollowBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingListing, setEditingListing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const dialogRef = useRef<View>(null);
  const isOwner = Boolean(listing && me?._id === listing.ownerId);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current as unknown as HTMLElement | null;
    const getFocusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'a[href], button, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => !element.hasAttribute("disabled"));
    getFocusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [close]);

  useEffect(() => {
    if (rawId !== previousId.current) {
      previousId.current = rawId;
      setPreview(rawId ? takeListingPreview(rawId) : null);
    }
  }, [rawId]);

  const toggleFollow = async () => {
    if (!listing || followBusy) return;
    setFollowBusy(true);
    setActionError(null);
    try {
      if (followSummary?.isFollowing) {
        await unfollow({ userId: listing.ownerId });
      } else {
        await follow({ userId: listing.ownerId });
      }
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not update follow status.",
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const toggleSold = async () => {
    if (!listing) return;
    const sold = !listing.sold;
    setActionError(null);
    try {
      await markSold({ id: listing._id, sold });
      if (sold) {
        router.replace({
          pathname: "/selectuserreview",
          params: { listingId: listing._id },
        });
      }
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not update listing status.",
      );
    }
  };

  const deleteListing = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      await removeListing({ id: listing._id });
      close();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete listing.",
      );
      setConfirmDelete(false);
    }
  };

  const shareListing = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      const path = `/listing/${listing._id}`;
      if (
        Platform.OS === "web" &&
        typeof navigator !== "undefined" &&
        navigator.clipboard
      ) {
        await navigator.clipboard.writeText(
          `${window.location.origin}${path}`,
        );
        setToast("Listing link copied");
        setTimeout(() => setToast(null), 2200);
      } else {
        await Share.share({
          title: listing.title,
          message: `${listing.title}\n${path}`,
        });
      }
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not share this listing.",
      );
    }
  };

  const sellerAction =
    listing && me && me._id !== listing.ownerId ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          followSummary?.isFollowing ? "Unfollow seller" : "Follow seller"
        }
        accessibilityState={{
          selected: followSummary?.isFollowing ?? false,
          disabled: followBusy || followSummary === undefined,
        }}
        disabled={followBusy || followSummary === undefined}
        onPress={() => void toggleFollow()}
        style={[
          styles.followButton,
          {
            borderColor: theme.primary,
            backgroundColor: followSummary?.isFollowing
              ? "transparent"
              : theme.primary,
          },
        ]}
      >
        {followBusy ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <>
            <Ionicons
              name={
                followSummary?.isFollowing
                  ? "person-remove-outline"
                  : "person-add-outline"
              }
              size={16}
              color={
                followSummary?.isFollowing ? theme.primary : theme.textLight
              }
            />
            <Text
              style={{
                color: followSummary?.isFollowing
                  ? theme.primary
                  : theme.textLight,
                fontSize: 12,
                fontWeight: "700",
              }}
            >
              {followSummary?.isFollowing ? "Following" : "Follow"}
            </Text>
          </>
        )}
      </Pressable>
    ) : null;

  return (
    <>
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View
        ref={dialogRef}
        accessibilityViewIsModal
        accessibilityLabel="Listing details"
        style={styles.overlay}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close listing details"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.modal,
            {
              backgroundColor: theme.background,
              borderColor: theme.backgroundElement,
              width: isDesktop ? "94%" : "100%",
              height: isDesktop ? "90%" : "100%",
              borderRadius: isDesktop ? 18 : 0,
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.backgroundElement }]}>
            <Text
              numberOfLines={1}
              style={[styles.headerTitle, { color: theme.text }]}
            >
              {listing?.title ?? "Listing details"}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close listing details"
              onPress={close}
              style={({ pressed }) => [
                styles.closeButton,
                { backgroundColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          {listing === undefined ? (
            <View style={styles.center}>
              <ActivityIndicator color={theme.primary} />
              <Text style={{ color: theme.text }}>Loading listing…</Text>
            </View>
          ) : listing === null ? (
            <View style={styles.center}>
              <Text style={{ color: theme.text }}>Listing not found.</Text>
            </View>
          ) : (
            <View
              style={[
                styles.body,
                isDesktop ? styles.desktopBody : styles.mobileBody,
              ]}
            >
              <View
                style={[
                  styles.galleryPane,
                  isDesktop && styles.desktopGallery,
                ]}
              >
                <ListingImageGallery
                  key={`${listing._id}:${JSON.stringify(listing.photos)}`}
                  photos={listing.photos}
                  photoUrls={photoUrls ?? undefined}
                  height={isDesktop ? 500 : Math.min(width * 0.72, 320)}
                />
              </View>
              <ScrollView
                style={styles.detailsPane}
                contentContainerStyle={styles.detailsContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <ListingDetailsContent
                  listing={listing}
                  photoUrls={photoUrls ?? undefined}
                  sellerProfilePictureUrl={sellerProfilePictureUrl}
                  showGallery={false}
                  sellerAction={sellerAction}
                  onSellerPress={(sellerId) =>
                    router.replace({
                      pathname: "/a-user",
                      params: { id: sellerId },
                    })
                  }
                  sellerRating={rating?.count ? rating.average : null}
                  sellerReviewCount={rating?.count}
                  sellerListingCount={sellerListings?.length}
                />

                <View style={styles.actions}>
                  {!isOwner ? (
                    <MessageButton
                      listingId={listing._id}
                      replace
                      style={[
                        styles.primaryAction,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <Ionicons name="chatbubble-outline" size={18} color={theme.textLight} />
                      <Text style={[styles.actionText, { color: theme.textLight }]}>
                        Message Seller
                      </Text>
                    </MessageButton>
                  ) : (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Edit listing"
                        onPress={() => setEditingListing(true)}
                        style={[
                          styles.secondaryAction,
                          {
                            borderColor: theme.backgroundElement,
                            backgroundColor: theme.backgroundElement,
                          },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={18}
                          color={theme.text}
                        />
                        <Text
                          style={[
                            styles.actionText,
                            { color: theme.text },
                          ]}
                        >
                          Edit
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void toggleSold()}
                        style={[
                          styles.secondaryAction,
                          {
                            borderColor: theme.primary,
                            backgroundColor: theme.primary,
                          },
                        ]}
                      >
                        <Ionicons
                          name={listing.sold ? "refresh-outline" : "checkmark-circle-outline"}
                          size={18}
                          color={theme.textLight}
                        />
                        <Text style={[styles.actionText, { color: theme.textLight }]}>
                          {listing.sold ? "Mark Available" : "Mark Sold"}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setConfirmDelete(true)}
                        style={[
                          styles.secondaryAction,
                          {
                            borderColor: theme.accentDark,
                            backgroundColor: theme.accentDark,
                          },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={18} color={theme.textLight} />
                        <Text style={[styles.actionText, { color: theme.textLight }]}>
                          Delete
                        </Text>
                      </Pressable>
                    </>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void shareListing()}
                    style={[
                      styles.secondaryAction,
                      {
                        borderColor: theme.backgroundElement,
                        backgroundColor: theme.backgroundElement,
                      },
                    ]}
                  >
                    <Ionicons name="share-outline" size={18} color={theme.text} />
                    <Text style={[styles.actionText, { color: theme.text }]}>
                      Share
                    </Text>
                  </Pressable>
                </View>
                {toast ? (
                  <Text accessibilityRole="alert" style={styles.toast}>
                    {toast}
                  </Text>
                ) : null}
                {actionError ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {actionError}
                  </Text>
                ) : null}
                {confirmDelete ? (
                  <View
                    style={[
                      styles.confirmBox,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.backgroundSelected,
                      },
                    ]}
                  >
                    <Text style={[styles.confirmTitle, { color: theme.text }]}>
                      Delete this listing?
                    </Text>
                    <Text style={{ color: theme.textSecondary }}>
                      This can’t be undone.
                    </Text>
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setConfirmDelete(false)}
                        style={[
                          styles.secondaryAction,
                          { borderColor: theme.backgroundSelected },
                        ]}
                      >
                        <Text style={[styles.actionText, { color: theme.text }]}>
                          Cancel
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void deleteListing()}
                        style={[
                          styles.secondaryAction,
                          { borderColor: theme.accentDark },
                        ]}
                      >
                        <Text style={[styles.actionText, { color: theme.accentDark }]}>
                          Delete listing
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </ScrollView>
            </View>
          )}
        </View>
      </View>
    </Modal>
    <ListingEditorModal
      listingId={listing?._id ?? null}
      visible={editingListing}
      onClose={() => setEditingListing(false)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.58)",
  },
  modal: {
    maxWidth: 1180,
    overflow: "hidden",
    borderWidth: 1,
    elevation: 18,
  },
  header: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  desktopBody: {
    flexDirection: "row",
  },
  mobileBody: {
    flexDirection: "column",
  },
  galleryPane: {
    width: "100%",
    padding: 14,
  },
  desktopGallery: {
    width: "56%",
    justifyContent: "center",
    padding: 22,
  },
  detailsPane: {
    flex: 1,
    minHeight: 0,
  },
  detailsContent: {
    padding: 18,
    gap: 16,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  primaryAction: {
    minHeight: 42,
    flexGrow: 1,
    flexBasis: 170,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  secondaryAction: {
    minHeight: 42,
    flexGrow: 1,
    flexBasis: 130,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  followButton: {
    minWidth: 86,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 9,
  },
  confirmBox: {
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  toast: {
    alignSelf: "flex-start",
    borderRadius: 9,
    backgroundColor: "#2F6E4E",
    color: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  error: {
    color: "#B42318",
    fontSize: 13,
  },
  center: {
    flex: 1,
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  pressed: {
    opacity: 0.75,
  },
});
