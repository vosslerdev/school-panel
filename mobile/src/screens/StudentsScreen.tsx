import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Text, View } from "react-native";

import { devicePost } from "../api";
import { AbsencesData, fmtDate, GroupsOverview } from "../types";
import { colors, S } from "../theme";
import { PressableButton } from "./BindScreen";

export function StudentsScreen() {
  const [overview, setOverview] = useState<GroupsOverview | null>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [absences, setAbsences] = useState<AbsencesData | null>(null);

  const load = useCallback(async () => {
    setOverview(null);
    try {
      const res = await devicePost<GroupsOverview>("/api/teacher", { action: "groups_overview" });
      setOverview(res);
    } catch (e) {
      console.warn(e);
      setOverview({ groups: [], absences: {} });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAbsences = async (studentId: number) => {
    try {
      const res = await devicePost<AbsencesData>("/api/teacher", {
        action: "student_absences",
        student_id: studentId,
      });
      setAbsences(res);
    } catch (e) {
      console.warn(e);
    }
  };

  const group = overview?.groups.find((g) => g.id === groupId);

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      {overview === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <>
          {overview.groups.map((g) => (
            <View key={g.id} style={S.card}>
              <Text style={S.cardTitle}>
                {g.name} · {g.year} · студентов: {g.students.length}
              </Text>
              {g.students.map((s) => (
                <View key={s.id} style={[S.rowBetween, { paddingVertical: 4 }]}>
                  <Text style={S.cardText}>{s.name}</Text>
                  <View style={[S.rowBetween, { gap: 8 }]}>
                    <Text
                      style={[
                        S.badge,
                        overview.absences[s.id] ? S.badgeBad : S.badgeNeutral,
                      ]}
                    >
                      пропусков: {overview.absences[s.id] ?? 0}
                    </Text>
                    <PressableButton
                      label="Пропуски"
                      variant="outline"
                      onPress={() => void openAbsences(s.id)}
                    />
                  </View>
                </View>
              ))}
            </View>
          ))}
          <Text style={S.faint}>
            Показаны все академические группы системы, не только предметы преподавателя
            (P2). Отчёт — только просмотр.
          </Text>
        </>
      )}

      <Modal visible={absences !== null} animationType="slide" onRequestClose={() => setAbsences(null)}>
        <View style={[S.screen, { paddingTop: 60, padding: 16 }]}>
          {absences && (
            <>
              <Text style={S.h1}>{absences.student.name}</Text>
              <Text style={S.muted}>
                Группа {absences.student.group.name} · пропусков по всем предметам:{" "}
                {absences.absences.length}
              </Text>
              <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 8 }}>
                {absences.absences.length === 0 && (
                  <Text style={S.muted}>Пропусков нет</Text>
                )}
                {absences.absences.map((a) => (
                  <View key={a.class_id} style={S.card}>
                    <Text style={S.cardTitle}>{a.discipline_name}</Text>
                    <Text style={S.cardText}>
                      {fmtDate(a.date)} · {a.time_start.slice(0, 5)} · ауд. {a.room}
                    </Text>
                    <Text style={S.cardText}>Преподаватель: {a.teacher_name ?? "—"}</Text>
                  </View>
                ))}
              </ScrollView>
              <PressableButton label="Закрыть" onPress={() => setAbsences(null)} />
            </>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}
