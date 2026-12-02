// Reusable listing information layout with photos, seller identity, and save action.
// Shared by the listing detail screen and saved-listing detail panel.
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { Avatar } from "@/features/messaging/components/avatar";
import { BookmarkToggleButton } from "@/features/bookmarks/components/bookmark-toggle-button";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { useTheme } from "@/shared/hooks/use-theme";
import type { SavedListing } from "@/features/bookmarks/types";
import { ListingImageGallery } from "./listing-image-gallery";

type SellerDetails = {
  _id: Id<"users">;
  username: string;
  firstName: string;
  lastName: string;
  profilePicture: string;
  location?: string;
  dateJoined?: number;
};

type ListingDetailsData = Doc<"listings"> & {
  seller?: SellerDetails | null;
};

export function ListingDetailsContent({
  listing,
  photoUrls,
  sellerProfilePictureUrl,
  initiallySaved,
  showGallery = true,
  sellerAction,
  sellerRating,
  sellerReviewCount,
  sellerListingCount,
  onSellerPress,
}: {
  listing: SavedListing | ListingDetailsData;
  photoUrls?: Record<string, string | null>;
  sellerProfilePictureUrl?: string | null;
  initiallySaved?: boolean;
  showGallery?: boolean;
  sellerAction?: React.ReactNode;
  sellerRating?: number | null;
  sellerReviewCount?: number;
  sellerListingCount?: number;
  onSellerPress?: (sellerId: Id<"users">) => void;
}) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {showGallery && (
        <ListingImageGallery
          key={`${listing._id}:${JSON.stringify(listing.photos)}`}
          photos={listing.photos}
          photoUrls={photoUrls}
        />
      )}

      <View style={styles.titleRow}>
        <View style={styles.titleCopy}>
          <Text style={[styles.title, { color: theme.text }]}>
            {listing.title}
          </Text>
          {listing.sold && (
            <View
              style={[
                styles.soldBadge,
                { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.soldText, { color: theme.textSecondary }]}>
                Sold
              </Text>
            </View>
          )}
        </View>
        <BookmarkToggleButton
          listingId={listing._id}
          initiallySaved={initiallySaved}
        />
      </View>

      <Text style={[styles.price, { color: theme.text }]}>
        {formatPrice(listing.price)}
      </Text>

      <View
        style={[
          styles.sellerCard,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <Pressable
          accessibilityRole={listing.seller?._id ? "button" : undefined}
          disabled={!listing.seller?._id}
          onPress={() => {
            if (listing.seller?._id) {
              if (onSellerPress) onSellerPress(listing.seller._id);
              else {
                router.push({
                  pathname: "/a-user",
                  params: { id: listing.seller._id },
                });
              }
            }
          }}
          style={({ pressed }) => [styles.sellerLink, pressed && styles.pressed]}
        >
          <Avatar
            uri={sellerProfilePictureUrl ?? listing.seller?.profilePicture}
            size={42}
          />
          <View style={styles.sellerInfo}>
            <Text style={[styles.sellerName, { color: theme.text }]}>
              {listing.seller?.username
                ? `@${listing.seller.username}`
                : "Seller unavailable"}
            </Text>
            {(listing.seller?.firstName || listing.seller?.lastName) && (
              <Text style={[styles.sellerFullName, { color: theme.textSecondary }]}>
                {[listing.seller.firstName, listing.seller.lastName]
                  .filter(Boolean)
                  .join(" ")}
              </Text>
            )}
            {listing.seller?.location ? (
              <Text style={[styles.sellerMeta, { color: theme.textSecondary }]}>
                {listing.seller.location}
              </Text>
            ) : null}
            {listing.seller?.dateJoined ? (
              <Text style={[styles.sellerMeta, { color: theme.textSecondary }]}>
                Joined{" "}
                {new Date(listing.seller.dateJoined).toLocaleDateString(undefined, {
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            ) : null}
            {sellerRating !== undefined || sellerListingCount !== undefined ? (
              <Text style={[styles.sellerMeta, { color: theme.textSecondary }]}>
                {sellerRating !== undefined && sellerRating !== null
                  ? `${sellerRating.toFixed(1)} ★${sellerReviewCount ? ` (${sellerReviewCount})` : ""}`
                  : "No ratings yet"}
                {sellerListingCount !== undefined
                  ? ` · ${sellerListingCount} listing${sellerListingCount === 1 ? "" : "s"}`
                  : ""}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {sellerAction}
        {!sellerAction && (
          <Ionicons
            name="person-circle-outline"
            size={20}
            color={theme.textSecondary}
          />
        )}
      </View>

      <View
        style={[
          styles.infoCard,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <InfoRow label="Category" value={listing.category || "Not specified"} />
        <InfoRow
          label="Condition"
          value={listing.condition?.trim() || "Not specified"}
        />
        <InfoRow label="Availability" value={listing.sold ? "Sold" : "Available"} />
        <InfoRow label="Posted" value={relativeTime(listing.createdAt)} />
      </View>

      <View style={styles.descriptionSection}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Description
        </Text>
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          {listing.description || "No description provided."}
        </Text>
      </View>

      {listing.tags.length > 0 && (
        <View style={styles.tags}>
          {listing.tags.map((tag) => (
            <View
              key={tag}
              style={[
                styles.tag,
                { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.tagText, { color: theme.textSecondary }]}>
                {tag}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.infoValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

function formatPrice(price: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(price);
}

function relativeTime(timestamp: number) {
  const elapsed = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(timestamp).toLocaleDateString();
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  titleCopy: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
  },
  soldBadge: {
    alignSelf: "flex-start",
    marginTop: 7,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  soldText: {
    fontSize: 11,
    fontWeight: "700",
  },
  price: {
    marginTop: -8,
    fontSize: 24,
    fontWeight: "800",
  },
  sellerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  sellerInfo: {
    flex: 1,
  },
  sellerLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  sellerName: {
    fontSize: 14,
    fontWeight: "700",
  },
  sellerFullName: {
    marginTop: 2,
    fontSize: 12,
  },
  sellerMeta: {
    marginTop: 2,
    fontSize: 11,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  infoRow: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128,128,128,0.25)",
  },
  infoLabel: {
    fontSize: 13,
  },
  infoValue: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "right",
  },
  descriptionSection: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tag: {
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.75,
  },
});
