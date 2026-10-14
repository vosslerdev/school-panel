-- Учёт опозданий (рабочее допущение, подлежит подтверждению владельцем модели):
-- «опоздал» = present=true и late_minutes>0; «не пришёл» = present=false.
-- NULL у late_minutes — пришёл вовремя.

ALTER TABLE "status"
    ADD COLUMN "late_minutes" INTEGER;