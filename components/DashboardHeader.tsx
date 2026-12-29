import LevelRing from "@/components/gamification/LevelRing";
import { Text, useInk } from "@/components/Themed";
import UserAvatar from "@/components/ui/UserAvatar";
import { useTheme } from "@/contexts/ThemeContext";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { statusAccent } from "@/lib/ui/status";
import { radius, space, tint, track } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";

type ViewMode = "home" | "feed";

const VIEWS = [
  { mode: "home", title: "Morf", subtitle: "Your training", icon: "home" },
  { mode: "feed", title: "Feed", subtitle: "Community workouts", icon: "people" },
] as const;

interface DashboardHeaderProps {
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  /** Overrides the default "Morf" wordmark when there's no view selector. */
  title?: string;
  /** Shows an avatar button on the right that opens the viewer's own profile (feed mode). */
  onProfilePress?: () => void;
  profileImageUrl?: string;
  profileUsername?: string;
  /** Account level badge on the right: your level inside its progress ring. */
  level?: LevelProgress | null;
  onLevelPress?: () => void;
}

export default function DashboardHeader({
  viewMode,
  onViewModeChange,
  title = "Morf",
  onProfilePress,
  profileImageUrl,
  profileUsername,
  level,
  onLevelPress,
}: DashboardHeaderProps) {
  const { currentTheme } = useTheme();
  const { primary, surface } = currentTheme.colors;
  const ink = useInk();
  const [showDropdown, setShowDropdown] = useState(false);

  if (viewMode === undefined || onViewModeChange === undefined) {
    return (
      <View style={styles.container}>
        <Text variant="screenTitle" tone="primary" weight="bold" style={styles.appName}>
          {title}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Image source={require("@/assets/images/icon-original.png")} style={styles.logo} />
        <TouchableOpacity
          style={styles.viewSelector}
          onPress={() => setShowDropdown(!showDropdown)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityHint="Switches between home and feed"
        >
          <Text variant="screenTitle" tone="primary" weight="bold" style={styles.appName}>
            {viewMode === "home" ? "Morf" : "Feed"}
          </Text>
          <Ionicons name={showDropdown ? "chevron-up" : "chevron-down"} size={18} color={ink.muted} />
        </TouchableOpacity>

        <View style={styles.flex} />

        {level ? (
          <TouchableOpacity onPress={onLevelPress} disabled={!onLevelPress} activeOpacity={0.7} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Level ${level.level}`}>
            <LevelRing level={level.level} progress={level.progress} size={40} stroke={4} color={statusAccent(currentTheme)} />
          </TouchableOpacity>
        ) : null}
        {onProfilePress && (
          <TouchableOpacity onPress={onProfilePress} activeOpacity={0.7} hitSlop={8} accessibilityRole="button" accessibilityLabel="View your profile">
            <UserAvatar uri={profileImageUrl} username={profileUsername} size={34} />
          </TouchableOpacity>
        )}
      </View>

      {showDropdown && (
        <>
          <TouchableOpacity style={styles.backdrop} onPress={() => setShowDropdown(false)} activeOpacity={1} />
          <View style={[styles.dropdown, { backgroundColor: surface }]}>
            {VIEWS.map((v) => {
              const selected = v.mode === viewMode;
              return (
                <TouchableOpacity
                  key={v.mode}
                  style={[styles.dropdownItem, selected && { backgroundColor: tint(primary) }]}
                  onPress={() => {
                    setShowDropdown(false);
                    onViewModeChange(v.mode);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Ionicons name={v.icon} size={18} color={selected ? primary : ink.secondary} />
                  <View style={styles.flex}>
                    <Text variant="body" weight="semiBold" tone="primary">{v.title}</Text>
                    <Text variant="meta" tone="muted">{v.subtitle}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: space.xs,
    // Optical inset: round logo needs +4 beyond the gutter to align with the square cards.
    paddingHorizontal: space.xs,
    zIndex: 1000,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
  logo: { width: 40, height: 40, borderRadius: radius.control },
  appName: { letterSpacing: track.display },
  viewSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
  },
  backdrop: {
    position: "absolute",
    top: -100,
    left: -100,
    right: -100,
    bottom: -1000,
    zIndex: 999,
  },
  dropdown: {
    position: "absolute",
    top: 56,
    left: 56,
    minWidth: 210,
    borderRadius: radius.card,
    overflow: "hidden",
    zIndex: 1000,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    padding: space.lg,
  },
});
