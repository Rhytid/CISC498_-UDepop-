// Modal form for updating a listing selected by its route parameter.
import { TagPicker, type TagType } from "@/features/tags/tags";
import { useTheme } from "@/shared/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";

export default function ListingEditorScreen() {
  const { listingId } = useLocalSearchParams<{ listingId: string }>();
  const close = () => router.back();

  return (
    <ListingEditorModal
      listingId={listingId as Id<"listings">}
      visible
      onClose={close}
    />
  );
}

export function ListingEditorModal({
  listingId,
  visible,
  onClose,
}: {
  listingId: Id<"listings"> | null;
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const listing = useQuery(
    api.listings.get,
    visible && listingId ? { id: listingId } : "skip",
  );

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      transparent
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close listing editor"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.modal,
            { backgroundColor: theme.background, borderColor: theme.primary },
          ]}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.text }]}>Edit Listing</Text>
              <Text style={[styles.subtitle, { color: theme.primary }]}>
                Update your marketplace item
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close listing editor"
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color={theme.text} />
            </Pressable>
          </View>

          {listing === undefined ? (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.primary} />
              <Text style={{ color: theme.textSecondary }}>Loading listing…</Text>
            </View>
          ) : listing === null ? (
            <View style={styles.loading}>
              <Text style={{ color: theme.text }}>Listing not found.</Text>
            </View>
          ) : (
            <ListingEditorForm
              key={listing._id}
              listing={listing}
              onClose={onClose}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

function ListingEditorForm({
  listing,
  onClose,
}: {
  listing: Doc<"listings">;
  onClose: () => void;
}) {
  const theme = useTheme();
  const update = useMutation(api.listings.update);
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [price, setPrice] = useState(String(listing.price));
  const [condition, setCondition] = useState(listing.condition ?? "");
  const [tags, setTags] = useState<TagType[]>(
    listing.tags.map((value) => ({ id: value, value })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    setError(null);
    const trimmedPrice = price.trim();
    const parsedPrice = Number(trimmedPrice);
    if (
      !title.trim() ||
      !/^\d+(\.\d{0,2})?$/.test(trimmedPrice) ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0
    ) {
      setError("Enter a title and a price greater than $0, using up to two decimal places.");
      return;
    }

    setSaving(true);
    try {
      await update({
        id: listing._id,
        title: title.trim(),
        description: description.trim(),
        condition: condition.trim(),
        price: parsedPrice,
        tags: tags.map((tag) => tag.value),
        category: listing.category,
        photos: listing.photos,
      });
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save this listing.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.label, { color: theme.text }]}>Title</Text>
      <TextInput
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: theme.primary,
          },
        ]}
        value={title}
        onChangeText={setTitle}
        maxLength={100}
      />

      <Text style={[styles.label, { color: theme.text }]}>Price</Text>
      <View
        style={[
          styles.priceField,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.primary,
          },
        ]}
      >
        <Text style={[styles.currency, { color: theme.primary }]}>$</Text>
        <TextInput
          style={[styles.priceInput, { color: theme.text }]}
          value={price}
          onChangeText={setPrice}
          inputMode="decimal"
          keyboardType="decimal-pad"
        />
      </View>

      <Text style={[styles.label, { color: theme.text }]}>Condition</Text>
      <TextInput
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: theme.primary,
          },
        ]}
        value={condition}
        onChangeText={setCondition}
        placeholder="New, good, fair…"
        placeholderTextColor={theme.primary}
      />

      <Text style={[styles.label, { color: theme.text }]}>Description</Text>
      <TextInput
        style={[
          styles.input,
          styles.descriptionInput,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: theme.primary,
          },
        ]}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={500}
        placeholder="Describe your item"
        placeholderTextColor={theme.primary}
      />

      <Text style={[styles.label, { color: theme.text }]}>Tags</Text>
      <TagPicker value={tags} onChange={setTags} />

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={() => void onSave()}
        style={({ pressed }) => [
          styles.saveButton,
          { backgroundColor: theme.primary },
          pressed && styles.pressed,
        ]}
      >
        {saving ? (
          <ActivityIndicator color={theme.textLight} />
        ) : (
          <Text style={[styles.saveButtonText, { color: theme.textLight }]}>
            Save Changes
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "90%",
    borderWidth: 1,
    borderRadius: 18,
    padding: 22,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 13, marginTop: 4 },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  scroll: { flexShrink: 1 },
  form: { paddingBottom: 4 },
  loading: {
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  label: { fontSize: 14, fontWeight: "700", marginTop: 10, marginBottom: 6 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  priceField: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 12,
  },
  currency: { fontSize: 16, fontWeight: "700" },
  priceInput: { flex: 1, minHeight: 42, paddingHorizontal: 8, fontSize: 15 },
  descriptionInput: { minHeight: 100, textAlignVertical: "top" },
  error: { color: "#B3261E", fontSize: 13, marginTop: 8 },
  saveButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    marginTop: 18,
    paddingHorizontal: 16,
  },
  saveButtonText: { fontSize: 15, fontWeight: "800" },
  pressed: { opacity: 0.78 },
});
