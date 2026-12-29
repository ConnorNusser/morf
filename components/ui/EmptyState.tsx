import { Text, useInk } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { radius, screenGutter, space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import StatusButton from "@/components/ui/StatusButton";
import React, { ComponentProps } from "react";
import {
  Image,
  ImageSourcePropType,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

interface EmptyStateProps {
  /** Emblem-style illustration (the app's rank-art language) — preferred over `icon`. */
  art?: ImageSourcePropType;
  /** Ionicon fallback for contextual states (e.g. search misses). */
  icon?: ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle?: string;
  cta?: {
    label: string;
    onPress: () => void;
    icon?: ComponentProps<typeof Ionicons>["name"];
  };
}

function EmptyState({ art, icon, title, subtitle, cta }: EmptyStateProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();

  return (
    <View style={styles.container}>
      {art ? (
        <Image source={art} style={styles.art} resizeMode="contain" />
      ) : (
        icon && <Ionicons name={icon} size={48} color={ink.ghost} />
      )}
      <Text variant="title" tone="primary" weight="semiBold" style={styles.title}>
        {title}
      </Text>
      {subtitle && (
        <Text variant="body" tone="secondary" style={styles.subtitle}>
          {subtitle}
        </Text>
      )}
      {cta && (
        <StatusButton title={cta.label} icon={cta.icon} onPress={cta.onPress} style={styles.cta} />
      )}
    </View>
  );
}

export default React.memo(EmptyState);

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  art: {
    width: 84,
    height: 84,
  },
  title: {
    marginTop: space.lg,
  },
  subtitle: {
    marginTop: space.sm,
    textAlign: "center",
  },
  cta: {
    marginTop: space.section,
  },
});
