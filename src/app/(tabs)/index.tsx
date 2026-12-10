// Marketplace home route: presents searchable listings and entry points to browse.
// It combines listing data with shared search and card components.
import * as Device from "expo-device";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
	Animated,
	Easing,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";

import ItemCard from "@/features/listings/components/itemCard";
import SearchBar from "@/shared/components/searchbar";
import { ThemedText } from "@/shared/ui/themed-text";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";

import { useTheme } from "@/shared/hooks/use-theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";

function getDevMenuHint() {
	if (Platform.OS === "web") {
		return <ThemedText type="small">use browser devtools</ThemedText>;
	}
	if (Device.isDevice) {
		return (
			<ThemedText type="small">
				shake device or press <ThemedText type="code">m</ThemedText> in
				terminal
			</ThemedText>
		);
	}
	const shortcut = Platform.OS === "android" ? "cmd+m (or ctrl+m)" : "cmd+d";
	return (
		<ThemedText type="small">
			press <ThemedText type="code">{shortcut}</ThemedText>
		</ThemedText>
	);
}

export default function HomeScreen() {
	const rotatingWords = ["outfit.", "book.", "hobby.", "couch."];
	const [rotatingWordIndex, setRotatingWordIndex] = useState(0);
	const slideAnim = useRef(new Animated.Value(0)).current;
	const categories = [
		{ name: "Freshman", icon: "sprout" },
		{ name: "Sophomore", icon: "bag-personal" },
		{ name: "Junior", icon: "book" },
		{ name: "Senior", icon: "school" },
	] as const;
	const [search, setSearch] = React.useState("");
	const me = useQuery(api.users.getMe);
	const currentUserId = me?._id; //undefined while loading
	const scrollRef = useRef<ScrollView>(null);
	const listingsPos = useRef(0);
	const [filteredYear, setFilteredYear] = useState<string | "">("");
	const [followingOnly, setFollowingOnly] = useState(false);
	const result = useQuery(api.listings.list, { followingOnly });
	const theme = useTheme();
	const currentUser = useQuery(api.users.getMe);

	useEffect(() => {
		const interval = setInterval(() => {
			Animated.timing(slideAnim, {
				toValue: -40,
				duration: 400,
				easing: Easing.inOut(Easing.ease),
				useNativeDriver: true,
			}).start(({ finished }) => {
				if (!finished) return;

				setRotatingWordIndex(
					(previous) => (previous + 1) % rotatingWords.length,
				);

				slideAnim.setValue(40);

				Animated.timing(slideAnim, {
					toValue: 0,
					duration: 400,
					easing: Easing.inOut(Easing.ease),
					useNativeDriver: true,
				}).start();
			});
		}, 3000);

		return () => {
			clearInterval(interval);
			slideAnim.stopAnimation();
		};
	}, [slideAnim]);

	const searchSubmit = () => {
		if (search.trim() !== "") {
			scrollRef.current?.scrollTo({
				y: listingsPos.current,
				animated: true,
			});
		}
	};

	if (result === undefined) {
		return <Text>Loading...</Text>;
	}

	{
		/* Searches for item with tag or item with search word in name
      Can use button and search combined (i.e., junior + 'kitchen') */
	}
	const filteredListings = result.page.filter((item) => {
		const matchesYear =
			filteredYear === "" ||
			item.tags.includes(filteredYear.toLowerCase());

		const searchText = search.toLowerCase().trim();

		const matchesSearch =
			item.title.toLowerCase().includes(searchText) ||
			item.tags.some((tag) => tag.toLowerCase().includes(searchText));

		return matchesYear && matchesSearch;
	});
	const sortedListings = [...filteredListings].sort((a, b) => {
		const sort = currentUser?.defaultListingSort ?? "newest";
		switch (sort) {
			case "oldest":
				return a._creationTime - b._creationTime;
			case "priceLow":
				return a.price - b.price;
			case "priceHigh":
				return b.price - a.price;
			default:
				return b._creationTime - a._creationTime;
		}
	});

	return (
		<ScrollView
			ref={scrollRef}
			style={{ ...styles.scrollView, backgroundColor: theme.background }}
			contentContainerStyle={{
				...styles.container,
				backgroundColor: theme.background,
			}}
		>
			{/* Banner & Search Code */}
			<View style={{ ...styles.banner, backgroundColor: theme.primary }}>
				<View style={styles.insideBanner}>
					<View style={styles.textContainer}>
						<Text
							style={{
								...styles.searchBannerText,
								color: theme.textLight,
							}}
						>
							Find your new favorite {""}
						</Text>
						<View>
							<Animated.Text
								style={[
									styles.searchBannerText,
									{
										...styles.rotatingText,
										color: theme.accent,
									},
									{ transform: [{ translateY: slideAnim }] },
								]}
							>
								{rotatingWords[rotatingWordIndex]}
							</Animated.Text>
						</View>
					</View>
					<SearchBar
						search={search}
						setSearch={setSearch}
						onSubmit={searchSubmit}
						listings={result.page}
					/>
				</View>
			</View>
			{/* End Banner & Search Code */}

			{/* Category Buttons */}
			<View style={styles.categoriesContainer}>
				<Text style={[styles.categoriesTitle, { color: theme.text }]}>
					Start Here:
				</Text>

				<View style={styles.categoryRow}>
					{categories.map((category) => (
						<Pressable
							key={category.name}
							style={{
								...styles.categoryButton,
								backgroundColor:
									filteredYear === category.name
										? theme.secondary
										: theme.primary,
							}}
							onPress={() =>
								setFilteredYear(
									filteredYear === category.name
										? ""
										: category.name,
								)
							}
						>
							<MaterialCommunityIcons
								name={category.icon}
								size={32}
								color="white"
							/>
							<Text style={styles.categoryText}>
								{category.name}
							</Text>
						</Pressable>
					))}
				</View>
			</View>
			<View style={{ ...styles.categoriesContainer, marginTop: 10 }}
				onLayout={(event) => {
					listingsPos.current = event.nativeEvent.layout.y;
				}}
			>
				<Text style={[styles.categoriesTitle, { color: theme.text }]}>
					Listings:
				</Text>
			</View>
			<View style={{ marginHorizontal: 16, marginTop: 12 }}>
				{me === null ? (
					<Text style={{ color: theme.textSecondary }}>
						Sign in to see listings from sellers you follow.
					</Text>
				) : me ? (
					<View style={{ flexDirection: "row", gap: 8 }}>
						{[
							{ label: "All listings", value: false },
							{ label: "Following", value: true },
						].map((filter) => (
							<Pressable
								key={filter.label}
								accessibilityRole="button"
								accessibilityState={{ selected: followingOnly === filter.value }}
								onPress={() => setFollowingOnly(filter.value)}
								style={{
									paddingHorizontal: 16,
									paddingVertical: 10,
									borderRadius: 20,
									backgroundColor:
										followingOnly === filter.value
											? theme.primary
											: theme.backgroundElement,
								}}
							>
								<Text
									style={{
										color:
											followingOnly === filter.value
												? theme.textLight
												: theme.text,
										fontWeight: "700",
									}}
								>
									{filter.label}
								</Text>
							</Pressable>
						))}
					</View>
				) : null}
			</View>
			<View style={styles.itemContainer}>
				{followingOnly && filteredListings.length === 0 ? (
					<View style={{ alignItems: "center", gap: 12, padding: 24 }}>
						<Text style={{ color: theme.textSecondary, textAlign: "center" }}>
							{result.followedSellerCount === 0
								? "You’re not following anyone yet."
								: "The sellers you follow don’t have any active listings right now."}
						</Text>
						<Pressable
							accessibilityRole="button"
							onPress={() => router.push("/all-users")}
							style={{
								backgroundColor: theme.primary,
								borderRadius: 10,
								paddingHorizontal: 16,
								paddingVertical: 10,
							}}
						>
							<Text style={{ color: theme.textLight, fontWeight: "700" }}>
								Discover sellers
							</Text>
						</Pressable>
					</View>
				) : (
					sortedListings.map((item) => (
						<ItemCard
							key={item._id}
							listing={item}
							currentUserId={currentUserId}
						/>
					))
				)}
			</View>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "flex-start",
		paddingTop: 20,
		paddingBottom: 40,
	},
	scrollView: {
		flex: 1,
		paddingTop: 20,
		paddingBottom: 40,
	},
	content: {
		paddingBottom: 40,
	},
	itemContainer: {
		flexDirection: "row",
		flexWrap: "wrap",
		justifyContent: "center",
		alignItems: "flex-start",
	},
	bannerText: {
		fontSize: 24,
		fontWeight: "bold",
		paddingTop: 20,
	},
	banner: {
		width: "90%",
		height: "25%",
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
		zIndex: 10,
	},
	searchBannerText: {
		fontSize: 28,
		fontWeight: "bold",
		color: "white",
		marginBottom: 15,
		textAlign: "center",
	},
	insideBanner: {
		width: "100%",
		alignItems: "center",
		justifyContent: "center",
		flexDirection: "column",
	},
	rotatingContainer: {
		width: 200,
		height: 40,
		overflow: "hidden",
		justifyContent: "center",
	},
	rotatingText: {
		textAlign: "left",
	},
	textContainer: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 15,
		flexWrap: "wrap",
	},
	categoriesContainer: {
		width: "90%",
		marginTop: 10,
	},
	categoriesTitle: {
		fontSize: 24,
		fontWeight: "bold",
		marginBottom: 15,
	},
	categoryRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 20,
		justifyContent: "space-between",
		width: "100%",
	},
	categoryButton: {
		backgroundColor: "#607D8B",
		paddingVertical: 30,
		paddingHorizontal: 25,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		flexGrow: 1,
		flexBasis: 160,
	},
	categoryText: {
		color: "white",
		fontSize: 16,
		fontWeight: "600",
	},
});
