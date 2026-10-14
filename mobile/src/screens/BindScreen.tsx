import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";

import { bindDevice } from "../api";
import { colors, S } from "../theme";

export function BindScreen({ onBound }: { onBound: (teacherName: string) => void }) {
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
    <View style={[S.center, StyleSheet.absoluteFill, { padding: 24 }]}>
      <Text style={styles.logo}>УП</Text>
      <Text style={S.h1}>Учёт посещаемости</Text>
      <Text style={[S.muted, { textAlign: "center" }]}>
        Введите шестизначный код привязки, выданный администратором
      </Text>
      <TextInput
        style={styles.codeInput}
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        placeholder="••••••"
        placeholderTextColor={colors.textFaint}
        maxLength={6}
      />
      {error !== "" && <Text style={styles.error}>{error}</Text>}
      {busy ? (
        <ActivityIndicator />
      ) : (
        <PressableButton label="Привязать устройство" disabled={code.length !== 6} onPress={() => void submit()} />
      )}
      <Text style={[S.faint, { textAlign: "center" }]}>
        После привязки приложение создаст пару ключей и сохранит их в защищённом
        хранилище устройства.
      </Text>
    </View>
  );
}

import { Pressable } from "react-native";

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
  const bg =
    variant === "primary" ? colors.primary : variant === "danger" ? colors.dangerBg : colors.card;
  const fg =
    variant === "primary" ? colors.onPrimary : variant === "danger" ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: bg,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: colors.border,
        borderRadius: 10,
        paddingVertical: variant === "primary" ? 12 : 8,
        paddingHorizontal: 14,
        alignItems: "center",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: fg, fontWeight: "600", fontSize: variant === "primary" ? 15 : 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logo: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.primary,
    color: colors.onPrimary,
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 64,
    overflow: "hidden",
  },
  codeInput: {
    width: 220,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    fontSize: 28,
    textAlign: "center",
    letterSpacing: 10,
    color: colors.text,
  },
  error: { color: colors.danger, fontSize: 13 },
});
