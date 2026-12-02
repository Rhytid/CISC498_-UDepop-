// Displays a listing's photos and resolves Convex storage IDs to image URLs.
// Listing cards use it to show stored marketplace photos with loading and fallback states.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import React from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";

export default function PhotoRow({ photos, height = 200 }: { photos?: string[]; height?: number }) {
	const [index, setIndex] = React.useState(0);

	const hasPhotos = !!photos && photos.length > 0;
  	const areUrls = hasPhotos && photos!.every((p) => p.startsWith("http"));

	const urlMap = useQuery(
		api.storage.getUrls,
		hasPhotos && !areUrls ? { storageIds: photos as Id<"_storage">[] } : "skip",
	) as Record<string, string | null> | undefined;

	if (!hasPhotos) {
		return (
      <View>
            <Image source={require("@/assets/images/no-image.jpg")} style={[styles.image, { height }]} />
		</View>
		);
	}

	// Get current photo URI
	const current = photos[index];
	const uri = areUrls
		? current
		: urlMap
			? (urlMap[current] ?? null)
			: undefined;

	return (
		<View style={styles.carouselContainer}>
			{/* Left arrow */}
			{index > 0 && (
				<Pressable
					style={styles.arrowLeftContainer}
					onPress={() => setIndex((i) => i - 1)}
				>
					<Ionicons name="chevron-back-sharp" style={styles.arrow}></Ionicons>
				</Pressable>
			)}

			{/* Photo */}
			{uri === undefined ? (
        <View style={[styles.photoPlaceholder, { height }]}>
					<ActivityIndicator size="small" />
				</View>
			) : uri === null ? (
        <View style={[styles.photoPlaceholder, { height }]}>
					<Image source={require("@/assets/images/no-image.jpg")}></Image>
				</View>
			) : (
        <Image source={{ uri }} style={[styles.image, { height }]} />
			)}

			{/* Right arrow */}
			{index < photos.length - 1 && (
				<Pressable
					onPress={() => setIndex((i) => i + 1)}
                    style={styles.arrowRightContainer}
				>
					<Ionicons name="chevron-forward-sharp" style={styles.arrow}></Ionicons>
				</Pressable>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	image: {
		width: "100%",
		height: 200,
		resizeMode: "cover",
		backgroundColor: "#fff",
		marginBottom: 0,
		borderRadius: 10,
	},
	photoPlaceholder: {
		width: "100%",
		height: 90,
		borderRadius: 6,
		backgroundColor: "#f7f7f7",
		alignItems: "center",
		justifyContent: "center",
	},
	moreWrap: {
		width: 40,
		height: 90,
		borderRadius: 6,
		backgroundColor: "#eee",
		alignItems: "center",
		justifyContent: "center",
	},
	carouselContainer: {
		width: "100%",
		justifyContent: "center",
		alignItems: "center",
		flexDirection: "row",
		position: "relative",
	},
	arrowLeftContainer: {
		position: "absolute",
		left: 10,
		zIndex: 10,
		padding: 10,
		backgroundColor: "#fff",
		borderRadius: 10,
	},
	arrowRightContainer: {
		position: "absolute",
		right: 10,
		zIndex: 10,
		padding: 10,
		backgroundColor: "#fff",
		borderRadius: 10,
	},
	arrow: {
        textShadowColor: ' rgba(0, 0, 0, 0.5)',
        textShadowOffset: { width: 0, height: 2},
        textShadowRadius: 2,

	},
});
