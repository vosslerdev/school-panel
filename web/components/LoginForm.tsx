"use client";

import { Eye, EyeOff, Hash, KeyRound, LogIn } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { COMPANY_EMAIL_SUFFIX } from "@/lib/company";
import { LOGIN_CODE_LENGTH } from "@/lib/login-code-format";

// Четыре способа входа, каждый — своим действием (AGENTS.md п.10, п.13, решение
// владельца 2026-10-15): пароль, одноразовый шестизначный код первого входа,
// ключ входа преподавателя и SSO через Zitadel. Формы по коду и по ключу
// спрятаны в диалоги, чтобы основная карточка оставалась простой.

interface LoginFormProps {
  ssoEnabled?: boolean;
}

export function LoginForm({ ssoEnabled }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [code, setCode] = useState("");
  const [reveal, setReveal] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // ошибки диалогов отдельно от формы пароля, иначе «Код недействителен»
  // подсвечивает ещё и поле пароля на странице входа
  const [dialogError, setDialogError] = useState("");
  const [dialog, setDialog] = useState<"code" | "key" | null>(null);
  const [codeAccepted, setCodeAccepted] = useState(false);

  const closeDialog = () => {
    setDialog(null);
    setDialogError("");
    setCode("");
    setAccessKey("");
    setCodeAccepted(false);
  };

  const fail = (message: string) => {
    setError(message);
    toast({ message: "Не удалось войти", state: "error", description: message });
  };

  const failInDialog = (message: string) => {
    setDialogError(message);
    toast({ message: "Не удалось войти", state: "error", description: message });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Домен компании подставляется, если пользователь ввёл только имя ящика.
        body: JSON.stringify({ email, password }),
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
      setError("Сеть недоступна");
      toast({ message: "Сеть недоступна", state: "error" });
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

  // Вход по коду не выдаёт сессию: код одноразовый, дальше — пароль.
  const submitCode = async () => {
    if (code.length !== LOGIN_CODE_LENGTH || pending) return;
    setPending(true);
    setDialogError("");
    try {
      const res = await fetch("/api/auth/login-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = json.errors?.map((err: { message: string }) => err.message).join("; ");
        failInDialog(message ?? "Не удалось войти");
        setPending(false);
        return;
      }
      // data-success на поле включает звук «успешно» (@kobra/sound),
      // поэтому переходим на страницу пароля не мгновенно.
      setCodeAccepted(true);
      // ждём, пока доиграет арпеджио успеха (~370 мс), иначе переход его срежет
      setTimeout(() => {
        closeDialog();
        router.replace("/set-password");
      }, 420);
    } catch {
      setDialogError("Сеть недоступна");
      setPending(false);
    }
  };

  const suffixVisible = email.length > 0 && !email.includes("@");

  return (
    <Card className="w-full border-neutral-200/80 shadow-sm">
      <CardContent className="pt-6">
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Корпоративная почта</Label>
            <div className="flex items-stretch overflow-hidden rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
              <Input
                id="email"
                type="email"
                name="username"
                autoComplete="username"
                required
                spellCheck={false}
                className="border-0 focus-visible:ring-0 focus-visible:border-0 rounded-none"
                placeholder="ivanov"
                value={email}
                aria-invalid={error ? true : undefined}
                onChange={(e) => setEmail(e.target.value)}
              />
              <span
                className={`flex select-none items-center border-l border-transparent px-2.5 text-sm text-muted-foreground ${
                  suffixVisible ? "" : "hidden"
                }`}
              >
                {COMPANY_EMAIL_SUFFIX}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Домен подставляется автоматически — можно ввести только имя ящика.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="password">Пароль</Label>
            <div className="relative">
              <Input
                id="password"
                type={reveal ? "text" : "password"}
                autoComplete="current-password"
                required
                className="pr-9"
                value={password}
                aria-invalid={error ? true : undefined}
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
            {pending ? "Проверяем…" : "Войти"}
          </Button>
        </form>

        <Separator className="my-5" />

        <div className="grid gap-2">
          <Button type="button" variant="outline" onClick={() => setDialog("code")}>
            <Hash data-icon="inline-start" />
            Войти по коду
          </Button>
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

      <Dialog open={dialog === "code"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Вход по коду</DialogTitle>
            <DialogDescription>
              Код из шести цифр выдаёт администратор при создании преподавателя. Он одноразовый:
              после входа система попросит задать пароль.
            </DialogDescription>
          </DialogHeader>
          <div className="grid justify-items-center gap-3 py-2">
            <InputOTP
              maxLength={LOGIN_CODE_LENGTH}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (v.length === LOGIN_CODE_LENGTH) void submitCode();
              }}
              onComplete={() => void submitCode()}
              inputMode="numeric"
              pattern="\d*"
              autoFocus
              containerClassName="gap-2"
              aria-invalid={dialogError ? true : undefined}
              data-success={codeAccepted ? "" : undefined}
            >
              <InputOTPGroup>
                {Array.from({ length: LOGIN_CODE_LENGTH }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className="size-9 text-base" />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {dialogError && (
              <p role="alert" className="text-sm text-destructive">
                {dialogError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} disabled={pending}>
              Отмена
            </Button>
            <Button onClick={() => void submitCode()} disabled={pending || code.length !== LOGIN_CODE_LENGTH}>
              {pending && <Spinner data-icon="inline-start" />}
              {pending ? "Проверяем…" : "Войти"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "key"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Вход по ключу</DialogTitle>
            <DialogDescription>
              Ключ выдаёт администратор, он действует 30 дней и даёт только права преподавателя.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={submitKey}>
            <div className="grid gap-1.5">
              <Label htmlFor="access-key">Ключ входа</Label>
              <Input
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
    </Card>
  );
}