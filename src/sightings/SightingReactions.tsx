import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthContext";
import { colors, radii } from "../theme";

// Keys must match the check constraint in 0018_sighting_reactions.sql.
export const REACTIONS = [
  { key: "love", emoji: "❤️" },
  { key: "happy", emoji: "😊" },
  { key: "sad", emoji: "😢" },
  { key: "okay", emoji: "👌" },
  { key: "mountain", emoji: "🏔️" },
  { key: "skyline", emoji: "🏙️" },
  { key: "sun", emoji: "☀️" },
  { key: "rain", emoji: "🌧️" },
  { key: "snow", emoji: "❄️" },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]["key"];
export type ReactionRow = { user_id: string; reaction: ReactionKey };

const EMOJI = Object.fromEntries(REACTIONS.map((r) => [r.key, r.emoji])) as Record<
  ReactionKey,
  string
>;

type Props = {
  sightingId: string;
  initial: ReactionRow[];
};

export default function SightingReactions({ sightingId, initial }: Props) {
  const { session, openAuthSheet } = useAuth();
  const [rows, setRows] = useState<ReactionRow[]>(initial);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => setRows(initial), [initial]);

  const userId = session?.user.id ?? null;
  const mine = userId ? rows.find((r) => r.user_id === userId)?.reaction : undefined;

  const counts = new Map<ReactionKey, number>();
  for (const r of rows) counts.set(r.reaction, (counts.get(r.reaction) ?? 0) + 1);
  const summary = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  async function setReaction(next: ReactionKey | null) {
    if (!userId) {
      openAuthSheet();
      return;
    }
    setPickerOpen(false);
    const prev = rows;
    const others = rows.filter((r) => r.user_id !== userId);
    setRows(next ? [...others, { user_id: userId, reaction: next }] : others);

    const { error } = next
      ? await supabase
          .from("sighting_reactions")
          .upsert(
            { sighting_id: sightingId, user_id: userId, reaction: next },
            { onConflict: "sighting_id,user_id" },
          )
      : await supabase
          .from("sighting_reactions")
          .delete()
          .eq("sighting_id", sightingId)
          .eq("user_id", userId);

    if (error) {
      // eslint-disable-next-line no-console
      console.warn("[reactions] save failed", error.message);
      setRows(prev);
    }
  }

  // Tap: toggle love on, or clear whatever you picked.
  function onTap() {
    setReaction(mine ? null : "love");
  }

  function openPicker() {
    if (!userId) {
      openAuthSheet();
      return;
    }
    setPickerOpen(true);
  }

  return (
    <Pressable
      // Hover on the whole row so the picker stays open while moving onto it.
      onHoverIn={Platform.OS === "web" && userId ? () => setPickerOpen(true) : undefined}
      onHoverOut={Platform.OS === "web" ? () => setPickerOpen(false) : undefined}
      style={styles.wrap}
    >
      <View style={styles.bar}>
        <Pressable
          onPress={onTap}
          onLongPress={openPicker}
          delayLongPress={300}
          hitSlop={6}
          style={[styles.heartBtn, mine && styles.heartBtnActive]}
          accessibilityRole="button"
          accessibilityLabel={mine ? "Remove your reaction" : "React with love"}
        >
          {mine ? (
            <Text style={styles.emoji}>{EMOJI[mine]}</Text>
          ) : (
            <Ionicons name="heart-outline" size={18} color={colors.textSecondary} />
          )}
        </Pressable>
        {summary.map(([key, n]) => (
          <View key={key} style={[styles.chip, key === mine && styles.chipMine]}>
            <Text style={styles.chipEmoji}>{EMOJI[key]}</Text>
            <Text style={styles.chipCount}>{n}</Text>
          </View>
        ))}
      </View>
      {pickerOpen ? (
        <View style={styles.picker}>
          {REACTIONS.map((r) => (
            <Pressable
              key={r.key}
              onPress={() => setReaction(mine === r.key ? null : r.key)}
              style={[styles.pickBtn, mine === r.key && styles.pickBtnActive]}
              accessibilityRole="button"
              accessibilityLabel={`React ${r.key}`}
            >
              <Text style={styles.pickEmoji}>{r.emoji}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, gap: 6, alignSelf: "flex-start" },
  bar: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  heartBtn: {
    width: 32,
    height: 28,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  heartBtnActive: { borderColor: colors.peak, backgroundColor: colors.peakSoft },
  emoji: { fontSize: 15 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  chipMine: { borderWidth: 1, borderColor: colors.peak },
  chipEmoji: { fontSize: 13 },
  chipCount: { fontSize: 12, fontWeight: "700", color: colors.textSecondary },
  picker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 2,
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pickBtn: { padding: 4, borderRadius: radii.pill },
  pickBtnActive: { backgroundColor: colors.peakSoft },
  pickEmoji: { fontSize: 20 },
});
