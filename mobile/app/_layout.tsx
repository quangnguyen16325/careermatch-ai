import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";
import { I18nProvider } from "../src/i18n/I18nContext";
import { AuthProvider } from "../src/context/AuthContext";
import { CompareProvider } from "../src/context/CompareContext";

function RootNavigator() {
  const { theme, mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.ink,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="jobs/[id]" options={{ title: "Job Details" }} />
        <Stack.Screen name="companies/[id]" options={{ title: "Company Profile" }} />
        <Stack.Screen name="compare" options={{ title: "AI Job Comparison" }} />
        <Stack.Screen name="cvs" options={{ title: "My CVs & AI Review" }} />
        <Stack.Screen name="skills" options={{ title: "Skill Editor" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <CompareProvider>
            <RootNavigator />
          </CompareProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
