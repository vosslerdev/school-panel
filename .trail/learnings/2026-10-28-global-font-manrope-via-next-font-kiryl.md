---
title: "Global font: Manrope via next/font in web"
author: Kiryl
date: 2026-10-28
branch: feat/dean-admin-role
cost: { minutes: 1, tokens: 1586 }
touches:
  - web/app/layout.tsx
---

## Decided
- Весь шрифт сервиса задаётся в одном месте: web/app/layout.tsx, next/font/google с `variable: "--font-sans"`; globals.css (@theme) мапит --font-sans/--font-heading на эту переменную, html/body носят font-sans. Смена шрифта = замена вызова в layout.tsx, CSS не трогаем.
- Выбран Manrope, subsets ["latin", "cyrillic"].

## Tried and ruled out
- Geist был только latin — весь русский текст падал в системный шрифт. Это и была настоящая причина «некрасивого шрифта», отказались в пользу Manrope с кириллицей.

## Watch out
- Любой новый шрифт обязан включать subset "cyrillic" (app lang="ru"), иначе кириллица снова уйдёт в fallback.
- LoginBrand.tsx намеренно набран Georgia — брендовый акцент на логине, не трогать без запроса.
- next/font качает шрифт при первом билде (нужна сеть), дальше из кеша.
