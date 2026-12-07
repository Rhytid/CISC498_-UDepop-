// Listing action control that opens the editor for the selected listing.
// Used in owner listing flows to route changes through the shared editor screen.
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import type { Id } from "@convex/_generated/dataModel";
import { ListingEditorModal } from "@/features/listings/listing-editor-screen";

export default function sellButton({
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
    backgroundColor: "#fff",
    borderRadius: 10,
  },
});