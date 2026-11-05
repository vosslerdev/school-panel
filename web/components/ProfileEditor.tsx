"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";
import { Copy } from "lucide-react";

import { ENTITIES, EntityKey, FieldConfig, Option, relName, Row } from "@/lib/entities";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";
import { withCompanyDomain } from "@/lib/company";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

interface GqlError {
  message: string;
}

interface ApiResponse<T> {
  data?: T;
  errors?: GqlError[];
}

async function api<T>(entity: string, payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch(`/api/entities/${entity}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

interface IdentifiedUser {
  id: number;
  role: string;
  name: string;
  email: string;
}

interface PasswordRouteResult {
  user?: IdentifiedUser;
  password?: string;
  sessions_revoked?: boolean;
}

async function passwordApi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/users/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

type FormValues = Record<string, string>;

const NONE = "__none__";

export function ProfileEditor() {
  const [entityType, setEntityType] = useState<Extract<EntityKey, "teacher" | "student">>("teacher");
  const [people, setPeople] = useState<Option[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [row, setRow] = useState<Row | null>(null);
  const [form, setForm] = useState<FormValues>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState<Record<string, Option[]>>({});

  const cfg = ENTITIES[entityType];

  const loadOptions = useCallback(async (ref: EntityKey) => {
    setOptions((prev) => ({ ...prev, [ref]: prev[ref] ?? [] }));
    const res = await api<{ items: Option[] }>("teacher", { action: "options", ref });
    if (res.data) setOptions((prev) => ({ ...prev, [ref]: res.data!.items }));
  }, []);

  useEffect(() => {
    setPeople([]);
    setSelectedId("");
    setRow(null);
    const res = api<{ items: Option[] }>(entityType, { action: "options", ref: entityType });
    void res.then((r) => {
      if (r.data) setPeople(r.data.items);
    });
    for (const f of cfg.fields) {
      if (f.refEntity) void loadOptions(f.refEntity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType]);

  const openProfile = useCallback(
    async (id: string) => {
      setSelectedId(id);
      if (!id) {
        setRow(null);
        return;
      }
      setLoading(true);
      const res = await api<{ row: Row | null }>(entityType, { action: "get", id });
      setLoading(false);
      if (res.errors || !res.data?.row) {
        toast({ message: "Не удалось загрузить профиль", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
        setRow(null);
        return;
      }
      const r = res.data.row;
      setRow(r);
      const values: FormValues = {};
      for (const f of cfg.fields) {
        const v = f.type === "select" ? r[relName(f)] : r[f.name];
        values[f.name] =
          f.type === "select"
            ? v && typeof v === "object"
              ? String((v as { id: number }).id)
              : NONE
            : v === null || v === undefined
              ? ""
              : String(v);
      }
      setForm(values);
    },
    [entityType, cfg.fields],
  );

  const save = async () => {
    if (!row) return;
    setSaving(true);
    const missing = cfg.fields.find((f) => f.required && !String(form[f.name] ?? "").trim());
    if (missing) {
      toast({ message: `Заполните поле «${missing.label}»`, state: "error" });
      setSaving(false);
      return;
    }
    const res = await api(entityType, { action: "update", id: row.id, data: form });
    setSaving(false);
    if (res.errors) {
      toast({ message: "Ошибка сохранения", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Профиль сохранён", state: "success" });
    void openProfile(String(row.id));
  };

  const departmentLabel = (o: Option & Record<string, unknown>): string => {
    const deanery = o.deanery as { name?: string } | undefined;
    return deanery?.name ? `${o.label} — деканат «${deanery.name}»` : o.label;
  };

  const optionsFor = (f: FieldConfig): Array<Option & Record<string, unknown>> =>
    (options[f.refEntity!] ?? []) as Array<Option & Record<string, unknown>>;

  const selectedDepartment = row ? options["department"]?.find((o) => String(o.id) === form.department_id) : null;
  const deaneryName =
    selectedDepartment && typeof selectedDepartment === "object" && "deanery" in selectedDepartment
      ? ((selectedDepartment as Record<string, unknown>).deanery as { name: string } | undefined)?.name
      : (row?.department as { deanery?: { name: string } } | undefined)?.deanery?.name;

  return (
    <section className="grid gap-5">
      <div>
        <h1 className="text-xl font-semibold">Профиль</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Контактные данные и принадлежность к оргструктуре. После внедрения JWT страница
          будет открываться на профиль текущего пользователя.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Выбор профиля</CardTitle>
          <CardDescription>Тип учётной записи и пользователь</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <Label>Тип</Label>
            <ButtonGroup>
              {(["teacher", "student"] as const).map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="sm"
                  variant={entityType === t ? "default" : "outline"}
                  onClick={() => setEntityType(t)}
                >
                  {ENTITIES[t].label}
                </Button>
              ))}
            </ButtonGroup>
          </div>
          <div className="grid min-w-64 flex-1 gap-1.5">
            <Label>Пользователь</Label>
            <Select
              value={selectedId || undefined}
              onValueChange={(v) => void openProfile(v)}
              disabled={people.length === 0}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={people.length ? "— выберите —" : "нет пользователей"} />
              </SelectTrigger>
              <SelectContent>
                {people.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading && (
        <Card>
          <CardContent className="grid gap-3 py-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </CardContent>
        </Card>
      )}

      {!loading && row && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">
                {String(row[cfg.labelField] ?? `#${row.id}`)}
              </CardTitle>
              <CardDescription>Метаданные профиля</CardDescription>
            </div>
            <Badge variant="secondary">{cfg.title} #{row.id}</Badge>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {cfg.fields.map((f) => (
                <div key={f.name} className="grid gap-1.5">
                  <Label>
                    {f.label}
                    {f.required && <span className="text-destructive"> *</span>}
                  </Label>
                  {f.type === "select" ? (
                    <Select
                      value={form[f.name] && form[f.name] !== NONE ? form[f.name] : NONE}
                      onValueChange={(v) => setForm((p) => ({ ...p, [f.name]: v }))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {!f.required && <SelectItem value={NONE}>— не указано —</SelectItem>}
                        {optionsFor(f).map((o) => (
                          <SelectItem key={o.id} value={String(o.id)}>
                            {f.refEntity === "department" ? departmentLabel(o) : o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={f.type === "number" ? "number" : "text"}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setForm((p) => ({ ...p, [f.name]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>

            {entityType === "teacher" && (
              <>
                <Separator />
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  Деканат:
                  {deaneryName ? (
                    <Badge variant="outline">{deaneryName}</Badge>
                  ) : (
                    <span>определяется выбранной кафедрой</span>
                  )}
                </div>
              </>
            )}

            <div className="flex gap-2">
              <Button type="button" onClick={() => void save()} disabled={saving}>
                {saving ? "Сохранение…" : "Сохранить профиль"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <PasswordCard
        selected={
          // Пароли есть только у учётных записей преподавателей: у студента
          // учётной записи нет (решение владельца 2026-10-15).
          row && entityType === "teacher"
            ? { id: row.id, name: String(row[cfg.labelField] ?? `#${row.id}`), role: "TEACHER" }
            : null
        }
      />
    </section>
  );
}

/** Смена пароля учётной записи администратором: найденный по почте или
 *  телефону пользователь (сценарий «забыли пароль») или профиль, открытый
 *  выше. Сгенерированный пароль показывается один раз. */
function PasswordCard({ selected }: { selected: { id: number; name: string; role: string } | null }) {
  const [identity, setIdentity] = useState("");
  const [found, setFound] = useState<IdentifiedUser | null>(null);
  const [mode, setMode] = useState<"generate" | "set">("generate");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ user: IdentifiedUser; password?: string } | null>(null);

  const resetState = () => {
    setFound(null);
    setIdentity("");
    setPassword("");
    setResult(null);
  };

  const find = async () => {
    setBusy(true);
    const value = identity.trim();
    // Короткая запись «ivanov» получает домен компании, как в форме входа.
    const payload = value.includes("@")
      ? { email: value }
      : { email: withCompanyDomain(value) };
    const res = await passwordApi<IdentifiedUser>({ action: "find", ...payload });
    setBusy(false);
    const data = res.data;
    if (res.errors || !data) {
      setFound(null);
      toast({ message: "Не нашли учётную запись", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setFound(data);
    toast({ message: `Найдена учётная запись: ${data.name}`, state: "success", description: `${data.role} · ${data.email}` });
  };

  const apply = async (user: IdentifiedUser) => {
    if (mode === "set" && !password) {
      toast({ message: "Введите новый пароль", state: "error" });
      return;
    }
    setBusy(true);
    const res = await passwordApi<PasswordRouteResult>({ action: "reset", user_id: user.id, mode, password });
    setBusy(false);
    const data = res.data;
    if (res.errors || !data?.user) {
      toast({ message: "Пароль не изменён", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setResult({ user: data.user, password: data.password });
    setFound(null);
    setPassword("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Пароль учётной записи</CardTitle>
        <CardDescription>
          Временный пароль со спецсимволами или свой вариант. После смены активные
          сессии пользователя завершаются. Задать пароль можно по почте или телефону
          из профиля — сценарий «забыли пароль»; администраторов деканатов ищите
          по почте.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!selected && !found && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="grid min-w-64 flex-1 gap-1.5">
                <Label>Почта или телефон пользователя</Label>
                <Input
                  value={identity}
                  onChange={(e) => setIdentity(e.target.value)}
                  placeholder="ivanov@vsu.by или +375 29 700-00-00"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && identity.trim()) void find();
                  }}
                />
              </div>
              <Button type="button" variant="outline" onClick={() => void find()} disabled={busy || !identity.trim()}>
                {busy ? <Spinner /> : null}
                Найти учётную запись
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Домен @vsu.by подставляется автоматически; телефон сравнивается по
              цифрам. У администраторов деканатов телефона в профиле нет — ищите
              по почте.
            </p>
          </>
        )}

        {(found ?? (selected ? { id: selected.id, name: selected.name, email: "", role: selected.role } : null)) && (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">
                {found?.name ?? selected?.name}
              </span>
              <Badge variant="outline">{found?.role ?? selected?.role}</Badge>
              {found?.email && <span className="text-muted-foreground">{found.email}</span>}
              {found && (
                <Button type="button" variant="ghost" size="sm" onClick={resetState}>
                  сбросить выбор
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ButtonGroup>
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "generate" ? "default" : "outline"}
                  onClick={() => setMode("generate")}
                >
                  Сгенерировать временный
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={mode === "set" ? "default" : "outline"}
                  onClick={() => setMode("set")}
                >
                  Задать вручную
                </Button>
              </ButtonGroup>
              {mode === "set" && (
                <div className="grid flex-1 gap-1.5 sm:max-w-xs">
                  <Input
                    type={reveal ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="минимум 8 символов"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="justify-self-start text-xs text-muted-foreground underline underline-offset-2"
                    onClick={() => setReveal(!reveal)}
                  >
                    {reveal ? "скрыть" : "показать"}
                  </button>
                </div>
              )}
            </div>

            <Button
              type="button"
              className="justify-self-start"
              onClick={() => {
                const user = found ?? (selected ? { id: selected.id, name: selected.name, email: "", role: selected.role } : null);
                if (user) void apply(user);
              }}
              disabled={busy}
            >
              {busy ? <Spinner /> : null}
              Сменить пароль
            </Button>
            {mode === "set" && (
              <p className="text-xs text-muted-foreground">
                Разрешены любые символы, включая спецсимволы; минимум {MIN_PASSWORD_LENGTH}.
              </p>
            )}
          </div>
        )}

        <Dialog open={result !== null} onOpenChange={(open) => !open && setResult(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Пароль изменён</DialogTitle>
              <DialogDescription>
                {result?.password
                  ? `Передайте пользователю ${result.user.name} — показывается один раз. Сессии завершены.`
                  : `Пароль пользователя ${result?.user.name} обновлён, сессии завершены.`}
              </DialogDescription>
            </DialogHeader>
            {result?.password && (
              <div className="grid gap-3">
                <div className="rounded-lg border px-4 py-3">
                  <div className="text-xs text-muted-foreground">логин (email)</div>
                  <div className="text-sm font-medium">{result.user.email}</div>
                  <div className="mt-2 text-xs text-muted-foreground">временный пароль</div>
                  <div className="font-mono text-lg break-all">{result.password}</div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(`${result.user.email}\n${result.password}`);
                      toast({ message: "Логин и пароль скопированы", state: "success" });
                    }}
                  >
                    <Copy className="size-4" />
                    Скопировать
                  </Button>
                  <Button variant="outline" type="button" onClick={() => setResult(null)}>
                    Готово
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
