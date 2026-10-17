import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { devicePost } from "../api";
import { loadIdentity } from "../keys";
import { TeacherProfile } from "../types";
import { useTheme } from "../theme";
import { PressableButton } from "./BindScreen";

// Вкладка «Профиль»: кто я, контакты и соцблок — правится здесь же;
// выход из приложения = отвязка устройства (подтверждается).

const EMPTY: TeacherProfile = {
  name: "",
  email: null,
  department: null,
  position: null,
  academic_degree: null,
  academic_title: null,
  phone: null,
  office: null,
  bio: null,
};

export function ProfileScreen({ onUnbind }: { onUnbind: () => void }) {
  const { colors, S } = useTheme();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uid, setUid] = useState("");

  // Черновик редактируемых полей: имя, почта и кафедра — только чтение,
  // их меняет администратор (или профиль на веб-клиенте).
  const [draft, setDraft] = useState({
    phone: "",
    office: "",
    position: "",
    academic_degree: "",
    academic_title: "",
    bio: "",
  });

  useEffect(() => {
    void loadIdentity().then((id) => setUid(id?.uid ?? ""));
    void devicePost<TeacherProfile>("/api/teacher", { action: "profile_get" })
      .then((p) => {
        setProfile(p);
        setDraft({
          phone: p.phone ?? "",
          office: p.office ?? "",
          position: p.position ?? "",
          academic_degree: p.academic_degree ?? "",
          academic_title: p.academic_title ?? "",
          bio: p.bio ?? "",
        });
      })
      .catch((e) => {
        console.warn(e);
        setProfile(EMPTY);
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await devicePost("/api/teacher", { action: "profile_save", ...draft });
      setSaved(true);
    } catch (e) {
      Alert.alert("Не удалось сохранить", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmUnbind = () => {
    Alert.alert(
      "Отвязать устройство?",
      "Для повторного входа понадобится новый код привязки от администратора.",
      [
        { text: "Отмена", style: "cancel" },
        { text: "Отвязать", style: "destructive", onPress: onUnbind },
      ],
    );
  };

  if (loading) {
    return (
      <View style={[S.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const p = profile ?? EMPTY;
  const initials = p.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const field = (key: keyof typeof draft, label: string, multiline = false) => (
    <View style={{ gap: 4 }}>
      <Text style={S.meta}>{label}</Text>
      <TextInput
        style={[S.input, multiline && { minHeight: 80, textAlignVertical: "top" }]}
        value={draft[key]}
        onChangeText={(v) => setDraft((prev) => ({ ...prev, [key]: v }))}
        placeholder="—"
        placeholderTextColor={colors.ink3}
        multiline={multiline}
      />
    </View>
  );

  return (
    <ScrollView style={S.screen} contentContainerStyle={S.content}>
      {/* Кто я: монограмма, имя, почта, кафедра. */}
      <View style={[S.rowBetween, { gap: 14 }]}>
        <View style={[styles.monogram, { backgroundColor: colors.accentContainer }]}>
          <Text style={[styles.monogramText, { color: colors.onAccentContainer }]}>{initials || "—"}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={S.cardTitle}>{p.name || "Профиль"}</Text>
          <Text style={S.secondary}>{p.email ?? "почта не указана"}</Text>
          <Text style={S.meta}>
            {p.position ? `${p.position}` : "Преподаватель"}
            {p.department ? ` · ${p.department}` : ""}
          </Text>
        </View>
      </View>

      <View style={S.rule} />

      {/* Соцблок и служебные поля: правится здесь, сохраняется на сервере. */}
      <View style={{ gap: 12 }}>
        <Text style={S.section}>О себе</Text>
        {field("phone", "Телефон")}
        {field("office", "Кабинет")}
        {field("position", "Должность")}
        <View style={[S.rowBetween, { gap: 12, alignItems: "flex-start" }]}>
          {field("academic_degree", "Учёная степень")}
          {field("academic_title", "Учёное звание")}
        </View>
        {field("bio", "Интересы и пожелания к подаркам", true)}
        <View style={{ alignSelf: "flex-start", gap: 4 }}>
          <PressableButton
            label={saving ? "Сохраняем…" : "Сохранить"}
            disabled={saving}
            onPress={() => void save()}
          />
          {saved && !saving && <Text style={[S.meta, { color: colors.positive }]}>Сохранено</Text>}
        </View>
      </View>

      <View style={S.rule} />

      {/* Устройство и выход: выход = отвязка, ключи стираются с телефона. */}
      <View style={{ gap: 10 }}>
        <Text style={S.section}>Устройство</Text>
        <Text style={S.secondary}>
          Привязано по коду администратора{uid ? ` · …${uid.slice(-6)}` : ""}. Запросы
          подписываются ключом из защищённого хранилища.
        </Text>
        <View style={{ alignSelf: "flex-start" }}>
          <PressableButton label="Отвязать устройство (выйти)" variant="danger" onPress={confirmUnbind} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = {
  monogram: {
    width: 64,
    height: 64,
    borderRadius: 10,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  monogramText: { fontSize: 22, fontWeight: "700" as const },
};
