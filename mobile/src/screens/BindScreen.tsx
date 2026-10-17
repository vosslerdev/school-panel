import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { bindDevice } from "../api";
import { useTheme } from "../theme";

export function BindScreen({ onBound }: { onBound: (teacherName: string) => void }) {
  const { colors, S } = useTheme();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await bindDevice(code);
      onBound(res.teacher_name);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[S.center, StyleSheet.absoluteFill, { padding: 24, paddingTop: insets.top + 24 }]}
    >
      {/* Логотип-оттиск: заполненный акцент, радиус семейства полей. */}
      <View style={[styles.logo, { backgroundColor: colors.accent }]}>
        <Text style={[styles.logoText, { color: colors.onAccent }]}>УП</Text>
      </View>
      <Text style={S.screenTitle}>Учёт посещаемости</Text>
      <Text style={[S.secondary, { textAlign: "center" }]}>
        Введите шестизначный код привязки, выданный администратором
      </Text>
      <TextInput
        style={[S.input, styles.codeInput, S.mono]}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        placeholder="••••••"
        placeholderTextColor={colors.ink3}
        maxLength={6}
      />
      {error !== "" && <Text style={[S.meta, { color: colors.negative }]}>{error}</Text>}
      {busy ? (
        <ActivityIndicator color={colors.accent} />
      ) : (
        <PressableButton
          label="Привязать устройство"
          disabled={code.length !== 6}
          onPress={() => void submit()}
        />
      )}
      <Text style={[S.meta, { textAlign: "center" }]}>
        После привязки приложение создаст пару ключей и сохранит их в защищённом
        хранилище устройства.
      </Text>
    </View>
  );
}

// Кнопки: filled — акцент (главное действие); outline — 1dp ink3; danger —
// текст negative на прозрачном (журнальная пометка).
export function PressableButton({
  label,
  onPress,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "outline" | "danger";
}) {
  const { colors, S } = useTheme();
  const bg =
    variant === "primary" ? colors.accent : "transparent";
  const fg =
    variant === "primary" ? colors.onAccent : variant === "danger" ? colors.negative : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: bg,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: variant === "outline" ? colors.ink3 : "transparent",
        borderRadius: 999,
        height: variant === "primary" ? 44 : 36,
        paddingHorizontal: variant === "primary" ? 24 : 16,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.38 : 1,
      }}
    >
      <Text style={{ color: fg, fontWeight: "500", fontSize: 14, letterSpacing: 0.1 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 72,
    height: 72,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontSize: 24, fontWeight: "700" },
  codeInput: {
    width: 226,
    fontSize: 24,
    fontWeight: "600",
    textAlign: "center",
    letterSpacing: 10,
  },
});
