"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Обязательная смена временного пароля после входа. Показывается, пока
// у учётной записи стоит флаг password_temporary (пароль выдан при создании
// или сброшен администратором); закрыть окно нельзя — только задать свой
// пароль. Флаг снимает /api/auth/change-password вместе с сохранением.
export function PasswordChangeGuard() {
  const router = useRouter();
  const [required, setRequired] = useState(false);
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json: { data?: { passwordTemporary?: boolean } | null }) => {
        if (alive && json.data?.passwordTemporary) setRequired(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== repeat) {
      toast({ message: "Пароли не совпадают", state: "error" });
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          message: json.errors?.map((err: { message: string }) => err.message).join("; ") ?? "Не удалось сохранить пароль",
          state: "error",
        });
        return;
      }
      toast({ message: "Пароль сохранён. Добро пожаловать!", state: "success" });
      setRequired(false);
      router.refresh();
    } catch {
      toast({ message: "Сеть недоступна", state: "error" });
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={required}
      onOpenChange={(open) => {
        // закрыть нельзя: временный пароль обязан быть заменён своим
        if (!open && pending) return;
      }}
    >
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="max-w-sm"
      >
        <DialogHeader>
          <DialogTitle>Задайте свой пароль</DialogTitle>
          <DialogDescription>
            Вы вошли с временным паролем — он действует только до смены. Придумайте свой:
            от {MIN_PASSWORD_LENGTH} до {MAX_PASSWORD_LENGTH} символов. Текущий пароль вводить не нужно.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <Label htmlFor="guard-new">Новый пароль</Label>
            <Input
              id="guard-new"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={MAX_PASSWORD_LENGTH}
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="guard-repeat">Повторите пароль</Label>
            <Input
              id="guard-repeat"
              type="password"
              autoComplete="new-password"
              required
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Сохраняем…" : "Сохранить пароль"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
