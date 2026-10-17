"use client";

import { useRef, useState } from "react";
import { Camera, Gift, Loader2, Mail, Phone, Save, Trash2, UserRound } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface TeacherProfile {
  phone: string | null;
  position: string | null;
  academicDegree: string | null;
  academicTitle: string | null;
  office: string | null;
}

export interface MyProfile {
  id: number;
  role: string;
  email: string;
  name: string | null;
  avatar: string | null;
  bio: string | null;
  giftPrefs: string | null;
  teacher: TeacherProfile | null;
}

async function profileApi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

/** Файл → квадрат 256×256 JPEG (data URL), чтобы не таскать большие картинки. */
function fileToAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Это не изображение"));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas недоступен"));
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function MyProfileEditor({ profile, isTeacher }: { profile: MyProfile; isTeacher: boolean }) {
  const initial = useRef(profile);
  const [email, setEmail] = useState(profile.email);
  const [name, setName] = useState(profile.name ?? "");
  const [phone, setPhone] = useState(profile.teacher?.phone ?? "");
  const [position, setPosition] = useState(profile.teacher?.position ?? "");
  const [academicDegree, setAcademicDegree] = useState(profile.teacher?.academicDegree ?? "");
  const [academicTitle, setAcademicTitle] = useState(profile.teacher?.academicTitle ?? "");
  const [office, setOffice] = useState(profile.teacher?.office ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [giftPrefs, setGiftPrefs] = useState(profile.giftPrefs ?? "");
  const [avatar, setAvatar] = useState<string | null>(profile.avatar);
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast({ message: "Файл больше 8 МБ — выберите поменьше", state: "error" });
      return;
    }
    try {
      setAvatar(await fileToAvatar(file));
      setAvatarDirty(true);
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : "Не удалось обработать изображение", state: "error" });
    }
  };

  const save = async (part: "account" | "teacher" | "social") => {
    setSaving(part);
    const data: Record<string, unknown> = {};
    if (part === "account") {
      data.email = email;
      // ФИО пишется туда, где оно живёт: у преподавателя — в teacher.name,
      // у администратора — в app_user.name. Пустое поле отправляем как есть:
      // сервер не даст сохранить пустое ФИО.
      if (name.trim() !== "") data.name = name.trim();
    } else if (part === "teacher") {
      data.teacher = { phone, position, academicDegree, academicTitle, office };
    } else {
      data.bio = bio;
      data.giftPrefs = giftPrefs;
      if (avatarDirty) data.avatar = avatar;
    }
    const res = await profileApi({ action: "save", data });
    setSaving(null);
    if (res.errors) {
      toast({ message: "Не удалось сохранить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    if (part === "account") initial.current = { ...initial.current, email, name: name.trim() || null };
    if (part === "social") {
      setAvatarDirty(false);
      initial.current = { ...initial.current, avatar, bio, giftPrefs };
    }
    toast({ message: "Сохранено", state: "success" });
  };

  const initials = (name.trim() || profile.teacher?.position || profile.email).slice(0, 2).toUpperCase();

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Мой профиль</h2>
          <p className="text-sm text-muted-foreground">
            Имя, аватар, контакты и немного о себе — это увидят коллеги и студенты.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">Аватар</CardTitle>
            <CardDescription>Квадрат 256×256, обрезается автоматически</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border bg-muted">
            {avatar ? (
              // аватар — data URL, собранный самим пользователем
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="Аватар" className="size-full object-cover" />
            ) : (
              <span className="text-lg font-semibold text-muted-foreground">{initials}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              <Camera /> Загрузить фото
            </Button>
            {avatar && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setAvatar(null);
                  setAvatarDirty(true);
                }}
              >
                <Trash2 /> Убрать
              </Button>
            )}
            {avatarDirty && (
              <Button type="button" disabled={saving === "social"} onClick={() => void save("social")}>
                {saving === "social" ? <Loader2 className="animate-spin" /> : <Save />} Сохранить фото
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">{isTeacher ? "Имя и контакты" : "Имя и контакты"}</CardTitle>
            <CardDescription>
              {isTeacher
                ? "ФИО видят коллеги, студенты и отчёты; почта — логин в систему"
                : "ФИО видно в списке пользователей и в шапке панели; почта — логин в систему"}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pf-name">
              <UserRound className="size-3.5" /> ФИО
            </Label>
            <Input
              id="pf-name"
              value={name}
              maxLength={200}
              placeholder="Иванов Иван Иванович"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pf-email">
              <Mail className="size-3.5" /> Почта
            </Label>
            <Input id="pf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Button type="button" disabled={saving === "account"} onClick={() => void save("account")}>
              {saving === "account" ? <Loader2 className="animate-spin" /> : <Save />} Сохранить
            </Button>
          </div>
        </CardContent>
      </Card>

      {isTeacher && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base">Работа</CardTitle>
              <CardDescription>Телефон, должность и рабочие данные</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pf-phone">
                <Phone className="size-3.5" /> Телефон
              </Label>
              <Input id="pf-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Должность</Label>
              <Input value={position} onChange={(e) => setPosition(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Учёная степень</Label>
              <Input value={academicDegree} onChange={(e) => setAcademicDegree(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Учёное звание</Label>
              <Input value={academicTitle} onChange={(e) => setAcademicTitle(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Кабинет</Label>
              <Input value={office} onChange={(e) => setOffice(e.target.value)} />
            </div>
            <div>
              <Button type="button" disabled={saving === "teacher"} onClick={() => void save("teacher")}>
                {saving === "teacher" ? <Loader2 className="animate-spin" /> : <Save />} Сохранить
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">О себе</CardTitle>
            <CardDescription>Короткая визитка и пожелания к подаркам — коллеги увидят это в профиле</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>О себе</Label>
            <Textarea rows={3} placeholder="Кому что-то рассказываю с огнём в глазах…" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>
              <Gift className="size-3.5" /> Что люблю в подарок
            </Label>
            <Textarea rows={2} placeholder="Кофе, книги по UI, прогулки…" value={giftPrefs} onChange={(e) => setGiftPrefs(e.target.value)} />
          </div>
          <div>
            <Button type="button" disabled={saving === "social"} onClick={() => void save("social")}>
              {saving === "social" ? <Loader2 className="animate-spin" /> : <Save />} Сохранить
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
