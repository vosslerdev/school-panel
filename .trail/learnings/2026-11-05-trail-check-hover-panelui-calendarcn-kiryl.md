---
title: "trail check: ложные срабатывания — hover-тень канвы и panelui/CalendarCN"
author: Kiryl
date: 2026-11-05
branch: master
cost: { minutes: 1, tokens: 4150 }
---

## Decided
- Микро-тень при ховере `box-shadow: 0 2px 8px rgb(0 0 0 / 4%)` (st-card,
  coll-card, plan-строки) — ЭТО идиома канвы .dash, а НЕ выброшенные
  «кастомные hover-тени/градиенты StudentCard». Правило обучения от Nov 5
  про StudentCard — про мультицветный градиент sky-violet-emerald и подъём
  карточек, не про лёгкую тень на hairline-карточке.
- Правило «panelui calendar для web не существует» (Nov 4) перекрыто
  фактом 1.92.0: календарь ставился заново как @calendarcn/calendar (шасдсн
  registry) — упоминания CalendarCN/panelui в CHANGELOG 1.91–1.93 НЕ
  возвращают отменённое решение.

## Tried and ruled out
- trail check на этих изменениях закономерно красный (4 конфликта) —
  объяснение внесено в сообщение коммита, код не менялся.

## Watch out
- Формулируйте «ruled out» узко (точный декор/пакет), иначе каждое
  упоминание hover/calendar в будущем будет ложным конфликтом.
