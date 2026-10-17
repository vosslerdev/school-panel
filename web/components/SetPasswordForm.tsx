"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Второй шаг входа по одноразовому коду: код уже принят и сгорел, но сессии
// ещё нет — она выдаётся только вместе с паролем. Cookie nm_code_auth живёт
// 15 минут (lib/code-session.ts).

export function SetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [reveal, setReveal] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) {
      setError("Пароли не совпадают");
      return;
    }
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = json.errors?.map((err: { message: string }) => err.message).join("; ");
        setError(message ?? "Не удалось сохранить пароль");
        setPending(false);
        return;
      }
      toast({ message: "Пароль установлен", state: "success" });
      router.replace("/workspace");
      router.refresh();
    } catch {
      setError("Сеть недоступна");
      setPending(false);
    }
  };

  return (
    <Card className="w-full border-neutral-200/80 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Придумайте пароль</CardTitle>
        <CardDescription>
          Код входа сработал один раз. Дальше вход — по почте и этому паролю.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <Label htmlFor="new-password">Новый пароль</Label>
            <div className="relative">
              <Input
                id="new-password"
                type={reveal ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                className="pr-9"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                tabIndex={-1}
                aria-label={reveal ? "Скрыть пароль" : "Показать пароль"}
                className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                onClick={() => setReveal((v) => !v)}
              >
                {reveal ? <EyeOff /> : <Eye />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Не короче {MIN_PASSWORD_LENGTH} символов.</p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="repeat-password">Повторите пароль</Label>
            <Input
              id="repeat-password"
              type={reveal ? "text" : "password"}
              autoComplete="new-password"
              required
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? "Сохраняем…" : "Сохранить и войти"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}