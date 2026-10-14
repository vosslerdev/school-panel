import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { devicePost } from "../api";
import { DisciplineItem, fmtDate, GridData } from "../types";
import { colors, S } from "../theme";

export function SubjectsScreen() {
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
      <Text style={S.muted}>Ваши предметы и пропуски по проведённым парам</Text>
      {disciplines === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        disciplines.map((d) => (
          <View
            key={d.id}
            style={[
              S.card,
              selectedId === d.id && { borderColor: colors.primary, borderWidth: 2 },
            ]}
          >
            <Text style={S.cardTitle}>{d.name}</Text>
            <Text style={S.cardText}>Группа: {d.group.name}</Text>
            <PressableButtonish
              label={selectedId === d.id ? "Обновить таблицу" : "Показать пропуски"}
              onPress={() => void loadGrid(d.id)}
            />
          </View>
        ))
      )}

      {grid && (
        <View style={[S.card, { padding: 0, overflow: "hidden" }]}>
          <ScrollView horizontal>
            <View>
              <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.border }}>
                <Text style={[gridCell, { width: 140, fontWeight: "600" }]}>Студент</Text>
                {grid.classes.map((c) => (
                  <Text key={c.id} style={[gridCell, { width: 76, textAlign: "center", fontWeight: "600" }]}>
                    {fmtDate(c.date)}
                    {"\n"}
                    <Text style={{ fontSize: 10, color: colors.textFaint }}>{c.time_start.slice(0, 5)}</Text>
                  </Text>
                ))}
              </View>
              {grid.students.map((s) => (
                <View key={s.id} style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.border }}>
                  <Text style={[gridCell, { width: 140 }]}>{s.name}</Text>
                  {grid.classes.map((c) => {
                    const mark = grid.marks[`${c.id}:${s.id}`];
                    return (
                      <Text key={c.id} style={[gridCell, { width: 76, textAlign: "center" }]}>
                        {mark === undefined ? "—" : mark ? "✓" : "✗"}
                      </Text>
                    );
                  })}
                </View>
              ))}
              {grid.students.length === 0 && (
                <Text style={[S.muted, { padding: 12 }]}>В группе нет студентов</Text>
              )}
            </View>
          </ScrollView>
          <Text style={[S.faint, { padding: 10 }]}>
            Только просмотр: редактирование пропусков — на вкладке «Расписание».
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

import { Pressable } from "react-native";

const gridCell = {
  paddingVertical: 8,
  paddingHorizontal: 10,
  fontSize: 12,
  color: colors.text,
};

function PressableButtonish({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        alignSelf: "flex-start",
        marginTop: 4,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 8,
        paddingVertical: 6,
        paddingHorizontal: 10,
        backgroundColor: colors.card,
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: "500", color: colors.text }}>{label}</Text>
    </Pressable>
  );
}
