"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMPANY_EMAIL_SUFFIX } from "@/lib/company";

// Два способа входа (AGENTS.md п.10 и п.13): по паролю — администратор и любой,
// у кого есть пароль; по ключу — преподаватель, которому ключ выдал администратор.
export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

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
        setError(message ?? "Не удалось войти");
        toast.error("Не удалось войти", { description: message });
        setPending(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Сеть недоступна");
      toast.error("Сеть недоступна");
      setPending(false);
    }
  };

  const submitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/access-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: accessKey }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = json.errors?.map((err: { message: string }) => err.message).join("; ");
        setError(message ?? "Не удалось войти");
        setPending(false);
        return;
      }
      router.replace("/workspace");
      router.refresh();
    } catch {
      setError("Сеть недоступна");
      setPending(false);
    }
  };

  const suffixVisible = email.length > 0 && !email.includes("@");

  return (
    <Card className="w-full border-neutral-200/80 shadow-sm">
      <CardContent className="pt-6">
        <Tabs defaultValue="password">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="password">По паролю</TabsTrigger>
            <TabsTrigger value="key">По ключу</TabsTrigger>
          </TabsList>

          <TabsContent value="key" className="mt-4">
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
                  aria-invalid={error ? true : undefined}
                  onChange={(e) => setAccessKey(e.target.value.toUpperCase())}
                />
                <p className="text-xs text-muted-foreground">
                  Ключ выдаёт администратор, он действует 30 дней. Вход по ключу даёт только
                  права преподавателя.
                </p>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}

              <Button type="submit" disabled={pending}>
                {pending && <Spinner data-icon="inline-start" />}
                {pending ? "Проверяем…" : "Войти по ключу"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="password" className="mt-4">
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

          <Button type="submit" disabled={pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? "Проверяем…" : "Войти"}
          </Button>
        </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}