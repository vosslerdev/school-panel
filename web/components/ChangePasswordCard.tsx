"use client";

import { useState } from "react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Смена собственного пароля. Если пароль уже задан — подтверждение текущим;
// если ещё нет (первый вход по ключу), поле «Текущий пароль» оставляют пустым:
// сервер видит password_hash = NULL и принимает форму без него. В обоих случаях
// все прочие сессии отзываются.
export function ChangePasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== repeat) {
      toast({ message: "Новый пароль не совпадает с повтором", state: "error" });
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ message: json.errors?.map((err: { message: string }) => err.message).join("; ") ?? "Не удалось сменить пароль", state: "error" });
        return;
      }
      setCurrent("");
      setNext("");
      setRepeat("");
      toast({ message: "Пароль сохранён. Другие сессии завершены.", state: "success" });
    } finally {
      setPending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Пароль</CardTitle>
        <CardDescription>
          От {MIN_PASSWORD_LENGTH} до {MAX_PASSWORD_LENGTH} символов. Другие сессии будут завершены.
          Если пароля ещё нет (вход по ключу), поле «Текущий пароль» оставьте пустым.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <Label htmlFor="cp-current">Текущий пароль</Label>
            <Input
              id="cp-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="cp-next">Новый пароль</Label>
              <Input
                id="cp-next"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cp-repeat">Повторите новый</Label>
              <Input
                id="cp-repeat"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Сохраняем…" : "Сохранить пароль"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
