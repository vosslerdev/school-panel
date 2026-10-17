import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  Vibration,
  ActivityIndicator,
  Modal,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { devicePost } from "../api";
import { ClassItem, fmtDate, StudentItem } from "../types";
import { useTheme } from "../theme";
import { PressableButton } from "./BindScreen";

// Экран «Сегодня» — ядро приложения: открылся → видишь текущую/ближайшую
// пару → одним нажатием открываешь журнал и отмечаешь. Полное расписание
// свёрнуто за кнопкой «Показать все», чтобы не мешать рутине.

const todayISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const minutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

const byStart = (a: ClassItem, b: ClassItem): number => minutes(a.time_start) - minutes(b.time_start);

export function ScheduleScreen() {
  const { colors, S } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ClassItem[] | null>(null);
  const [selected, setSelected] = useState<ClassItem | null>(null);
  const [roster, setRoster] = useState<StudentItem[]>([]);
  const [marks, setMarks] = useState<Record<number, boolean>>({});
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setItems(null);
    try {
      const res = await devicePost<{ items: ClassItem[] }>("/api/teacher", { action: "schedule" });
      setItems(res.items);
    } catch (e) {
      toastError(e);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const today = todayISO();
  const nowMin = minutes(
    `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`,
  );

  const todays = (items ?? []).filter((c) => c.date === today).sort(byStart);
  const ongoing = todays.find((c) => minutes(c.time_start) <= nowMin && minutes(c.time_end) > nowMin);
  const nextToday = todays.find((c) => minutes(c.time_start) > nowMin);
  const upcoming = (items ?? [])
    .filter((c) => c.date > today)
    .sort((a, b) => a.date.localeCompare(b.date) || byStart(a, b));
  const hero = ongoing ?? nextToday ?? upcoming[0] ?? null;
  const rest = (items ?? []).filter((c) => c !== hero);

  const openClass = async (c: ClassItem) => {
    setSelected(c);
    setRoster([]);
    setMarks({});
    try {
      const res = await devicePost<{
        students: StudentItem[];
        statuses: { student_id: number; present: boolean }[];
      }>("/api/teacher", { action: "roster", class_id: c.id });
      setRoster(res.students);
      setMarks(Object.fromEntries(res.statuses.map((s) => [s.student_id, s.present])));
    } catch (e) {
      toastError(e);
    }
  };

  // Сигнатура «пробив»: пружина строки и короткая вибрация на смене отметки.
  const scales = useRef(new Map<number, Animated.Value>()).current;
  const scaleFor = (id: number) => {
    let v = scales.get(id);
    if (!v) {
      v = new Animated.Value(1);
      scales.set(id, v);
    }
    return v;
  };

  const toggle = async (studentId: number, present: boolean) => {
    if (!selected) return;
    setMarks((p) => ({ ...p, [studentId]: present }));
    Vibration.vibrate(10);
    Animated.sequence([
      Animated.timing(scaleFor(studentId), { toValue: 0.97, duration: 70, useNativeDriver: true }),
      Animated.spring(scaleFor(studentId), { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    try {
      await devicePost("/api/teacher", {
        action: "set_presence",
        class_id: selected.id,
        student_id: studentId,
        present,
      });
    } catch (e) {
      setMarks((p) => ({ ...p, [studentId]: !present }));
      toastError(e);
    }
  };

  const marked = Object.values(marks).filter(Boolean).length;

  const heroLabel = ongoing ? "Идёт сейчас" : nextToday ? "Следующая пара" : hero ? "Ближайшая пара" : "";

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      <Text style={S.screenTitle}>Сегодня</Text>
      <Text style={S.secondary}>{fmtDate(today)}</Text>

      {items === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
      ) : (
        <>
          {/* Герой: та пара, которую открывают прямо сейчас. */}
          {hero ? (
            <View style={S.card}>
              <Text
                style={[
                  S.badge,
                  {
                    backgroundColor: ongoing ? colors.accent : colors.rule,
                    color: ongoing ? colors.onAccent : colors.ink2,
                    alignSelf: "flex-start",
                  },
                ]}
              >
                {heroLabel}
              </Text>
              <Text style={[S.hero, { fontSize: 40 }]}>
                {hero.time_start.slice(0, 5)}–{hero.time_end.slice(0, 5)}
              </Text>
              <Text style={S.cardTitle}>{hero.discipline.name}</Text>
              <Text style={S.cardText}>
                {hero.discipline.group.name} · ауд. {hero.room}
                {hero.date !== today ? ` · ${fmtDate(hero.date)}` : ""}
              </Text>
              {ongoing ? (
                <PressableButton label="Открыть журнал" onPress={() => void openClass(hero)} />
              ) : (
                <View style={{ alignSelf: "flex-start" }}>
                  <PressableButton
                    label="Открыть журнал"
                    variant="outline"
                    onPress={() => void openClass(hero)}
                  />
                </View>
              )}
            </View>
          ) : (
            <View style={S.card}>
              <Text style={S.cardTitle}>Сегодня занятий нет</Text>
              <Text style={S.cardText}>Открывайте «Предметы» и «Студенты», чтобы посмотреть отчёты.</Text>
            </View>
          )}

          {/* Остальные пары на сегодня. */}
          {todays.filter((c) => c !== hero).length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={S.section}>Сегодня ещё</Text>
              {todays
                .filter((c) => c !== hero)
                .map((c) => (
                  <ClassRow key={c.id} c={c} colors={colors} S={S} onOpen={() => void openClass(c)} />
                ))}
            </View>
          )}

          {/* Полное расписание — по желанию, не мешает рутине. */}
          {rest.length > 0 && (
            <View style={{ gap: 8 }}>
              <Pressable onPress={() => setShowAll((p) => !p)} hitSlop={8}>
                <Text style={{ color: colors.accent, fontSize: 14, fontWeight: "500" }}>
                  {showAll ? "Скрыть всё расписание" : "Показать всё расписание"}
                </Text>
              </Pressable>
              {showAll && (
                <View style={{ gap: 4 }}>
                  {rest.map((c, i, arr) => (
                    <View key={c.id} style={{ gap: 4 }}>
                      {(i === 0 || arr[i - 1].date !== c.date) && (
                        <Text style={[S.meta, { marginTop: i === 0 ? 0 : 12 }]}>{fmtDate(c.date)}</Text>
                      )}
                      <ClassRow c={c} colors={colors} S={S} onOpen={() => void openClass(c)} />
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </>
      )}

      {/* Журнал пары: кто пришёл, сводка и «пробив» отметок. */}
      <Modal
        visible={selected !== null}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <View style={[S.screen, { paddingTop: insets.top + 12, padding: 20, gap: 12 }]}>
          {selected && (
            <>
              <View style={[S.rowBetween, { alignItems: "flex-start" }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[S.hero, { fontSize: 40 }]}>{selected.time_start.slice(0, 5)}</Text>
                  <Text style={S.section}>{selected.discipline.name}</Text>
                  <Text style={S.secondary}>
                    {fmtDate(selected.date)} · группа {selected.discipline.group.name} · ауд.{" "}
                    {selected.room}
                  </Text>
                </View>
                <PressableButton label="Готово" variant="outline" onPress={() => setSelected(null)} />
              </View>
              <Text style={S.secondary}>
                Отмечено: {marked} из {roster.length}
              </Text>
              <View style={S.rule} />
              <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
                {roster.length === 0 && <Text style={S.secondary}>В группе нет студентов.</Text>}
                {roster.map((s) => (
                  <Animated.View
                    key={s.id}
                    style={[
                      S.card,
                      S.rowBetween,
                      { paddingVertical: 12, transform: [{ scale: scaleFor(s.id) }] },
                    ]}
                  >
                    <Text style={S.cardTitle}>{s.name}</Text>
                    <View style={[S.rowBetween, { gap: 8 }]}>
                      <Text style={S.meta}>присутствует</Text>
                      <Switch
                        value={marks[s.id] ?? false}
                        onValueChange={(v) => void toggle(s.id, v)}
                        trackColor={{ false: colors.rule, true: colors.positive }}
                        thumbColor="#ffffff"
                      />
                    </View>
                  </Animated.View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

/** Строка занятия вне героя: время, предмет, группа; нажатие открывает журнал. */
function ClassRow({
  c,
  colors,
  S,
  onOpen,
}: {
  c: ClassItem;
  colors: ReturnType<typeof useTheme>["colors"];
  S: ReturnType<typeof useTheme>["S"];
  onOpen: () => void;
}) {
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [
        S.card,
        S.rowBetween,
        { paddingVertical: 12, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={S.cardTitle}>{c.discipline.name}</Text>
        <Text style={S.cardText}>
          {c.discipline.group.name} · ауд. {c.room}
        </Text>
      </View>
      <Text style={[S.hero, { fontSize: 20, letterSpacing: -0.2 }]}>{c.time_start.slice(0, 5)}</Text>
    </Pressable>
  );
}

export function toastError(e: unknown): void {
  console.warn(e instanceof Error ? e.message : String(e));
}
