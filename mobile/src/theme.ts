import { StyleSheet, useColorScheme } from "react-native";

// Тема мобильного клиента «Табель». Направление — mobile/DIRECTION.md
// (объект «пробивной табель»): холодная светлая земля, чернильный синий
// акцент, тяжёлый системный гротеск с табличными цифрами, богатство —
// язык формы (перфорация, линейки). Роли цвета — девять, как в скилле
// .claude/skills/mobile-design/SKILL.md.

export interface ThemeColors {
  ground: string;
  raised: string;
  ink: string;
  ink2: string;
  ink3: string;
  rule: string;
  accent: string;
  onAccent: string;
  accentContainer: string;
  onAccentContainer: string;
  positive: string;
  negative: string;
}

// Палитра направления «пробивной табель» (mobile/DIRECTION.md): тёплый
// графит + выжженный оранжевый кнопки табель-часов. Значения сдвинуты по
// тону и насыщенности — не Tailwind-набор и не индиго/фиолетовый.
const LIGHT: ThemeColors = {
  ground: "#edece7",
  raised: "#fbfaf7",
  ink: "#1d1c18",
  ink2: "#57544c",
  ink3: "#8f8b80",
  rule: "#dddbd2",
  accent: "#bc4a1e",
  onAccent: "#fff6f0",
  accentContainer: "#f3ddd0",
  onAccentContainer: "#5a2410",
  positive: "#33684a",
  negative: "#a63a32",
};

const DARK: ThemeColors = {
  ground: "#131211",
  raised: "#1c1b18",
  ink: "#edebe6",
  ink2: "#a5a199",
  ink3: "#6e6a62",
  rule: "#2c2a26",
  accent: "#e8915f",
  onAccent: "#241005",
  accentContainer: "#3d2214",
  onAccentContainer: "#f3d8c8",
  positive: "#7fc295",
  negative: "#e08b82",
};

function buildStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.ground },
    content: { padding: 20, gap: 24, paddingBottom: 116 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, backgroundColor: c.ground },

    // Тип: герой-цифры 52/800 (tabular), заголовок 26/700, контраст в два веса.
    hero: { fontSize: 52, fontWeight: "800", color: c.ink, letterSpacing: -1, fontVariant: ["tabular-nums"] },
    screenTitle: { fontSize: 26, fontWeight: "700", color: c.ink, letterSpacing: -0.4 },
    section: { fontSize: 18, fontWeight: "600", color: c.ink },
    body: { fontSize: 16, color: c.ink },
    secondary: { fontSize: 14, color: c.ink2 },
    meta: { fontSize: 12, color: c.ink3 },
    num: { fontVariant: ["tabular-nums"] },

    // Карточка — «предмет» (пара, тикет): поднятая поверхность, радиус 16,
    // hairline вместо тени. Группировка без карточек — пространство и линейка.
    card: {
      backgroundColor: c.raised,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.rule,
      padding: 16,
      gap: 6,
    },
    cardTitle: { fontSize: 16, fontWeight: "600", color: c.ink },
    cardText: { fontSize: 14, color: c.ink2 },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.rule },

    // Чипы журнала: присутствует/пропуск — семантика, не декор.
    badge: {
      fontSize: 12,
      fontWeight: "500",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      overflow: "hidden",
      alignSelf: "flex-start",
      color: c.ink2,
    },
    badgeOk: { backgroundColor: "transparent", color: c.positive },
    badgeBad: { backgroundColor: c.negative, color: c.ground },
    badgeNeutral: { backgroundColor: "transparent", color: c.ink3 },

    // Кнопки: filled — акцент (действие), outline — второстепенное, capsule.
    button: {
      backgroundColor: c.accent,
      borderRadius: 999,
      paddingVertical: 12,
      paddingHorizontal: 24,
      alignItems: "center",
      height: 44,
      justifyContent: "center",
    },
    buttonText: { color: c.onAccent, fontWeight: "600", fontSize: 15 },
    buttonOutline: {
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: c.ink3,
      borderRadius: 999,
      paddingVertical: 10,
      paddingHorizontal: 18,
      alignItems: "center",
      height: 40,
      justifyContent: "center",
    },
    buttonOutlineText: { color: c.ink, fontSize: 14, fontWeight: "500" },

    // Поле ввода: поднятая поверхность, радиус 10 (семейство чипов/полей).
    input: {
      backgroundColor: c.raised,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.rule,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.ink,
    },

    // Top bar и нижняя навигация: земля-слой, hairline, акцент у активной.
    appBar: {
      height: 64,
      backgroundColor: c.ground,
      justifyContent: "center",
      paddingHorizontal: 20,
    },
    navBar: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: c.ground,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.rule,
      height: 80,
      paddingTop: 8,
      elevation: 0,
    },
    navPill: {
      width: 56,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      marginBottom: 2,
    },
    navPillActive: { backgroundColor: "transparent" },

    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    mono: { fontVariant: ["tabular-nums"] },
  });
}

const CACHE: Record<"light" | "dark", { colors: ThemeColors; S: ReturnType<typeof buildStyles> }> = {
  light: { colors: LIGHT, S: buildStyles(LIGHT) },
  dark: { colors: DARK, S: buildStyles(DARK) },
};

/** Тема текущей схемы системы: роли цвета под светлый/тёмный режим. */
export function useTheme(): { colors: ThemeColors; S: ReturnType<typeof buildStyles>; scheme: "light" | "dark" } {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return { scheme, ...CACHE[scheme] };
}
