// Listing-level action that opens a message conversation with its seller.
// Listing cards and detail screens use it to start buyer-seller contact.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { type ReactNode } from "react";
import {
  Pressable,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import type { Id } from "@convex/_generated/dataModel";

export default function MessageButton({
  listingId,
  children,
  style,
  replace = false,
}: {
  listingId: Id<"listings">;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  replace?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Start a message to the seller"
      onPress={() => {
        const destination = {
          pathname: "/messages",
          params: { listingId, conversationId: undefined },
        } as const;
        if (replace) router.replace(destination);
        else router.push(destination);
      }}
      style={style}
    >
      {children ?? <Ionicons name="chatbubble-outline" size={40} />}
    </Pressable>
  );
}