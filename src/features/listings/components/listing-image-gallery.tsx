// Displays a listing's images with navigation and a fallback for unavailable photos.
// Used within listing details so both ordinary and saved listings share photo viewing.
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";

import { useTheme } from "@/shared/hooks/use-theme";

const NO_IMAGE = require("@/assets/images/no-image.jpg");

export function ListingImageGallery({
  photos,
  photoUrls,
  height = 280,
}: {
  photos: string[];
  photoUrls?: Record<string, string | null>;
  height?: number;
}) {
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);
  const photo = photos[index];
  const uri = photo
    ? photo.startsWith("http")
      ? photo
      : photoUrls?.[photo]
    : null;
  const failed = uri !== undefined && uri !== null && failedUri === uri;

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (photos.length === 0) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      setIndex((current) =>
        event.key === "ArrowLeft"
          ? Math.max(0, current - 1)
          : Math.min(photos.length - 1, current + 1),
      );
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [photos.length]);

  const handleTouchStart = (event: GestureResponderEvent) => {
    touchStartX.current = event.nativeEvent.pageX;
  };
  const handleTouchEnd = (event: GestureResponderEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    if (startX === null) return;
    if (photos.length <= 1) return;
    const distance = event.nativeEvent.pageX - startX;
    if (Math.abs(distance) < 45) return;
    setIndex((current) =>
      distance > 0
        ? Math.max(0, current - 1)
        : Math.min(photos.length - 1, current + 1),
    );
  };

  return (
    <View style={styles.wrapper}>
      <View
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={[
          styles.container,
          { backgroundColor: theme.backgroundElement, height },
        ]}
      >
        {uri === undefined ? (
          <ActivityIndicator color={theme.textSecondary} />
        ) : uri === null || failed ? (
          <>
            <Image
              source={NO_IMAGE}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              accessibilityLabel="No listing image available"
            />
            <Text style={[styles.noImageText, { color: theme.textSecondary }]}>
              {failed ? "Photo unavailable" : "No photos"}
            </Text>
          </>
        ) : (
          <>
            <Image
              source={{ uri }}
              style={[StyleSheet.absoluteFill, styles.blurredImage]}
              resizeMode="cover"
              blurRadius={18}
            />
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              resizeMode="contain"
              accessibilityLabel={`Listing photo ${index + 1}`}
              onError={() => setFailedUri(uri)}
            />
          </>
        )}

        {photos.length > 1 && (
          <>
            {index > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous listing photo"
                onPress={() => setIndex((current) => current - 1)}
                style={[styles.arrow, styles.leftArrow, { backgroundColor: theme.backgroundElement }]}
              >
                <Ionicons name="chevron-back" size={20} color={theme.text} />
              </Pressable>
            )}
            {index < photos.length - 1 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next listing photo"
                onPress={() => setIndex((current) => current + 1)}
                style={[styles.arrow, styles.rightArrow, { backgroundColor: theme.backgroundElement }]}
              >
                <Ionicons name="chevron-forward" size={20} color={theme.text} />
              </Pressable>
            )}
          </>
        )}
        {photos.length > 0 && (
          <View
            style={[
              styles.counter,
              { backgroundColor: theme.background, opacity: 0.9 },
            ]}
          >
            <Text style={[styles.counterText, { color: theme.text }]}>
              {index + 1} / {photos.length}
            </Text>
          </View>
        )}
      </View>

      {photos.length > 1 && (
        <ScrollView
          horizontal
          contentContainerStyle={styles.thumbnailStrip}
          showsHorizontalScrollIndicator={false}
        >
          {photos.map((item, photoIndex) => {
            const thumbnailUri = item.startsWith("http")
              ? item
              : photoUrls?.[item];
            return (
              <Pressable
                key={`${item}-${photoIndex}`}
                accessibilityRole="button"
                accessibilityLabel={`Show photo ${photoIndex + 1}`}
                accessibilityState={{ selected: photoIndex === index }}
                onPress={() => setIndex(photoIndex)}
                style={[
                  styles.thumbnail,
                  {
                    borderColor:
                      photoIndex === index ? theme.primary : "transparent",
                  },
                ]}
              >
                {thumbnailUri ? (
                  <Image
                    source={{ uri: thumbnailUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                ) : (
                  <Image
                    source={NO_IMAGE}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
    gap: 8,
  },
  container: {
    width: "100%",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  blurredImage: {
    opacity: 0.45,
  },
  noImageText: {
    position: "absolute",
    bottom: 12,
    fontSize: 12,
  },
  arrow: {
    position: "absolute",
    top: "45%",
    zIndex: 1,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(33,34,37,0.82)",
  },
  leftArrow: {
    left: 10,
  },
  rightArrow: {
    right: 10,
  },
  counter: {
    position: "absolute",
    right: 10,
    bottom: 10,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  counterText: {
    fontSize: 11,
    fontWeight: "700",
  },
  thumbnailStrip: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  thumbnail: {
    width: 58,
    height: 58,
    overflow: "hidden",
    borderWidth: 2,
    borderRadius: 9,
  },
});
