// Marketplace listing card with a photo gallery, seller details, and listing actions.
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { useRouter, type Href } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { BookmarkToggleButton } from "@/features/bookmarks/components/bookmark-toggle-button";
import MessageButton from "@/features/messaging/components/CallingMessagePopup";
import { cacheListingPreview } from "@/features/listings/listing-preview-cache";
import { ListingEditorModal } from "@/features/listings/listing-editor-screen";
import PhotoRow from "@/shared/ui/photoRow";
import { useTheme } from "@/shared/hooks/use-theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface ItemCardProps {
  listing: Doc<"listings">;
  cardWidth?: number;
  currentUserId?: Doc<"users">["_id"];
  onMessageSeller?: (sellerId: Id<"users">) => void;
  onEditListing?: (listingId: Id<"listings">) => void;
  onDeleteListing?: (listingId: Id<"listings">) => void;
  onSellListing?: (
    listingId: Id<"listings">,
    sold: boolean,
  ) => Promise<boolean> | void;
}

export default function ItemCard({
  listing,
  cardWidth,
  currentUserId,
  onMessageSeller,
  onEditListing,
  onDeleteListing,
  onSellListing,
}: ItemCardProps) {
  const theme = useTheme();
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: withTiming(hovered ? -4 : 0, { duration: 160 }) },
    ],
  }), [hovered]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const seller = useQuery(api.users.getById, { userId: listing.ownerId });
  const markSoldMutation = useMutation(api.listings.markSold);
  const removeListingMutation = useMutation(api.listings.remove);
  const imageIds = useMemo(() => {
    const ids = listing.photos.filter((value) => !/^https?:\/\//i.test(value));
    const picture = seller?.profilePicture;
    if (picture && !/^https?:\/\//i.test(picture) && !ids.includes(picture)) ids.push(picture);
    return ids;
  }, [listing.photos, seller?.profilePicture]);
  const imageUrls = useQuery(
    api.storage.getUrls,
    imageIds.length ? { storageIds: imageIds as Id<"_storage">[] } : "skip",
  );
  const sellerPicture = seller?.profilePicture
    ? /^https?:\/\//i.test(seller.profilePicture)
      ? seller.profilePicture
      : imageUrls?.[seller.profilePicture]
    : null;
  const isOwner = currentUserId === listing.ownerId;

  const openListing = () => {
    cacheListingPreview(listing);
    router.push(`/listing/${listing._id}` as Href);
  };

  const markSold = async () => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const result = onSellListing
        ? await onSellListing(listing._id, true)
        : await markSoldMutation({ id: listing._id, sold: true });
      if (result === false) setActionError("Could not mark this listing as sold.");
      else router.push({ pathname: "/selectuserreview", params: { listingId: listing._id } } as Href);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not mark this listing as sold.");
    } finally {
      setBusy(false);
    }
  };

  const deleteListing = () => {
    const confirm = async () => {
      if (busy) return;
      setBusy(true);
      setActionError(null);
      try {
        await (onDeleteListing
          ? onDeleteListing(listing._id)
          : removeListingMutation({ id: listing._id }));
      } catch (error) {
        setActionError(error instanceof Error ? error.message : "Could not delete this listing.");
      } finally {
        setBusy(false);
      }
    };
    if (typeof window !== "undefined" && typeof window.confirm === "function") {
      if (window.confirm(`Delete “${listing.title}”? This cannot be undone.`)) void confirm();
    } else {
      Alert.alert("Delete listing?", "This cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void confirm() },
      ]);
    }
  };

  const username = seller?.username ? `@${seller.username.replace(/^@/, "")}` : "Seller";
  const title = listing.title;

  return (
    <>
    <AnimatedPressable
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[styles.card, animatedCardStyle, { width: cardWidth ?? 340, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundElement }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${title}`}
        onPress={openListing}
        style={({ pressed }) => [styles.mainContent, pressed && styles.pressed]}
      >
        <PhotoRow photos={listing.photos} height={Math.max(180, Math.min(260, (cardWidth ?? 340) * 0.62))} />
        <View style={styles.titleRow}>
          <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {title}{listing.sold ? <Text style={styles.sold}> (Sold)</Text> : null}
          </Text>
          <Text style={[styles.price, { color: theme.text }]}>${listing.price.toFixed(2)}</Text>
        </View>
      </Pressable>

      <View style={styles.tags}>
        {listing.tags.slice(0, 5).map((tag, index) => (
          <View key={`${tag}-${index}`} style={[styles.tag, { backgroundColor: theme.background }]}>
            <Text numberOfLines={1} style={[styles.tagText, { color: theme.text }]}>#{tag.replace(/^#/, "")}</Text>
          </View>
        ))}
        {listing.tags.length > 5 && <View style={[styles.tag, { backgroundColor: theme.background }]}><Text style={[styles.tagText, { color: theme.text }]}>…</Text></View>}
      </View>

      <View style={styles.sellerRow}>
        {sellerPicture ? (
          <Image source={{ uri: sellerPicture }} style={styles.avatar} />
        ) : seller === undefined ? (
          <View style={[styles.avatar, styles.avatarPlaceholder]}><ActivityIndicator size="small" /></View>
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}><Ionicons name="person" size={21} color={theme.text} /></View>
        )}
        <Pressable accessibilityRole="button" onPress={openListing} style={styles.sellerNameButton}>
          <Text numberOfLines={1} style={[styles.sellerName, { color: theme.text }]}>{username}</Text>
        </Pressable>
        <BookmarkToggleButton listingId={listing._id} />
      </View>

      <View style={[styles.divider, { backgroundColor: theme.primary }]} />
      {isOwner ? (
        <View style={styles.actions}>
          <ActionButton label="Edit" icon="create-outline" onPress={() => onEditListing ? onEditListing(listing._id) : setEditing(true)} theme={theme} />
          <ActionButton label="Mark Sold" icon="checkmark-circle-outline" onPress={() => void markSold()} disabled={busy || listing.sold} theme={theme} />
          <ActionButton label="Delete" icon="trash-outline" danger onPress={deleteListing} theme={theme} />
        </View>
      ) : (
        onMessageSeller ? (
          <Pressable accessibilityRole="button" onPress={() => onMessageSeller(listing.ownerId)} style={({ pressed }) => [styles.messageButton, { backgroundColor: theme.primary }, pressed && styles.pressed]}>
            <Ionicons name="chatbubble-outline" size={18} color="#fff" />
            <Text style={styles.messageText}>Message Seller</Text>
          </Pressable>
        ) : (
          <MessageButton listingId={listing._id} style={[styles.messageButton, { backgroundColor: theme.primary }]}>
            <Ionicons name="chatbubble-outline" size={18} color="#fff" />
            <Text style={styles.messageText}>Message Seller</Text>
          </MessageButton>
        )
      )}
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
    </AnimatedPressable>
    <ListingEditorModal
      listingId={listing._id}
      visible={editing}
      onClose={() => setEditing(false)}
    />
    </>
  );
}

function ActionButton({ label, icon, onPress, disabled, danger, theme }: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  theme: ReturnType<typeof useTheme>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionButton, danger ? { backgroundColor: theme.accentDark } : { backgroundColor: theme.primary }, disabled && styles.disabled, pressed && styles.pressed]}>
      <Ionicons name={icon} size={17} color={theme.textLight} />
      <Text numberOfLines={1} style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: "flex-start", borderWidth: 1.5, borderRadius: 18, padding: 12, margin: 8, overflow: "hidden" },
  mainContent: { gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginTop: 2 },
  title: { flex: 1, fontSize: 19, lineHeight: 24, fontWeight: "600" },
  price: { fontSize: 20, fontWeight: "800", paddingTop: 1 },
  sold: { color: "#a33b35", fontWeight: "700" },
  description: { minHeight: 44, fontSize: 14, lineHeight: 20 },
  tags: { minHeight: 24, flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: { maxWidth: "38%", borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { fontSize: 12, fontWeight: "600" },
  sellerRow: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#e6e6e6" },
  avatarPlaceholder: { alignItems: "center", justifyContent: "center" },
  sellerNameButton: { flex: 1, minWidth: 0 },
  sellerName: { fontSize: 16, fontWeight: "600" },
  divider: { height: 2, opacity: 0.55, marginTop: 3, marginBottom: 10 },
  messageButton: { minHeight: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, paddingHorizontal: 12 },
  messageText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 7 },
  actionButton: { flex: 1, minHeight: 44, borderRadius: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 5 },
  actionText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  dangerText: { color: "#9e3434" },
  error: { color: "#a33b35", fontSize: 12, marginTop: 8 },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.55 },
});
