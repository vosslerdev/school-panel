import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { loadIdentity } from "./src/keys";
import { BindScreen } from "./src/screens/BindScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { ScheduleScreen } from "./src/screens/ScheduleScreen";
import { SubjectsScreen } from "./src/screens/SubjectsScreen";
import { StudentsScreen } from "./src/screens/StudentsScreen";
import { useTheme } from "./src/theme";

const Tabs = createBottomTabNavigator();

// Выход из приложения = отвязка устройства: экран «Профиль» вызывает её
// через контекст, провайдер живёт в Root рядом с состоянием привязки.
const UnbindContext = createContext<() => void>(() => {});

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const { colors, S, scheme } = useTheme();
  const insets = useSafeAreaInsets();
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
      <View style={[S.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.accent} />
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

  const navTheme = {
    ...DefaultTheme,
    dark: scheme === "dark",
    colors: {
      ...DefaultTheme.colors,
      primary: colors.accent,
      background: colors.ground,
      card: colors.ground,
      text: colors.ink,
      border: "transparent",
      notification: colors.negative,
    },
  };

  return (
    <UnbindContext.Provider value={unbind}>
      <NavigationContainer theme={navTheme}>
        <ExpoStatusBar style={scheme === "dark" ? "light" : "dark"} />
        {/* Top bar: заголовок кабинета и имя; выход переехал во вкладку «Профиль». */}
        <View style={[S.appBar, { paddingTop: insets.top }]}>
          <View style={{ flex: 1 }}>
            <Text style={[S.cardTitle, { fontSize: 17 }]}>Учёт посещаемости</Text>
            {teacherName !== "" && <Text style={S.secondary}>{teacherName}</Text>}
          </View>
        </View>
        <Tabs.Navigator
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.ink3,
            tabBarStyle: { ...S.navBar, height: 64 + insets.bottom, paddingBottom: insets.bottom },
            tabBarLabelStyle: { fontSize: 11, fontWeight: "500" },
          }}
        >
          <Tabs.Screen
            name="today"
            options={{
              title: "Сегодня",
              tabBarIcon: ({ focused }) => (
                <MaterialCommunityIcons
                  name="calendar-check"
                  size={24}
                  color={focused ? colors.accent : colors.ink3}
                />
              ),
            }}
            component={ScheduleScreen}
          />
          <Tabs.Screen
            name="subjects"
            options={{
              title: "Предметы",
              tabBarIcon: ({ focused }) => (
                <MaterialCommunityIcons
                  name="notebook"
                  size={24}
                  color={focused ? colors.accent : colors.ink3}
                />
              ),
            }}
            component={SubjectsScreen}
          />
          <Tabs.Screen
            name="students"
            options={{
              title: "Студенты",
              tabBarIcon: ({ focused }) => (
                <MaterialCommunityIcons
                  name="clipboard-list"
                  size={24}
                  color={focused ? colors.accent : colors.ink3}
                />
              ),
            }}
            component={StudentsScreen}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: "Профиль",
              tabBarIcon: ({ focused }) => (
                <MaterialCommunityIcons
                  name="account"
                  size={24}
                  color={focused ? colors.accent : colors.ink3}
                />
              ),
            }}
            component={ProfileTab}
          />
        </Tabs.Navigator>
      </NavigationContainer>
    </UnbindContext.Provider>
  );
}

/** Обёртка: достаёт unbind из контекста и передаёт на экран профиля. */
function ProfileTab() {
  const unbind = useContext(UnbindContext);
  return <ProfileScreen onUnbind={unbind} />;
}

// Экран привязки остаётся доступным через отдельный экспорт для тестов
export { BindScreen };
