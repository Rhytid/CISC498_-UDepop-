// Themed listing creation dialog with photo uploads and validated item details.
import type { NewListingInput } from "@/features/listings/hooks/listingActions";
import type { TagType } from "@/features/tags/tags";
import { TagPicker } from "@/features/tags/tags";
import { useTheme } from "@/shared/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useMutation } from "convex/react";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "@convex/_generated/api";

interface NewItemProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (input: NewListingInput) => Promise<boolean>;
}

export function NewItem({ visible, onClose, onSubmit }: NewItemProps) {
  const theme = useTheme();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState("");
  const [tags, setTags] = useState<TagType[]>([]);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [priceError, setPriceError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);

  const trimmedPrice = price.trim();
  const parsedPrice = Number(trimmedPrice);
  const isValidPrice =
    /^\d+(\.\d{0,2})?$/.test(trimmedPrice) &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0;

  const pickPhotos = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      setFormError("Permission to access your photos is required.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsMultipleSelection: true,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (!result.canceled) {
      const selected = result.assets.map((asset) => asset.uri);
      const remaining = Math.max(0, 6 - photos.length);
      setFormError(selected.length > remaining ? "You can add up to six photos." : "");
      setPhotos((current) => [...current, ...selected.slice(0, remaining)]);
    }
  };

  async function uploadPhoto(uri: string): Promise<string> {
    const uploadUrl = await generateUploadUrl();
    const blob = await (await fetch(uri)).blob();
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": blob.type || "image/jpeg" },
      body: blob,
    });
    if (!response.ok) throw new Error(`Photo upload failed (${response.status}).`);

    const { storageId } = (await response.json()) as { storageId: string };
    if (!storageId) throw new Error("The uploaded photo could not be saved.");
    return storageId;
  }

  async function handleSubmit() {
    if (!isValidPrice) {
      setPriceError("Enter a price greater than $0, using up to two decimal places.");
      return;
    }

    setPriceError("");
    setFormError("");
    setSubmitting(true);
    try {
      const storageIds = await Promise.all(photos.map(uploadPhoto));
      const created = await onSubmit({
        title: title.trim(),
        description: description.trim(),
        price: parsedPrice,
        condition: condition.trim(),
        category: category.trim(),
        tags: tags.map((tag) => tag.value),
        photos: storageIds,
      });

      if (!created) {
        setFormError("Could not create the listing. Please try again.");
        return;
      }

      setTitle("");
      setPrice("");
      setCondition("");
      setTags([]);
      setDescription("");
      setCategory("");
      setPhotos([]);
      onClose();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not create the listing.");
    } finally {
      setSubmitting(false);
    }
  }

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
          accessibilityLabel="Close listing form"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View style={[styles.modal, { backgroundColor: theme.background, borderColor: theme.primary }]}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.text }]}>Create New Listing</Text>
              <Text style={[styles.subtitle, { color: theme.primary }]}>Add an item to the marketplace</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close listing form"
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => void pickPhotos()}
              style={({ pressed }) => [
                styles.photoButton,
                { backgroundColor: theme.backgroundElement, borderColor: theme.primary },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="images-outline" size={20} color={theme.primary} />
              <Text style={[styles.photoButtonText, { color: theme.primary }]}>Add Photos</Text>
              <Text style={[styles.photoCount, { color: theme.primary }]}>{photos.length}/6</Text>
            </Pressable>

            {photos.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoList}>
                {photos.map((photo) => (
                  <View key={photo} style={styles.photoPreviewWrap}>
                    <Image source={{ uri: photo }} style={styles.photoPreview} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Remove photo"
                      onPress={() => setPhotos((current) => current.filter((item) => item !== photo))}
                      style={[styles.removePhoto, { backgroundColor: theme.background }]}
                    >
                      <Ionicons name="close" size={15} color={theme.text} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            <Text style={[styles.label, { color: theme.text }]}>Title</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}
              placeholder="What are you selling?"
              placeholderTextColor={theme.primary}
              value={title}
              onChangeText={setTitle}
              maxLength={100}
            />

            <Text style={[styles.label, { color: theme.text }]}>Price</Text>
            <View style={[styles.priceField, { backgroundColor: theme.backgroundElement, borderColor: priceError ? "#B3261E" : theme.primary }]}>
              <Text style={[styles.currency, { color: theme.primary }]}>$</Text>
              <TextInput
                style={[styles.priceInput, { color: theme.text }]}
                placeholder="0.00"
                placeholderTextColor={theme.primary}
                value={price}
                onChangeText={(value) => {
                  setPrice(value);
                  setPriceError("");
                }}
                inputMode="decimal"
                keyboardType="decimal-pad"
              />
            </View>
            {priceError ? <Text accessibilityRole="alert" style={styles.error}>{priceError}</Text> : null}

            <Text style={[styles.label, { color: theme.text }]}>Category</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}
              placeholder="e.g. Furniture, Electronics"
              placeholderTextColor={theme.primary}
              value={category}
              onChangeText={setCategory}
            />

            <Text style={[styles.label, { color: theme.text }]}>Condition</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}
              placeholder="New, good, fair…"
              placeholderTextColor={theme.primary}
              value={condition}
              onChangeText={setCondition}
            />

            <Text style={[styles.label, { color: theme.text }]}>Description</Text>
            <TextInput
              style={[styles.input, styles.descriptionInput, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}
              multiline
              maxLength={500}
              placeholder="Describe your item (up to 500 characters)"
              placeholderTextColor={theme.primary}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={[styles.label, { color: theme.text }]}>Tags</Text>
            <TagPicker value={tags} onChange={setTags} />
            {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}

            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={() => void handleSubmit()}
              style={({ pressed }) => [styles.createButton, { backgroundColor: theme.primary }, pressed && styles.pressed]}
            >
              {submitting ? (
                <ActivityIndicator color={theme.textLight} />
              ) : (
                <Text style={[styles.createButtonText, { color: theme.textLight }]}>Create Listing</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
  modal: { width: "100%", maxWidth: 620, maxHeight: "90%", borderWidth: 1, borderRadius: 18, padding: 22, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 13, marginTop: 4 },
  closeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18 },
  scroll: { flexShrink: 1 },
  form: { paddingBottom: 4 },
  photoButton: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginBottom: 8 },
  photoButtonText: { fontWeight: "700" },
  photoCount: { fontSize: 12, marginLeft: 4 },
  photoList: { gap: 10, paddingVertical: 8, marginBottom: 4 },
  photoPreviewWrap: { position: "relative" },
  photoPreview: { width: 76, height: 76, borderRadius: 10 },
  removePhoto: { position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 14, fontWeight: "700", marginTop: 10, marginBottom: 6 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  priceField: { minHeight: 44, flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 10, paddingLeft: 12 },
  currency: { fontSize: 16, fontWeight: "700" },
  priceInput: { flex: 1, minHeight: 42, paddingHorizontal: 8, fontSize: 15 },
  descriptionInput: { minHeight: 100, textAlignVertical: "top" },
  error: { color: "#B3261E", fontSize: 13, marginTop: 6 },
  createButton: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 12, marginTop: 18, paddingHorizontal: 16 },
  createButtonText: { fontSize: 15, fontWeight: "800" },
  pressed: { opacity: 0.78 },
});
