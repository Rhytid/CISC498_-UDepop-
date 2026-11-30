// Root app shell: connects Convex authentication and theme state to Expo Router.
// It gates the marketplace behind sign-in and supplies providers to every route.
import { ConvexAuthProvider, useConvexAuth } from "@convex-dev/auth/react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";

import SignInScreen from "@/features/auth/sign-in";
import { authStorage } from "@/lib/auth-storage";
import { convex } from "@/lib/convex";
import {
  ThemePreferenceProvider,
  useThemePreference,
} from "@/shared/hooks/theme-preference";

SplashScreen.preventAutoHideAsync();

function AppContent() {
  const { isLoading, isAuthenticated } = useConvexAuth();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return null; // the native splash screen covers the loading state
  }
  if (!isAuthenticated) {
    return <SignInScreen />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="listing/[id]"
        options={{
          presentation: "transparentModal",
          animation: "fade",
          contentStyle: { backgroundColor: "transparent" },
        }}
      />
    </Stack>
  );
}

function ThemedRoot() {
  const { preference } = useThemePreference();
  return (
    <ThemeProvider value={preference === "dark" ? DarkTheme : DefaultTheme}>
      <AppContent />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ConvexAuthProvider client={convex} storage={authStorage}>
      <ThemePreferenceProvider>
        <ThemedRoot />
      </ThemePreferenceProvider>
    </ConvexAuthProvider>
  );
}