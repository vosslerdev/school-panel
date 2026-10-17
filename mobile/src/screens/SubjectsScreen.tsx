import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { devicePost } from "../api";
import { DisciplineItem, fmtDate, GridData } from "../types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";

export function SubjectsScreen() {
  const { colors, S } = useTheme();
  const insets = useSafeAreaInsets();
  const [disciplines, setDisciplines] = useState<DisciplineItem[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [grid, setGrid] = useState<GridData | null>(null);

  useEffect(() => {
    void devicePost<{ items: DisciplineItem[] }>("/api/teacher", { action: "my_disciplines" })
      .then((r) => setDisciplines(r.items))
      .catch((e) => {
        console.warn(e);
        setDisciplines([]);
      });
  }, []);

  const loadGrid = useCallback(
    async (id: number) => {
      setSelectedId(id);
      setGrid(null);
      try {
        const res = await devicePost<GridData>("/api/teacher", {
          action: "discipline_grid",
          discipline_id: id,
        });
        setGrid(res);
      } catch (e) {
        console.warn(e);
      }
    },
    [],
  );

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      <Text style={S.screenTitle}>Предметы</Text>
      <Text style={S.secondary}>Отчёт по пропускам: студенты × проведённые пары</Text>
      {disciplines === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
      ) : disciplines.length === 0 ? (
        <Text style={S.secondary}>
          Предметов пока нет — они создаются на веб-клиенте в разделе «Предметы».
        </Text>
      ) : (
        disciplines.map((d) => (
          <View key={d.id} style={{ gap: 8 }}>
            <Text style={S.cardTitle}>{d.name}</Text>
            <Text style={S.secondary}>Группа: {d.group.name}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <Pressable
                onPress={() => void loadGrid(d.id)}
                style={{
                  borderWidth: 1,
                  borderColor: colors.ink3,
                  borderRadius: 999,
                  height: 36,
                  paddingHorizontal: 16,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "500" }}>
                  {selectedId === d.id ? "Обновить таблицу" : "Показать пропуски"}
                </Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      {grid && (
        <View style={{ gap: 8 }}>
          <Text style={S.section}>
            {grid.discipline.name} · {grid.discipline.group.name}
          </Text>
          <View style={[S.card, { padding: 0, overflow: "hidden" }]}>
            <ScrollView horizontal>
              <View>
                <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.rule }}>
                  <Text style={[gridCell, { width: 140, fontWeight: "600", color: colors.ink }]}>Студент</Text>
                  {grid.classes.map((cl) => (
                    <Text key={cl.id} style={[gridCell, { width: 76, textAlign: "center", fontWeight: "600", color: colors.ink }]}>
                      {fmtDate(cl.date)}
                      {"\n"}
                      <Text style={{ fontSize: 10, color: colors.ink3 }}>{cl.time_start.slice(0, 5)}</Text>
                    </Text>
                  ))}
                </View>
                {grid.students.map((s) => (
                  <View key={s.id} style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: colors.rule }}>
                    <Text style={[gridCell, { width: 140, color: colors.ink }]}>{s.name}</Text>
                    {grid.classes.map((cl) => {
                      const mark = grid.marks[`${cl.id}:${s.id}`];
                      return (
                        <Text key={cl.id} style={[gridCell, { width: 76, textAlign: "center" }]}>
                          {mark === undefined ? (
                            <Text style={{ color: colors.ink3 }}>—</Text>
                          ) : mark ? (
                            <Text style={{ color: colors.positive }}>✓</Text>
                          ) : (
                            <Text style={{ color: colors.negative }}>✗</Text>
                          )}
                        </Text>
                      );
                    })}
                  </View>
                ))}
                {grid.students.length === 0 && (
                  <Text style={[S.secondary, { padding: 12 }]}>В группе нет студентов.</Text>
                )}
              </View>
            </ScrollView>
          </View>
          <Text style={S.meta}>Только просмотр: редактирование — на вкладке «Расписание».</Text>
        </View>
      )}
    </ScrollView>
  );
}

const gridCell = {
  paddingVertical: 10,
  paddingHorizontal: 10,
  fontSize: 12,
};
