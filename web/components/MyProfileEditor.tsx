"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

/** Снимок визитки с сервера: с ним сравниваем поля — так знаем, что ещё не сохранено. */
interface CardSnapshot {
  name: string;
  phone: string;
  position: string;
  academicDegree: string;
  academicTitle: string;
  office: string;
  bio: string;
  giftPrefs: string;
  avatar: string | null;
}

/** «Визитка» — всё, что о преподавателе видят коллеги, студенты и отчёты:
 * фото, ФИО, рабочие данные, о себе и подарки. Сохраняется одной кнопкой;
 * кнопка спит, пока в полях нет правок относительно снимка. */
export function MyProfileEditor({ profile, isTeacher }: { profile: MyProfile; isTeacher: boolean }) {
  const [name, setName] = useState(profile.name ?? "");
  const [phone, setPhone] = useState(profile.teacher?.phone ?? "");
  const [position, setPosition] = useState(profile.teacher?.position ?? "");
  const [academicDegree, setAcademicDegree] = useState(profile.teacher?.academicDegree ?? "");
  const [academicTitle, setAcademicTitle] = useState(profile.teacher?.academicTitle ?? "");
  const [office, setOffice] = useState(profile.teacher?.office ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [giftPrefs, setGiftPrefs] = useState(profile.giftPrefs ?? "");
  const [avatar, setAvatar] = useState<string | null>(profile.avatar);
  const [saved, setSaved] = useState<CardSnapshot>({
    name: profile.name ?? "",
    phone: profile.teacher?.phone ?? "",
    position: profile.teacher?.position ?? "",
    academicDegree: profile.teacher?.academicDegree ?? "",
    academicTitle: profile.teacher?.academicTitle ?? "",
    office: profile.teacher?.office ?? "",
    bio: profile.bio ?? "",
    giftPrefs: profile.giftPrefs ?? "",
    avatar: profile.avatar,
  });
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const dirty =
    name !== saved.name ||
    phone !== saved.phone ||
    position !== saved.position ||
    academicDegree !== saved.academicDegree ||
    academicTitle !== saved.academicTitle ||
    office !== saved.office ||
    bio !== saved.bio ||
    giftPrefs !== saved.giftPrefs ||
    avatar !== saved.avatar;

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast({ message: "Файл больше 8 МБ — выберите поменьше", state: "error" });
      return;
    }
    try {
      setAvatar(await fileToAvatar(file));
    } catch (e) {
      toast({ message: e instanceof Error ? e.message : "Не удалось обработать изображение", state: "error" });
    }
  };

  const save = async () => {
    setSaving(true);
    const data: Record<string, unknown> = { bio, giftPrefs };
    // ФИО пишется туда, где оно живёт: у преподавателя — в teacher.name,
    // у администратора — в app_user.name. Пустое поле не отправляем:
    // сервер пустое ФИО отклонит.
    if (name.trim() !== "") data.name = name.trim();
    if (isTeacher) data.teacher = { phone, position, academicDegree, academicTitle, office };
    // undefined — не менять, null — убрать, строка — data URL нового фото
    if (avatar !== saved.avatar) data.avatar = avatar;
    const res = await profileApi({ action: "save", data });
    setSaving(false);
    if (res.errors) {
      toast({ message: "Не удалось сохранить", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    setSaved({ name: name.trim() || saved.name, phone, position, academicDegree, academicTitle, office, bio, giftPrefs, avatar });
    toast({ message: "Визитка сохранена", state: "success" });
  };

  const initials = (name.trim() || profile.teacher?.position || profile.email).slice(0, 2).toUpperCase();

  return (
    <section className="pf-card" aria-labelledby="pf-title">
      <div className="pf-head">
        <div className="pf-head__row">
          <h2 className="pf-head__title" id="pf-title">
            Визитка
          </h2>
          {dirty && (
            <span className="pf-dirty" role="status">
              правки не сохранены
            </span>
          )}
        </div>
        <p className="pf-head__sub">
          {isTeacher
            ? "Фото, ФИО и рабочие данные — их видят коллеги, студенты и отчёты."
            : "Фото, ФИО и визитка — их видят пользователи системы."}
        </p>
      </div>

      <div className="pf-identity">
        <div className="pf-identity__photo">
          <button type="button" className="pf-avatar" onClick={() => fileRef.current?.click()} title="Сменить фото">
            {avatar ? (
              // аватар — data URL, собранный самим пользователем
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="Ваше фото" className="pf-avatar__img" />
            ) : (
              <span className="pf-avatar__blank">{initials}</span>
            )}
            <span className="pf-avatar__overlay">
              <Camera className="size-3.5" />
              Сменить
            </span>
          </button>
          {avatar && (
            <button type="button" className="pf-unphoto" onClick={() => setAvatar(null)}>
              Убрать фото
            </button>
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
        <div className="pf-identity__name">
          <label className="pf-label" htmlFor="pf-name">
            ФИО
          </label>
          <Input
            id="pf-name"
            value={name}
            maxLength={200}
            placeholder="Иванова Мария Сергеевна"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      </div>

      {isTeacher && (
        <div className="pf-fields pf-fields--pair">
          <div className="pf-field pf-field--full">
            <label className="pf-label" htmlFor="pf-position">
              Должность
            </label>
            <Input
              id="pf-position"
              value={position}
              maxLength={200}
              placeholder="Доцент кафедры информатики"
              onChange={(e) => setPosition(e.target.value)}
            />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="pf-degree">
              Учёная степень
            </label>
            <Input
              id="pf-degree"
              value={academicDegree}
              maxLength={200}
              placeholder="Кандидат физ.-мат. наук"
              onChange={(e) => setAcademicDegree(e.target.value)}
            />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="pf-title-degree">
              Учёное звание
            </label>
            <Input
              id="pf-title-degree"
              value={academicTitle}
              maxLength={200}
              placeholder="Доцент"
              onChange={(e) => setAcademicTitle(e.target.value)}
            />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="pf-phone">
              Телефон
            </label>
            <Input
              id="pf-phone"
              type="tel"
              value={phone}
              maxLength={50}
              placeholder="+375 (__) ___-__-__"
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="pf-field">
            <label className="pf-label" htmlFor="pf-office">
              Кабинет
            </label>
            <Input
              id="pf-office"
              value={office}
              maxLength={100}
              placeholder="Корпус Б, 412"
              onChange={(e) => setOffice(e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="pf-field">
        <label className="pf-label" htmlFor="pf-bio">
          О себе
        </label>
        <Textarea
          id="pf-bio"
          rows={4}
          placeholder="Короткая визитка: чем занимаетесь, что преподаёте…"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </div>
      <div className="pf-field">
        <label className="pf-label" htmlFor="pf-gifts">
          Что люблю в подарок
        </label>
        <Textarea
          id="pf-gifts"
          rows={2}
          placeholder="Кофе, книги, что-то для кабинета…"
          value={giftPrefs}
          onChange={(e) => setGiftPrefs(e.target.value)}
        />
      </div>

      <div className="pf-foot">
        <span className="pf-foot__note">{dirty ? "Правки не сохранены" : "Всё сохранено"}</span>
        <Button type="button" disabled={!dirty || saving} onClick={() => void save()}>
          {saving && <Loader2 className="animate-spin" />} Сохранить визитку
        </Button>
      </div>
    </section>
  );
}
