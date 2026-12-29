// Home's one progress card: strength rank (a letter) and account level (a
// number). Strength opens the overall strength modal, level opens the journey.
import Card from "@/components/Card";
import LevelJourneySheet from "@/components/gamification/LevelJourneySheet";
import { LevelProgressRow } from "@/components/gamification/StatusLevelPanel";
import OverallStrengthModal from "@/components/OverallStrengthModal";
import { Text, useInk } from "@/components/Themed";
import Divider from "@/components/ui/Divider";
import { getStrengthTier } from "@/lib/data/strengthStandards";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { nextTierLine, prettyTier } from "@/lib/gamification/strengthDisplay";
import { STATUS_FONT } from "@/lib/ui/status";
import { tierFoil } from "@/lib/ui/tierFoil";
import { space } from "@/lib/ui/tokens";
import { type } from "@/lib/ui/typography";
import { getPercentileSuffix } from "@/lib/utils/utils";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

interface Props {
  /** Overall strength percentile; 0 = unranked. */
  percentile: number;
  level: LevelProgress | null;
}

export default function StrengthLevelCard({ percentile, level }: Props) {
  const ink = useInk();
  const [open, setOpen] = useState<"strength" | "level" | null>(null);
  const close = () => setOpen(null);
  const ranked = percentile > 0;

  return (
    <>
      <Card>
        <TouchableOpacity
          style={styles.strength}
          activeOpacity={0.7}
          onPress={() => setOpen("strength")}
          accessibilityRole="button"
        >
          {ranked ? (
            <Text style={[styles.letter, { color: tierFoil(percentile).light }]}>
              {prettyTier(getStrengthTier(percentile))}
            </Text>
          ) : null}
          <View style={styles.flex}>
            <Text variant="body" weight="semiBold" tone="primary">
              {ranked ? `Strength: ${percentile}${getPercentileSuffix(percentile)} percentile` : "No strength rank yet"}
            </Text>
            <Text variant="meta" tone="secondary">
              {ranked
                ? (nextTierLine(percentile) ?? "Top rank reached")
                : "Log a main lift to get ranked"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={ink.muted} />
        </TouchableOpacity>
        {level ? (
          <>
            <Divider spacing={space.md} />
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setOpen("level")}
              accessibilityRole="button"
            >
              <LevelProgressRow level={level} />
            </TouchableOpacity>
          </>
        ) : null}
      </Card>

      <OverallStrengthModal visible={open === "strength"} onClose={close} />
      <LevelJourneySheet visible={open === "level"} onClose={close} level={level} />
    </>
  );
}

const styles = StyleSheet.create({
  strength: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, gap: 2 },
  letter: { fontFamily: STATUS_FONT.black, fontSize: type.header },
});
