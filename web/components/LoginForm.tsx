"use client";

import { Eye, EyeOff, KeyRound, LogIn } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ShineBorder } from "@/components/ui/shine-border";
import { Separator } from "@/components/ui/separator";
import { TypingInput } from "@/components/TypingInput";

// Три способа входа (AGENTS.md п.10, п.13): пароль, ключ входа преподавателя
// и SSO через Zitadel. Форма по ключу спрятана в диалог, чтобы основная
// карточка оставалась простой. Одноразовые коды первого входа удалены
// (решение владельца 2026-10-19) — первый вход тоже по ключу.

interface LoginFormProps {
  ssoEnabled?: boolean;
}

export function LoginForm({ ssoEnabled }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [pending, setPending] = useState(false);
  // ошибки диалога отдельно от формы: об ошибке входа сообщает один всплывающий
  // toast, дублирующий алерт внутри формы убран
  const [dialogError, setDialogError] = useState("");
  const [dialog, setDialog] = useState<"key" | null>(null);

  const closeDialog = () => {
    setDialog(null);
    setDialogError("");
    setAccessKey("");
  };

  const fail = (message: string) => {
    toast({ message: "Не удалось войти", state: "error", description: message });
  };

  const failInDialog = (message: string) => {
    setDialogError(message);
    toast({ message: "Не удалось войти", state: "error", description: message });
  };

  // Валидация своя, без нативных баблов браузера: та же ошибка, что и при
  // неверном пароле — всплывающий toast. Домен на входе не дописывается,
  // поэтому адрес ожидается целиком.
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) {
      toast({ message: "Укажите корпоративную почту", state: "error" });
      return;
    }
    if (!address.includes("@")) {
      toast({ message: "Введите адрес целиком — например, i.ivanov@vsu.by", state: "error" });
      return;
    }
    if (!password) {
      toast({ message: "Укажите пароль", state: "error" });
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = json.errors?.map((err: { message: string }) => err.message).join("; ");
        fail(message ?? "Не удалось войти");
        setPending(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      fail("Сеть недоступна");
      setPending(false);
    }
  };

  const submitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setDialogError("");
    try {
      const res = await fetch("/api/auth/access-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: accessKey }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = json.errors?.map((err: { message: string }) => err.message).join("; ");
        failInDialog(message ?? "Не удалось войти");
        setPending(false);
        return;
      }
      closeDialog();
      router.replace("/workspace");
      router.refresh();
    } catch {
      setDialogError("Сеть недоступна");
      setPending(false);
    }
  };

  return (
    <>
      {/* relative + overflow-hidden: ShineBorder рисуется по контуру карточки */}
      <Card className="relative w-full overflow-hidden">
        <ShineBorder shineColor={["#A07CFE", "#FE8FB5", "#FFBE7B"]} />
        <CardHeader>
          <CardTitle>Вход</CardTitle>
          <CardDescription>
            Корпоративная почта, ключ входа или SSO — на выбор
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* noValidate: сообщения о заполнении — свои (toast), а не баблы браузера */}
          <form id="login-form" className="grid gap-4" onSubmit={submit} noValidate>
            <div className="grid gap-1.5">
              <Label htmlFor="email">Корпоративная почта</Label>
              {/* На входе домен не дописывается: адрес вводится целиком. */}
              <TypingInput
                id="email"
                type="email"
                name="username"
                autoComplete="username"
                required
                spellCheck={false}
                placeholder="i.ivanov@vsu.by"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="password">Пароль</Label>
              <div className="relative">
                {/* masked: в зеркале печатаются точки, пароль не раскрывается */}
                <TypingInput
                  id="password"
                  type={reveal ? "text" : "password"}
                  masked={!reveal}
                  autoComplete="current-password"
                  required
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
            </div>
          </form>

          <Separator className="my-5" />

          <div className="grid gap-2">
            <Button type="button" variant="outline" onClick={() => setDialog("key")}>
              <KeyRound data-icon="inline-start" />
              Войти по ключу
            </Button>
            {ssoEnabled && (
              <Button type="button" variant="outline" onClick={() => (window.location.href = "/api/auth/sso")}>
                <LogIn data-icon="inline-start" />
                Войти через корпоративный аккаунт
              </Button>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" form="login-form" size="lg" className="w-full" disabled={pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? "Проверяем…" : "Войти"}
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={dialog === "key"} onOpenChange={(open) => !open && closeDialog()}>
        {/* overflow-hidden без relative: relative каскадом побеждает fixed
            у DialogContent (cn не сливает классы) и окно уезжает вниз страницы */}
        <DialogContent className="overflow-hidden">
          <ShineBorder shineColor={["#A07CFE", "#FE8FB5", "#FFBE7B"]} />
          <DialogHeader>
            <DialogTitle>Вход по ключу</DialogTitle>
            <DialogDescription>
              Ключ выдаёт администратор, он действует 30 дней и даёт только права преподавателя.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={submitKey}>
            <div className="grid gap-1.5">
              <Label htmlFor="access-key">Ключ входа</Label>
              <TypingInput
                id="access-key"
                name="access-key"
                autoComplete="off"
                spellCheck={false}
                required
                placeholder="NM-XXXX-XXXX-XXXX-XXXX"
                className="font-mono uppercase"
                value={accessKey}
                aria-invalid={dialogError ? true : undefined}
                onChange={(e) => setAccessKey(e.target.value.toUpperCase())}
              />
            </div>
            {dialogError && (
              <p role="alert" className="text-sm text-destructive">
                {dialogError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog} disabled={pending}>
                Отмена
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Spinner data-icon="inline-start" />}
                {pending ? "Проверяем…" : "Войти по ключу"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
