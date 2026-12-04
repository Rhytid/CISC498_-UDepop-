// Owner-only listing edit affordance that navigates to the listing editor route.
// Listing cards use it to connect a displayed listing to its edit flow.
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import type { Id } from "@convex/_generated/dataModel";
import { ListingEditorModal } from "@/features/listings/listing-editor-screen";

export default function EditListingButton({
  listingId,
}: {
  listingId: Id<"listings">;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Pressable onPress={() => setEditing(true)} style={styles.button}>
        <Ionicons name="create-outline" size={40} />
      </Pressable>
      <ListingEditorModal
        listingId={listingId}
        visible={editing}
        onClose={() => setEditing(false)}
      />
    </>
  );
}
const styles = StyleSheet.create({
  button: {
    justifyContent: "center",
    alignItems: "center",
    width: "30%",
    borderRadius: 10,
  },
});