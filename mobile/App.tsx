import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { bindDevice } from "./src/api";
import { loadIdentity } from "./src/keys";
import { BindScreen } from "./src/screens/BindScreen";
import { ScheduleScreen } from "./src/screens/ScheduleScreen";
import { SubjectsScreen } from "./src/screens/SubjectsScreen";
import { StudentsScreen } from "./src/screens/StudentsScreen";
import { colors, S } from "./src/theme";

const Tabs = createBottomTabNavigator();

export default function App() {
  const [state, setState] = useState<"loading" | "bind" | "app">("loading");
  const [teacherName, setTeacherName] = useState("");

  useEffect(() => {
    void loadIdentity().then((id) => setState(id ? "app" : "bind"));
  }, []);

  const unbind = useCallback(() => {
    setTeacherName("");
    setState("bind");
  }, []);

  if (state === "loading") {
    return (
      <View style={S.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (state === "bind") {
    return (
      <View style={{ flex: 1 }}>
        <BindScreen
          onBound={(name) => {
            setTeacherName(name);
            setState("app");
          }}
        />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <View style={styles.topBar}>
        <Text style={styles.topTitle}>Кабинет преподавателя</Text>
        <Pressable
          onPress={unbind}
          hitSlop={8}
        >
          <Text style={styles.unbind}>Отвязать</Text>
        </Pressable>
      </View>
      <Tabs.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        }}
      >
        <Tabs.Screen name="schedule" options={{ title: "Расписание" }} component={ScheduleScreen} />
        <Tabs.Screen name="subjects" options={{ title: "Предметы" }} component={SubjectsScreen} />
        <Tabs.Screen name="students" options={{ title: "Студенты" }} component={StudentsScreen} />
      </Tabs.Navigator>
      {teacherName !== "" && <Text style={styles.who}>{teacherName}</Text>}
    </NavigationContainer>
  );
}

// Экран привязки остаётся доступным через отдельный экспорт для тестов
export { BindScreen };

const styles = StyleSheet.create({
  topBar: {
    paddingTop: 52,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  unbind: { fontSize: 13, color: colors.danger },
  who: {
    textAlign: "center",
    fontSize: 11,
    color: colors.textFaint,
    backgroundColor: colors.bg,
    paddingVertical: 4,
  },
});
