import { BookmarkToggleButton } from "@/features/bookmarks/components/bookmark-toggle-button";
// Marketplace listing card with photo, seller messaging, and owner actions.
// Used by listing feeds and profile pages to expose common listing interactions.
import { cacheListingPreview } from "@/features/listings/listing-preview-cache";
import PhotoRow from "@/shared/ui/photoRow";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useTheme } from "@/shared/hooks/use-theme";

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
}: ItemCardProps) {
  const hoverAnim = useSharedValue<number>(0);
  const animatedCard = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: hoverAnim.value }],
    };
  });

  const handleHoverIn = () => {
    hoverAnim.value = withTiming(-10, { duration: 200 });
  };

  const handleHoverOut = () => {
    hoverAnim.value = withTiming(0, { duration: 200 });
  };

  const theme = useTheme();
  const router = useRouter();

  const openListing = () => {
    cacheListingPreview(listing);
    router.push(`/listing/${listing._id}` as Href);
  };

  return (
    <Pressable
      style={styles.cardWrapper}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
    >
      <Animated.View
        style={[
          {
            ...styles.card,
            width: cardWidth ?? 300,
            backgroundColor: theme.backgroundElement,
          },
          animatedCard,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${listing.title}`}
          onPress={openListing}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <PhotoRow photos={listing.photos} />
          <Text style={{ ...styles.name, color: theme.text }}>
            {listing.title}
            {listing.sold && <Text style={{ color: "red" }}> (Sold)</Text>}
          </Text>
          <Text style={{ ...styles.price, color: theme.text }}>
            ${listing.price.toFixed(2)}
          </Text>
        </Pressable>
        <BookmarkToggleButton
          listingId={listing._id}
          style={styles.bookmarkButton}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardWrapper: {
    alignSelf: "flex-start",
    borderRadius: 20,
  },
  card: {
    position: "relative",
    width: 300,
    height: 300,
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    margin: 10,
  },
  name: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 5,
  },
  price: {
    fontSize: 16,
    marginBottom: 5,
  },
  bookmarkButton: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 2,
  },
  pressed: {
    opacity: 0.8,
  },
});
