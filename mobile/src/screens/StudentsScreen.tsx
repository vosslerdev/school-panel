import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Text, View } from "react-native";

import { devicePost } from "../api";
import { AbsencesData, fmtDate, GroupsOverview } from "../types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { PressableButton } from "./BindScreen";

export function StudentsScreen() {
  const { colors, S } = useTheme();
  const insets = useSafeAreaInsets();
  const [overview, setOverview] = useState<GroupsOverview | null>(null);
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

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      <Text style={S.screenTitle}>Студенты</Text>
      {overview === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
      ) : overview.groups.length === 0 ? (
        <Text style={S.secondary}>Групп с студентами пока нет — их заводят в веб-клиенте.</Text>
      ) : (
        <>
          {overview.groups.map((g, gi) => (
            <View key={g.id} style={{ gap: 10 }}>
              {/* Группа — заголовок секции, а не карточка: список открыт. */}
              <Text style={S.section}>
                {g.name} · {g.year} курс
              </Text>
              {g.students.map((s) => {
                const n = overview.absences[s.id] ?? 0;
                return (
                  <View key={s.id} style={[S.rowBetween, { paddingVertical: 4 }]}>
                    <Text style={S.body}>{s.name}</Text>
                    <View style={[S.rowBetween, { gap: 12 }]}>
                      <Text
                        style={[S.badge, n > 0 ? S.badgeBad : S.badgeNeutral, S.mono]}
                      >
                        пропусков: {n}
                      </Text>
                      <PressableButton
                        label="Пропуски"
                        variant="outline"
                        onPress={() => void openAbsences(s.id)}
                      />
                    </View>
                  </View>
                );
              })}
              {gi < overview.groups.length - 1 && <View style={S.rule} />}
            </View>
          ))}
          <Text style={S.meta}>
            Все академические группы системы. Отчёт — только просмотр.
          </Text>
        </>
      )}

      {/* Детализация: герой — число пропусков, ниже список занятий. */}
      <Modal visible={absences !== null} animationType="slide" onRequestClose={() => setAbsences(null)}>
        <View style={[S.screen, { paddingTop: insets.top + 12, padding: 20, gap: 12 }]}>
          {absences && (
            <>
              <View style={[S.rowBetween, { alignItems: "flex-start" }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={S.secondary}>{absences.student.group.name}</Text>
                  <Text style={S.hero}>{absences.absences.length}</Text>
                  <Text style={S.secondary}>
                    пропусков всего · {absences.student.name}
                  </Text>
                </View>
                <PressableButton label="Закрыть" variant="outline" onPress={() => setAbsences(null)} />
              </View>
              <View style={S.rule} />
              <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
                {absences.absences.length === 0 && (
                  <Text style={S.secondary}>Пропусков нет.</Text>
                )}
                {absences.absences.map((a) => (
                  <View key={a.class_id} style={[S.rowBetween, { paddingVertical: 6, gap: 12 }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={S.cardTitle}>{a.discipline_name}</Text>
                      <Text style={S.secondary}>
                        {fmtDate(a.date)} · {a.time_start.slice(0, 5)} · ауд. {a.room}
                      </Text>
                    </View>
                    <Text style={[S.meta, { textAlign: "right" }]}>
                      {a.teacher_name ?? "—"}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}
