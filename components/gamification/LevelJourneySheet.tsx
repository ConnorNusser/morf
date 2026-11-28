// The level journey, status-window style: a "quest line" up the letter-rank
// ladder (E− → S+). A glowing current-rank panel on top (crest, LV, EXP cells
// through the rank, [NEXT RANK]), then the ladder as a vertical rail from S at
// the top down to E: reached tiers are lit crests on a lit rail, the current
// tier is framed with its step tiles, locked tiers are faint with a lock.
// Full-screen modal opened from the level plate / Level panel.
import { Text } from "@/components/Themed";
import ScreenModal from "@/components/ui/ScreenModal";
import StatusPanel, { StatusFontContext } from "@/components/ui/StatusPanel";
import StatusSheen from "@/components/ui/StatusSheen";
import StatusTag from "@/components/ui/StatusTag";
import { useTheme } from "@/contexts/ThemeContext";
import { LevelProgress, totalXpForLevel } from "@/lib/gamification/levelCurve";
import { formatXp } from "@/lib/gamification/levelDisplay";
import { nextRank, RANKS, rankForLevel, TIERS } from "@/lib/gamification/ranks";
import { rankHue, STATUS_FONT, statusFrame, statusGlow, statusRadius } from "@/lib/ui/status";
import { screenGutter, space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

interface Props {
  visible: boolean;
  onClose: () => void;
  level: LevelProgress | null;
}

const CELLS = 10;
const pretty = (n: string) => n.replace("-", "−");

export default function LevelJourneySheet({ visible, onClose, level }: Props) {
  const { currentTheme } = useTheme();
  if (!level) return null;
  const current = rankForLevel(level.level);
  const next = nextRank(level.level);
  const hue = rankHue(current.tier);
  // Progress through the current rank (by XP).
  const rankStartXp = totalXpForLevel(current.minLevel);
  const rankEndXp = next ? totalXpForLevel(next.minLevel) : rankStartXp + 1;
  const rankProgress = next ? (level.totalXp - rankStartXp) / Math.max(1, rankEndXp - rankStartXp) : 1;
  const xpToNextRank = next ? Math.max(0, rankEndXp - level.totalXp) : 0;
  const lit = Math.floor(Math.max(0, Math.min(1, rankProgress)) * CELLS);
  const muted = currentTheme.colors.text + "40";

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Level journey">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* ---- Current rank ---- */}
        <StatusPanel title="Current rank" color={hue}>
          <View style={styles.hero}>
            <View style={[styles.crestGlow, { shadowColor: hue }]}>
              <View style={[styles.crest, { backgroundColor: hue }]}>
                <Text style={styles.crestText}>{pretty(current.name)}</Text>
                <StatusSheen width={76} duration={900} rest={2400} />
              </View>
            </View>
            <View style={styles.heroText}>
              <Text variant="meta" tone="secondary" style={styles.caps}>RANK {pretty(current.name)}</Text>
              <Text variant="hero" weight="bold" tone="primary" style={styles.tabular}>LV {level.level}</Text>
              <Text variant="meta" tone="secondary" style={styles.tabular}>
                {formatXp(level.totalXp)} EXP total
              </Text>
            </View>
          </View>
          <View style={styles.cells}>
            {Array.from({ length: CELLS }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.cell,
                  { backgroundColor: i < lit ? hue : hue + "1F" },
                  i < lit && { shadowColor: hue, shadowOpacity: statusGlow.bar, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
                ]}
              />
            ))}
          </View>
          <StatusFontContext.Provider value={false}>
            <View style={styles.nextLine}>
              {next ? (
                <StatusTag tag="Next rank" color={hue}>
                  {pretty(next.name)} at Lv {next.minLevel} · {formatXp(xpToNextRank)} EXP to go
                </StatusTag>
              ) : (
                <StatusTag tag="Max rank" color={hue}>You reached the top of the ladder.</StatusTag>
              )}
            </View>
          </StatusFontContext.Provider>
        </StatusPanel>

        {/* ---- Quest line: E at the top, the road ahead below ---- */}
        <StatusFontContext.Provider value={true}>
          <Text variant="meta" weight="bold" style={[styles.sectionLabel, { color: hue }]}>QUEST LINE</Text>
        </StatusFontContext.Provider>
        <View style={styles.ladder}>
          {TIERS.map((t, idx, arr) => {
            const steps = RANKS.filter(r => r.tier === t.id);
            const reached = level.level >= t.minLevel;
            const isCurrentTier = current.tier === t.id;
            const tHue = rankHue(t.id);
            const nextT = TIERS[t.index + 1];
            const last = idx === arr.length - 1;
            // The rail down to the next tier is lit once you've reached that tier.
            const railLit = !!nextT && level.level >= nextT.minLevel;
            return (
              <Animated.View key={t.id} entering={FadeInDown.duration(220).delay(idx * 50)} style={styles.node}>
                <View style={styles.railCol}>
                  <View
                    style={[
                      styles.nodeTile,
                      reached
                        ? { backgroundColor: tHue, shadowColor: tHue, shadowOpacity: isCurrentTier ? statusGlow.glyph : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } }
                        : { borderWidth: 1.5, borderColor: muted },
                    ]}
                  >
                    {reached ? (
                      <Text style={styles.nodeText}>{t.name}</Text>
                    ) : (
                      <Ionicons name="lock-closed" size={14} color={muted} />
                    )}
                  </View>
                  {!last ? <View style={[styles.rail, { backgroundColor: railLit ? tHue + "99" : muted }]} /> : null}
                </View>

                <View style={[styles.nodeBody, isCurrentTier && [styles.currentBody, statusFrame(tHue, "soft")]]}>
                  <View style={styles.nodeHead}>
                    <StatusFontContext.Provider value={true}>
                      <Text variant="body" weight="bold" style={{ color: reached ? tHue : muted, letterSpacing: 1 }}>
                        RANK {t.name}
                      </Text>
                    </StatusFontContext.Provider>
                    <Text variant="meta" tone={reached ? "secondary" : "faint"} style={styles.tabular}>
                      Lv {t.minLevel}{nextT ? `–${nextT.minLevel - 1}` : "+"}
                    </Text>
                  </View>
                  <View style={styles.steps}>
                    {steps.map(r => {
                      const isCurrent = r.index === current.index;
                      const got = r.index <= current.index;
                      return (
                        <View
                          key={r.id}
                          style={[
                            styles.step,
                            got ? { backgroundColor: isCurrent ? tHue : tHue + "33", borderColor: tHue } : { borderColor: muted },
                          ]}
                        >
                          <StatusFontContext.Provider value={true}>
                            <Text
                              variant="meta"
                              weight="bold"
                              style={{ color: isCurrent ? "#0B0C10" : got ? tHue : muted }}
                            >
                              {pretty(r.name)}
                            </Text>
                          </StatusFontContext.Provider>
                          <Text variant="meta" style={[styles.stepLv, { color: isCurrent ? "#0B0C10AA" : muted }]}>
                            Lv {r.minLevel}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                  {isCurrentTier ? (
                    <View style={styles.youTag}>
                      <StatusTag tag="You are here" color={tHue} />
                    </View>
                  ) : null}
                </View>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
    </ScreenModal>
  );
}

const NODE = 40;

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingBottom: space.section * 2 },
  hero: { flexDirection: "row", alignItems: "center", gap: space.lg },
  crestGlow: { shadowOpacity: statusGlow.glyph, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  crest: { width: 76, height: 76, borderRadius: statusRadius, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  crestText: { fontFamily: STATUS_FONT.black, fontSize: 30, color: "#0B0C10" },
  heroText: { flex: 1, gap: 2 },
  caps: { letterSpacing: 2 },
  tabular: { fontVariant: ["tabular-nums"] },
  cells: { flexDirection: "row", gap: 4, marginTop: space.lg },
  cell: { flex: 1, height: 10, borderRadius: 1 },
  nextLine: { marginTop: space.md },
  sectionLabel: { letterSpacing: 3, marginTop: space.section, marginBottom: space.md },
  ladder: {},
  node: { flexDirection: "row", gap: space.md },
  railCol: { width: NODE, alignItems: "center" },
  nodeTile: { width: NODE, height: NODE, borderRadius: statusRadius, alignItems: "center", justifyContent: "center" },
  nodeText: { fontFamily: STATUS_FONT.black, fontSize: 18, color: "#0B0C10" },
  rail: { width: 2, flex: 1, minHeight: space.lg, marginVertical: 4 },
  nodeBody: { flex: 1, paddingBottom: space.lg, gap: space.sm },
  currentBody: { padding: space.md, marginBottom: space.md },
  nodeHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", minHeight: NODE - 8 },
  steps: { flexDirection: "row", gap: space.sm },
  step: { flex: 1, borderWidth: 1, borderRadius: statusRadius - 2, paddingVertical: space.xs + 2, alignItems: "center", gap: 1 },
  stepLv: { fontSize: 11, lineHeight: 14 },
  youTag: { marginTop: 2 },
});
