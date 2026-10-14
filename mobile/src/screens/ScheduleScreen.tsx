import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Switch, Text, View } from "react-native";

import { devicePost } from "../api";
import { ClassItem, fmtDate, StudentItem } from "../types";
import { PressableButton } from "./BindScreen";
import { colors, S } from "../theme";

export function ScheduleScreen() {
  const [items, setItems] = useState<ClassItem[] | null>(null);
  const [selected, setSelected] = useState<ClassItem | null>(null);
  const [roster, setRoster] = useState<StudentItem[]>([]);
  const [marks, setMarks] = useState<Record<number, boolean>>({});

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

  const toggle = async (studentId: number, present: boolean) => {
    if (!selected) return;
    setMarks((p) => ({ ...p, [studentId]: present }));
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

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      {items === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : items.length === 0 ? (
        <Text style={[S.muted, { textAlign: "center", marginTop: 40 }]}>Занятий нет</Text>
      ) : (
        items.map((c) => (
          <View key={c.id} style={S.card}>
            <Text style={S.cardTitle}>
              {c.discipline.name} · {c.discipline.group.name}
            </Text>
            <Text style={S.cardText}>
              {fmtDate(c.date)} · {c.time_start.slice(0, 5)}–{c.time_end.slice(0, 5)} · ауд. {c.room}
            </Text>
            <PressableButton
              label="Отметить посещаемость"
              variant="outline"
              onPress={() => void openClass(c)}
            />
          </View>
        ))
      )}

      <Modal visible={selected !== null} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={[S.screen, { paddingTop: 60, padding: 16 }]}>
          {selected && (
            <>
              <Text style={S.h1}>{selected.discipline.name}</Text>
              <Text style={S.muted}>
                {fmtDate(selected.date)} · {selected.time_start.slice(0, 5)}–
                {selected.time_end.slice(0, 5)} · группа {selected.discipline.group.name} · ауд.{" "}
                {selected.room}
              </Text>
              <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 8 }}>
                {roster.length === 0 && <Text style={S.muted}>В группе нет студентов</Text>}
                {roster.map((s) => (
                  <View key={s.id} style={[S.card, S.rowBetween]}>
                    <Text style={S.cardTitle}>{s.name}</Text>
                    <View style={[S.rowBetween, { gap: 8 }]}>
                      <Text style={S.faint}>присутствует</Text>
                      <Switch
                        value={marks[s.id] ?? false}
                        onValueChange={(v) => void toggle(s.id, v)}
                        trackColor={{ true: colors.ok }}
                      />
                    </View>
                  </View>
                ))}
              </ScrollView>
              <PressableButton label="Готово" onPress={() => setSelected(null)} />
            </>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

export function toastError(e: unknown): void {
  console.warn(e instanceof Error ? e.message : String(e));
}
