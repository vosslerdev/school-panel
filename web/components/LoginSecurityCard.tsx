"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/validation";

/** «Вход и безопасность»: почта как логин и смена пароля в одной карточке.
 * Смена пароля отзывает все прочие сессии. Если пароля ещё нет (первый вход
 * преподавателя был по ключу, password_hash = NULL), поле «Текущий пароль»
 * оставляют пустым — сервер принимает форму без него. */
export function LoginSecurityCard({ email: initialEmail }: { email: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [savedEmail, setSavedEmail] = useState(initialEmail);
  const [savingEmail, setSavingEmail] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [pending, setPending] = useState(false);

  const saveEmail = async () => {
    setSavingEmail(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", data: { email } }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.errors) {
        toast({
          message: "Не удалось сменить почту",
          state: "error",
          description: json.errors?.map((err: { message: string }) => err.message).join("; "),
        });
        return;
      }
      setSavedEmail(email);
      toast({ message: "Почта обновлена", state: "success" });
    } finally {
      setSavingEmail(false);
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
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
        toast({
          message: json.errors?.map((err: { message: string }) => err.message).join("; ") ?? "Не удалось сменить пароль",
          state: "error",
        });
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

  const emailDirty = email.trim() !== savedEmail && email.includes("@");

  return (
    <section className="pf-card pf-card--aside" aria-labelledby="ls-title">
      <div className="pf-head">
        <div className="pf-head__row">
          <h2 className="pf-head__title" id="ls-title">
            Вход и безопасность
          </h2>
        </div>
        <p className="pf-head__sub">Почта — логин в систему. Новый пароль завершит все другие сессии.</p>
      </div>

      <div className="pf-field">
        <label className="pf-label" htmlFor="ls-email">
          Почта — логин
        </label>
        <div className="pf-inline">
          <Input
            id="ls-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!emailDirty || savingEmail}
            onClick={() => void saveEmail()}
          >
            {savingEmail && <Loader2 className="animate-spin" />} Сменить
          </Button>
        </div>
        <p className="pf-note">После смены входите в систему по новой почте.</p>
      </div>

      <div className="pf-divider" />

      <form className="pf-fields" onSubmit={submitPassword}>
        <div className="pf-field">
          <label className="pf-label" htmlFor="cp-current">
            Текущий пароль
          </label>
          <Input
            id="cp-current"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <p className="pf-note">Впервые задаёте пароль после входа по ключу — оставьте пустым.</p>
        </div>
        <div className="pf-field">
          <label className="pf-label" htmlFor="cp-next">
            Новый пароль
          </label>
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
        <div className="pf-field">
          <label className="pf-label" htmlFor="cp-repeat">
            Повторите новый
          </label>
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
        <div className="pf-foot">
          <span className="pf-foot__note">
            от {MIN_PASSWORD_LENGTH} до {MAX_PASSWORD_LENGTH} символов
          </span>
          <Button type="submit" disabled={pending}>
            {pending ? "Сохраняем…" : "Сохранить пароль"}
          </Button>
        </div>
      </form>
    </section>
  );
}
