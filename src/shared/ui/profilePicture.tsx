// Displays the signed-in user's profile image and supports choosing a replacement.
// The profile UI uses it to personalize the user's marketplace identity.
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";

export default function ProfilePicture({
  size = 100,
  onPress,
}: {
  size?: number;
  onPress?: () => void;
}) {
  /**
   *  Styles for the fade overlay that appears on hover
   *  taken from google search "how to add text to an
   *  image when hover in react native".
   *
   *  See below:
   *
   */
  const [picture, setPicture] = useState<string | null>(null);
  const me = useQuery(api.users.getMe);
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);
  const updateProfile = useMutation(api.users.updateProfile);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const savedPicture = me?.profilePicture;
  const savedPictureIsUrl = savedPicture?.startsWith("http") ?? false;
  const savedPictureUrls = useQuery(
    api.storage.getUrls,
    savedPicture && !savedPictureIsUrl
      ? { storageIds: [savedPicture] }
      : "skip",
  );
  const savedPictureUrl = savedPictureIsUrl
    ? savedPicture
    : savedPicture
      ? savedPictureUrls?.[savedPicture]
      : null;

  const pickImage = async () => {
    if (uploading) return;
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.granted === false) {
      alert("Permission to access camera roll is required.");
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      setPicture(asset.uri);
      setUploadError(null);
      setUploading(true);
      try {
        const uploadUrl = await generateUploadUrl();
        const blob = await (await fetch(asset.uri)).blob();
        const response = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": blob.type || "image/jpeg" },
          body: blob,
        });
        if (!response.ok) throw new Error(`Upload failed (${response.status})`);
        const { storageId } = (await response.json()) as { storageId: string };
        if (!storageId) throw new Error("The uploaded image could not be saved.");
        await updateProfile({ profilePicture: storageId });
        setPicture(null);
      } catch (error) {
        setPicture(null);
        setUploadError(
          error instanceof Error ? error.message : "Could not save your profile picture.",
        );
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <View style={[styles.shadow, { width: size, height: size, borderRadius: size / 2 }]}>
      <Pressable
        onPress={onPress ?? pickImage}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel={uploading ? "Saving profile picture" : onPress ? "Edit profile" : "Change profile picture"}
        style={({ pressed }) => [styles.imageWrapper, { width: size, height: size, borderRadius: size / 2 }, pressed && !uploading && styles.pressed]}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
      >
        {(picture || savedPictureUrl) ? (
          <View>
            <Image
              source={{ uri: picture || savedPictureUrl || undefined }}
              style={[styles.profilePicture, { width: size, height: size, borderRadius: size / 2 }]}
              alt="Profile Picture"
            />
            {(hovered || uploading) && (
              <View style={styles.overlay}>
                {uploading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.overlayText}>Click to Edit</Text>}
              </View>
            )}
          </View>
        ) : (
          <View>
            <Image
              source={require("@/assets/images/default-profile-picture.png")}
              style={[styles.defaultProfilePicture, { width: size, height: size, borderRadius: size / 2 }]}
              alt="Default Profile Picture"
            />
            {(hovered || uploading) && (
              <View style={styles.overlay}>
                {uploading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.overlayText}>Click to Edit</Text>}
              </View>
            )}
          </View>
        )}
      </Pressable>
      {uploadError ? <Text accessibilityRole="alert" style={styles.error}>{uploadError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    // x-offset, y-offset, blur-radius, color
    boxShadow: "0px 6px 6px rgba(0, 0, 0, 0.3)",
    borderRadius: 50,
  },
  imageWrapper: {
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  profilePicture: {
  },
  defaultProfilePicture: {
    backgroundColor: "#5f5f5f",
  },
  overlay: {
    ...StyleSheet.absoluteFill, // Shortcuts top/bottom/left/right to 0
    backgroundColor: "rgba(0, 0, 0, 0.6)", // Semi-transparent black background
    justifyContent: "center",
    alignItems: "center",
  },
  overlayText: {
    color: "#ffffff",
    fontSize: 15,
  },
  pressed: { opacity: 0.8 },
  error: { color: "#B3261E", fontSize: 12, marginTop: 8, maxWidth: 240, textAlign: "center" },
});
