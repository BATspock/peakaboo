import React, { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PointerEvent,
} from "react-native";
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

const IS_WEB = Platform.OS === "web";
// Hover delays: open late enough to skip a passing cursor, close late enough
// to let the cursor travel from the pill up to the picker.
const OPEN_MS = 250;
const CLOSE_MS = 350;
// Mouse clicks shouldn't leave the browser's focus ring on the pill.
const noOutline = IS_WEB ? ({ outlineStyle: "none" } as object) : null;

// Touch taps also fire pointerenter; only a real mouse should hover-open.
function isMouse(e: PointerEvent): boolean {
  return e.nativeEvent.pointerType === "mouse";
}

type Props = {
  sightingId: string;
  initial: ReactionRow[];
};

export default function SightingReactions({ sightingId, initial }: Props) {
  const { session, openAuthSheet } = useAuth();
  const [rows, setRows] = useState<ReactionRow[]>(initial);
  const [pickerOpen, setPickerOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setRows(initial), [initial]);
  useEffect(() => () => clearTimer(), []);

  const userId = session?.user.id ?? null;
  const mine = userId ? rows.find((r) => r.user_id === userId)?.reaction : undefined;

  const counts = new Map<ReactionKey, number>();
  for (const r of rows) counts.set(r.reaction, (counts.get(r.reaction) ?? 0) + 1);
  const summary = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function hoverIn() {
    if (!userId) return;
    clearTimer();
    if (!pickerOpen) timer.current = setTimeout(() => setPickerOpen(true), OPEN_MS);
  }

  function hoverOut() {
    clearTimer();
    timer.current = setTimeout(() => setPickerOpen(false), CLOSE_MS);
  }

  async function setReaction(next: ReactionKey | null) {
    clearTimer();
    setPickerOpen(false);
    if (!userId) {
      openAuthSheet();
      return;
    }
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

  // Tap: close an open picker, else toggle love on / clear your reaction.
  function onTap() {
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setReaction(mine ? null : "love");
  }

  function onLongPress() {
    if (!userId) {
      openAuthSheet();
      return;
    }
    setPickerOpen(true);
  }

  return (
    // One hover area for pill + picker: pointerleave doesn't fire while the
    // cursor is over a descendant, even one positioned outside the box.
    <View
      style={[styles.wrap, pickerOpen && styles.wrapOpen]}
      onPointerEnter={IS_WEB ? (e) => isMouse(e) && hoverIn() : undefined}
      onPointerLeave={IS_WEB ? (e) => isMouse(e) && hoverOut() : undefined}
    >
      {pickerOpen ? (
        <View style={styles.pickerZone}>
          <View style={styles.picker}>
            {REACTIONS.map((r) => (
              <Pressable
                key={r.key}
                onPress={() => setReaction(mine === r.key ? null : r.key)}
                // react-native-web adds `hovered`; RN's types don't know it.
                style={(state) => [
                  styles.pickBtn,
                  noOutline,
                  ((state as { hovered?: boolean }).hovered || state.pressed) &&
                    styles.pickBtnHover,
                  mine === r.key && styles.pickBtnMine,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`React ${r.key}`}
              >
                <Text style={styles.pickEmoji}>{r.emoji}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={onTap}
        onLongPress={onLongPress}
        delayLongPress={300}
        hitSlop={6}
        style={[styles.pill, noOutline, mine && styles.pillMine]}
        accessibilityRole="button"
        accessibilityLabel={mine ? "Remove your reaction" : "React with love"}
      >
        {rows.length === 0 ? (
          <Ionicons name="heart-outline" size={17} color={colors.textSecondary} />
        ) : (
          summary.map(([key, n]) => (
            <View key={key} style={styles.seg}>
              <Text style={styles.pillEmoji}>{EMOJI[key]}</Text>
              <Text style={[styles.pillCount, key === mine && styles.pillCountMine]}>
                {n}
              </Text>
            </View>
          ))
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, alignSelf: "flex-start", position: "relative" },
  wrapOpen: { zIndex: 20 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 36,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pillMine: { borderColor: colors.peak, backgroundColor: colors.peakSoft },
  seg: { flexDirection: "row", alignItems: "center", gap: 3 },
  pillEmoji: { fontSize: 14 },
  pillCount: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  pillCountMine: { color: colors.ember },
  // Floats above the pill; the bottom padding bridges the gap for the cursor.
  // left -48 = avatar + gap in the feed row, so 9 emojis fit one row on phones.
  pickerZone: {
    position: "absolute",
    bottom: "100%",
    left: -48,
    paddingBottom: 6,
  },
  picker: {
    flexDirection: "row",
    flexWrap: "nowrap",
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
  },
  pickBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  pickBtnHover: { backgroundColor: colors.surfaceSoft, transform: [{ scale: 1.15 }] },
  pickBtnMine: { backgroundColor: colors.peakSoft },
  pickEmoji: { fontSize: 20 },
});
