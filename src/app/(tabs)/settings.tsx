// App settings route for user-facing preferences.
// Currently lets the user change the theme used across marketplace screens.
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomTabInset, Spacing } from "@/constants/theme";
import { useThemePreference } from "@/shared/hooks/theme-preference";
import { useTheme } from "@/shared/hooks/use-theme";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";

export default function SettingsScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const insets = {
    ...safeAreaInsets,
    bottom: safeAreaInsets.bottom + BottomTabInset + Spacing.three,
  };
  const theme = useTheme();
  const { preference, toggleTheme } = useThemePreference();
  const isDark = preference === "dark";

  const currentUser = useQuery(api.users.getMe);

  // notifications
  const [msgNoti, setMsgNoti] = useState(true);
  const [reviewNoti, setReviewNoti] = useState(true);

  // privacy
  const updateShowLocation = useMutation(
    api.users.updateShowLocation
  );
  const showLocation = currentUser?.showLocation ?? true;
  const [passwordEdit, setPasswordEdit] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrPassword, setShowCurrPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfPassword, setShowConfPassword] = useState(false);
  const [currPassFocused, setCurrPassFocused] = useState(false);
  const [newPassFocused, setNewPassFocused] = useState(false);
  const [confPassFocused, setConfPassFocused] = useState(false);

  // marketplace
  const [sortBy, setSortBy] = useState("Newest first");
  const [sortOpen, setSortOpen] = useState(false);
  const sortOptions = [
    "Newest first",
    "Oldest first",
    "Price: Low to high",
    "Price: High to low",
  ] as const;
  const sortValues = {
    "Newest first": "newest",
    "Oldest first": "oldest",
    "Price: Low to high": "priceLow",
    "Price: High to low": "priceHigh",
  } as const;
  const sortLabels = {
    newest: "Newest first",
    oldest: "Oldest first",
    priceLow: "Price: Low to high",
    priceHigh: "Price: High to low",
  } as const;
  const updateDefaultListingSort = useMutation(
    api.users.updateDefaultListingSort
  );

  const showError = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  }
  useEffect(() => {
    if (currentUser) {
      const savedSort = currentUser.defaultListingSort ?? "newest";
      setSortBy(sortLabels[savedSort]);
    }
  }, [currentUser?.defaultListingSort]);
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.container, { paddingBottom: insets.bottom },
      ]}
    >
      <Text style={[styles.heading, { color: theme.text }]}>Settings</Text>

      <View
        style={[
          styles.row,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <Ionicons
          name={isDark ? "moon" : "sunny"}
          size={22}
          color={theme.text}
        />
        <View style={styles.rowCopy}>
          <Text style={[styles.rowTitle, { color: theme.text }]}>Dark mode</Text>
          <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
            {isDark ? "On" : "Off"}
          </Text>
        </View>
        <Switch
          value={isDark}
          onValueChange={toggleTheme}
          accessibilityLabel="Toggle dark mode"
        />
      </View>
      <View 
        style={[
          styles.sections,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <View style={styles.sectionHeading}>
          <Ionicons 
            name="notifications-outline" 
            size={22} 
            color={theme.text}
          />
          <Text style={[styles.sectionName, { color: theme.text }]}>
            Notifications
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={22}
            color={theme.text}
          />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Messages
            </Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Notified when new messages are received
            </Text>
          </View>
          <Switch
            value={msgNoti}
            onValueChange={setMsgNoti}
            accessibilityLabel="Message notifications"
          />
        </View>
        <View style={styles.row}>
          <Ionicons
            name="reader-outline"
            size={22}
            color={theme.text}
          />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Reviews
            </Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Notified when new review is received
            </Text>
          </View>
          <Switch
            value={reviewNoti}
            onValueChange={setReviewNoti}
            accessibilityLabel="Review notifications"
          />
        </View>
      </View>
      <View 
        style={[
          styles.sections,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}
      >
        <View style={styles.sectionHeading}>
          <MaterialCommunityIcons
            name="shield-lock-outline"
            size={22}
            color={theme.text}
          />
          <Text style={[styles.sectionName, { color: theme.text }]}>
            Privacy
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons
            name="location-outline"
            size={22}
            color={theme.text}
          />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Show my location
            </Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Display location on your profile
            </Text>
          </View>
          <Switch
            value={showLocation}
            disabled={!currentUser}
            onValueChange={async (value) => {
              try {
                await updateShowLocation({
                  showLocation: value,
                });
              } catch (error) {
                showError("Error", "Saving location preference failed.");
              }
            }}
            accessibilityLabel="Show my location"
          />
        </View>
        <Pressable
          style={styles.row}
          onPress={() => setPasswordEdit(!passwordEdit)}
        >
          <Ionicons
            name="lock-closed-outline"
            size={22}
            color={theme.text}
          />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Change Password
            </Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Change your account password
            </Text>
          </View>
          <Ionicons
            name={passwordEdit ? "chevron-up" : "chevron-down"}
            size={20}
            color={theme.text}
          />  
        </Pressable>
        {passwordEdit && (
          <View style={styles.passwordField}>
            <View style={[styles.passwordInputContainer, { borderColor: currPassFocused ? "#607D8B" : theme.backgroundSelected }, ]}>
              <TextInput
                style={[styles.passwordInput, { color: theme.text, flex: 1, borderWidth: 0, outlineWidth: 0,}, 
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {},]}
                placeholder="Current Password"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry={!showCurrPassword}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                autoCapitalize="none"
                onFocus={() => setCurrPassFocused(true)}
                onBlur={() => setCurrPassFocused(false)}
              />
              <Pressable
                style={{ padding: Spacing.two }}
                onPress={() => setShowCurrPassword(!showCurrPassword)}
                accessibilityRole="button"
                accessibilityLabel={showCurrPassword ? "Hide password" : "Show password"}
              >
                <Ionicons
                  name={showCurrPassword ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
            <View style={[ styles.passwordInputContainer, { borderColor: newPassFocused ? "#607D8B" : theme.backgroundSelected },]}>
              <TextInput
                style={[styles.passwordInput, { color: theme.text, flex: 1, borderWidth: 0, outlineWidth: 0,},
                  Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {},]}
                placeholder="New Password"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry={!showNewPassword}
                value={newPassword}
                onChangeText={setNewPassword}
                autoCapitalize="none"
                onFocus={() => setNewPassFocused(true)}
                onBlur={() => setNewPassFocused(false)}
              />
              <Pressable
                onPress={() => setShowNewPassword(!showNewPassword)}
                accessibilityRole="button"
                accessibilityLabel={showNewPassword ? "Hide password" : "Show password"}
                style={{ padding: Spacing.two }}
              >
                <Ionicons
                  name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
            <View style={[ styles.passwordInputContainer, { borderColor: confPassFocused ? "#607D8B" : theme.backgroundSelected },]}>
              <TextInput style={[styles.passwordInput, { color: theme.text, flex: 1, borderWidth: 0, outlineWidth: 0,},
                Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {},]}
              placeholder="Confirm New Password"
              placeholderTextColor={theme.textSecondary}
              secureTextEntry={!showConfPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              autoCapitalize="none"
              onFocus={() => setConfPassFocused(true)}
              onBlur={() => setConfPassFocused(false)}
              />
              <Pressable onPress={() => setShowConfPassword(!showConfPassword)}
              accessibilityRole="button"
              accessibilityLabel={showConfPassword ? "Hide confirm password" : "Show confirm password"}
              style={{ padding: Spacing.two }}
              >
                <Ionicons
                  name={showConfPassword ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
            <Pressable 
              style={styles.changePassButton}
              onPress={() => {
                if (!currentPassword || !newPassword || !confirmPassword) {
                  showError("Error", "Type in all fields.");
                  return;
                }
                if (newPassword !== confirmPassword) {
                  showError("Error", "New and confirmation passwords do not match.")
                  return;
                }
                showError("Notice","Password has been successfuly changed (No functionality yet).");
              }}
            >
              <Text style={styles.changePassButtonText}>
                Change Password
              </Text>
            </Pressable>
          </View>
        )}
      </View>
      <View style={[
        styles.sections,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.backgroundSelected,
        },
      ]}
      >
        <View style={styles.sectionHeading}>
          <Ionicons
            name="storefront-outline"
            size={22}
            color={theme.text}
          />
          <Text style={[styles.sectionName, { color: theme.text }]}>
            Marketplace
          </Text>
        </View>
        <View style={styles.row}>
          <Ionicons
            name="funnel-outline"
            size={22}
            color={theme.text}
          />
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Default listing sort
            </Text>
            <Text style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
              Set the sorting of listings
            </Text>
          </View>
          <View style={styles.sortDropdownContainer}>
            <Pressable style={[styles.sortDropdown, { borderColor: theme.backgroundSelected },]}
              onPress={() => setSortOpen(!sortOpen)}
            >
              <Text style={{ color: theme.text }}>
                {sortBy}
              </Text>
              <Ionicons
                name={sortOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={theme.text}
              />
            </Pressable>
            {sortOpen && (
              <View style={[styles.sortDropdownOptions, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected, },]}>
                {sortOptions.map((option) => (
                  <Pressable
                    key={option}
                    style={styles.option}
                    onPress={async () => {
                      const previousSort = sortBy;
                      setSortBy(option);
                      setSortOpen(false);
                      try {
                        await updateDefaultListingSort({
                          sort: sortValues[option],
                        });
                      } catch (error) {
                        setSortBy(previousSort);
                        showError("Error", "Couldn't save sorting preference.")
                      }
                    }}
                  >
                    <Text style={{ color: theme.text }}>
                      {option}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: Spacing.three,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  rowSubtitle: {
    fontSize: 13,
  },
  sections: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  sectionName: {
    fontSize: 19,
    fontWeight: "700",
  },
  passwordField: {
    gap: Spacing.two,
    width: "100%",
    maxWidth: 500,
  },
  passwordInput: {
    borderWidth: 0,
    padding: Spacing.three,
    fontSize: 15,
    outlineWidth: 0,
  },
  passwordInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
  },
  changePassButton: {
    backgroundColor: "#607D8B",
    padding: Spacing.three,
    borderRadius: 8,
    alignItems: "center",
    marginTop: Spacing.two,
  },
  changePassButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600"
  },
  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    padding: Spacing.three,
  },
  dropdownOptions: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: "hidden",
  },
  option: {
    padding: Spacing.three,
  },
  sortDropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 8,
    padding: Spacing.two,
    minWidth: 160
  },
  sortDropdownContainer: {
    width: 190,
    position: "relative",
    zIndex: 10,
  },
  sortDropdownOptions: {
    position: "absolute",
    top: "100%",
    right: 0,
    width: "100%",
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 8,
    zIndex: 10,
    elevation: 5,
  },
});