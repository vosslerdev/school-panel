"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, GraduationCap, GripHorizontal, Pencil, Plus, Search, X } from "lucide-react";
import { Flow } from "@/components/panelui/flow";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { TeacherSelect } from "@/components/TeacherSelect";

interface ApiResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

interface SubjectEntry {
  id: number;
  group_id: number;
  group_name: string;
}

interface SubjectsData {
  subjects: { name: string; groups: SubjectEntry[] }[];
  allGroups: { id: number; name: string }[];
  teacherName?: string | null;
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

/** Выбор групп чекбоксами с поиском; уже привязанные помечаются и не выбираются. */
function GroupPicker({
  groups,
  disabledIds,
  selected,
  onToggle,
}: {
  groups: { id: number; name: string }[];
  disabledIds: Set<number>;
  selected: Set<number>;
  onToggle: (id: number) => void;
}) {
  const [search, setSearch] = useState("");
  const visible = groups.filter((g) => !search || g.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
        <Input placeholder="Поиск группы…" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="max-h-56 overflow-y-auto rounded-lg border">
        {visible.length === 0 && <p className="p-3 text-center text-sm text-muted-foreground">Группы не найдены</p>}
        {visible.map((g) => {
          const taken = disabledIds.has(g.id);
          const checked = selected.has(g.id);
          return (
            <label
              key={g.id}
              className={`flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm last:border-b-0 ${
                taken ? "text-muted-foreground" : "hover:bg-muted/50"
              }`}
            >
              <input
                type="checkbox"
                className="size-4 accent-neutral-900"
                disabled={taken}
                checked={checked}
                onChange={() => onToggle(g.id)}
              />
              <span>{g.name}</span>
              {taken && <span className="ml-auto text-xs">уже привязана</span>}
            </label>
          );
        })}
      </div>
    </div>
  );
}

/** Карта предметов на канве Flow (panelui): три колонки — «преподаватель →
 * предметы → блоки групп». У каждой строки предмет и его блок групп
 * выровнены по центру, рёбра идут в порядке строк и потому не
 * пересекаются. Карточки и блоки таскаются, пустое место панорамируется,
 * Ctrl+колесо и кнопки в углу — масштаб. Редактирование прямо на карте:
 * двойной клик или «✎» по предмету переименовывает, «+» привязывает
 * группы, «×» на группе снимает привязку. */
function SubjectGraph({
  subjects,
  allGroups,
  teacherName,
  busy,
  onRename,
  onAssign,
  onRemove,
}: {
  subjects: { name: string; groups: SubjectEntry[] }[];
  allGroups: { id: number; name: string }[];
  teacherName: string | null;
  busy: boolean;
  onRename: (oldName: string, newName: string) => void;
  onAssign: (name: string, groupIds: number[]) => Promise<boolean>;
  onRemove: (disciplineId: number, groupName: string, subjectName: string) => void;
}) {
  const [canvasH, setCanvasH] = useState(440);
  const resize = useRef<{ sy: number; h: number } | null>(null);
  const resized = useRef(false); // пользователь потянул край — больше высоту не подгоняем
  const [editing, setEditing] = useState<{ name: string; value: string } | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assignGroups, setAssignGroups] = useState<Set<number>>(new Set());

  // Раскладка считается из данных, а не хранится в состоянии: канва сама
  // держит позицию перетащенного узла, пока вычисленная position не сменилась.
  // Высоты взяты из фактических стилей панели (flowVariants), поэтому блоки
  // групп встают ровно по центру своей строки, а рёбра не пересекаются.
  const TEACHER_H = 88; // h-[5.5rem]: подпись + ФИО + счётчики
  const SUBJ_H = 128; // h-32: шапка + название до трёх строк
  const ROW_GAP = 36;
  // блок групп без подписи: рамка p-3 + строки-группы (40px) с зазором 6px
  const bundleH = (n: number) => 24 + n * 40 + (n - 1) * 6;

  const TEACHER_X = 48;
  const SUBJ_X = 368;
  const BUNDLE_X = 700;

  const subjId = (name: string) => `s:${name}`;
  const bundleId = (subject: string) => `grp:${subject}`;

  // предметы и их блоки — общими строками; в строке всё центрировано
  const { places, totalH } = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    let y = 0;
    subjects.forEach((s) => {
      const bh = s.groups.length ? bundleH(s.groups.length) : 0;
      const rowH = Math.max(SUBJ_H, bh);
      map[subjId(s.name)] = { x: SUBJ_X, y: y + (rowH - SUBJ_H) / 2 };
      if (s.groups.length) map[bundleId(s.name)] = { x: BUNDLE_X, y: y + (rowH - bh) / 2 };
      y += rowH + ROW_GAP;
    });
    const height = Math.max(y - ROW_GAP, SUBJ_H);
    map.teacher = { x: TEACHER_X, y: Math.max((height - TEACHER_H) / 2, 0) };
    return { places: map, totalH: height };
  }, [subjects]);

  // высота канвы подстраивается под граф, пока пользователь не потянул край
  useEffect(() => {
    if (!resized.current) setCanvasH(Math.min(880, Math.max(340, totalH + 88)));
  }, [totalH]);

  const totalGroups = subjects.reduce((n, s) => n + s.groups.length, 0);

  const saveRename = () => {
    if (!editing) return;
    const value = editing.value.trim();
    if (value && value !== editing.name) onRename(editing.name, value);
    setEditing(null);
  };

  const askRemove = (entry: SubjectEntry, subject: string) => {
    if (window.confirm(`Убрать группу «${entry.group_name}» из предмета «${subject}»?`)) {
      onRemove(entry.id, entry.group_name, subject);
    }
  };

  const doAssign = async () => {
    if (!assigning) return;
    const ok = await onAssign(assigning, [...assignGroups]);
    if (ok) {
      setAssigning(null);
      setAssignGroups(new Set());
    }
  };

  return (
    <section className="dash-card">
      <div className="dash-head">
        <div>
          <p className="dash-kicker">Карта предметов</p>
          <p className="dash-head__sub">
            двойной клик или «✎» — переименовать · «+» — привязать группы · «×» на группе — убрать · тяните карточки
            и блоки · пустое место — панорама · Ctrl+колесо или кнопки — масштаб
          </p>
        </div>
      </div>
      <div className="grid gap-4">
        <div className="relative w-full overflow-hidden rounded-lg border bg-muted/20" style={{ height: canvasH }}>
          <Flow
            fitViewOnMount
            fitViewPadding={40}
            minZoom={0.55}
            label="Карта предметов и групп"
            className="h-full rounded-none border-0"
          >
            <Flow.Background variant="dots" gap={26} size={1} />

            {/* тёмная карточка-якорь с ФИО из профиля; от неё веером — предметы */}
            <Flow.Node
              id="teacher"
              position={places.teacher}
              className="h-[5.5rem] w-56 border-primary bg-primary text-primary-foreground"
            >
              <Flow.NodeContent>
                <Flow.NodeDescription className="text-[11px] font-medium uppercase tracking-wider text-primary-foreground/60">
                  Преподаватель
                </Flow.NodeDescription>
                <Flow.NodeTitle className="truncate" title={teacherName ?? undefined}>
                  {teacherName ?? "—"}
                </Flow.NodeTitle>
                <Flow.NodeDescription className="text-primary-foreground/70">
                  {subjects.length} предмет(ов) · {totalGroups} групп(ы)
                </Flow.NodeDescription>
              </Flow.NodeContent>
            </Flow.Node>

            {subjects.map((s) => (
              <Flow.Node
                key={subjId(s.name)}
                id={subjId(s.name)}
                position={places[subjId(s.name)]}
                className="h-32 w-72"
                onDoubleClick={() => setEditing({ name: s.name, value: s.name })}
              >
                <Flow.NodeHeader>
                  <Flow.NodeBadge color={s.groups.length ? "info" : "muted"}>
                    {s.groups.length ? `${s.groups.length} групп` : "без групп"}
                  </Flow.NodeBadge>
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      aria-label="Переименовать предмет"
                      title="Переименовать"
                      onClick={() => setEditing({ name: s.name, value: s.name })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      aria-label="Привязать группы"
                      title="Привязать группы"
                      onClick={() => {
                        setAssignGroups(new Set());
                        setAssigning(s.name);
                      }}
                    >
                      <Plus />
                    </Button>
                  </div>
                </Flow.NodeHeader>
                <Flow.NodeContent>
                  {editing?.name === s.name ? (
                    <Input
                      autoFocus
                      value={editing.value}
                      onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                      onBlur={saveRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename();
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-8"
                    />
                  ) : (
                    /* длинные названия дисциплин — до двух строк, полное — в тултипе */
                    <Flow.NodeTitle className="line-clamp-3 leading-tight" title={s.name}>
                      {s.name}
                    </Flow.NodeTitle>
                  )}
                </Flow.NodeContent>
              </Flow.Node>
            ))}

            {/* блоки групп: пунктирный бокс по центру строки своего предмета */}
            {subjects
              .filter((s) => s.groups.length > 0)
              .map((s) => (
                <Flow.Group
                  key={bundleId(s.name)}
                  id={bundleId(s.name)}
                  position={places[bundleId(s.name)]}
                  className="w-56 pt-3"
                >
                  <div className="flex flex-col gap-1.5">
                    {s.groups.map((g) => (
                      <Flow.GroupItem key={g.id}>
                        <GraduationCap className="shrink-0" />
                        <span className="min-w-0 flex-1 truncate text-sm" title={g.group_name}>
                          {g.group_name}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          title="Убрать группу из предмета"
                          aria-label={`Убрать группу ${g.group_name}`}
                          className="text-muted-foreground hover:[&_svg]:text-destructive -me-1 shrink-0 rounded p-0.5 transition-colors"
                          onClick={() => askRemove(g, s.name)}
                        >
                          <X />
                        </button>
                      </Flow.GroupItem>
                    ))}
                  </div>
                </Flow.Group>
              ))}

            {/* рёбра идут в порядке строк, поэтому не пересекаются:
                преподаватель → предмет и предмет → его блок групп */}
            {subjects.map((s) => (
              <Flow.Edge key={`t-${s.name}`} from="teacher" to={subjId(s.name)} width={2} />
            ))}
            {subjects
              .filter((s) => s.groups.length > 0)
              .map((s) => (
                <Flow.Edge key={`g-${s.name}`} from={subjId(s.name)} to={bundleId(s.name)} width={2} />
              ))}

            <Flow.Controls position="bottom-right" />
          </Flow>
        </div>
        <div
          className="flex h-6 cursor-ns-resize items-center justify-center rounded-b-lg border bg-muted/40"
          role="separator"
          aria-label="Изменить высоту карты"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            resized.current = true;
            resize.current = { sy: e.clientY, h: canvasH };
          }}
          onPointerMove={(e) => {
            if (!resize.current) return;
            setCanvasH(Math.min(720, Math.max(220, resize.current.h + (e.clientY - resize.current.sy))));
          }}
          onPointerUp={() => {
            resize.current = null;
          }}
        >
          <GripHorizontal className="text-muted-foreground size-4" />
        </div>

        <Dialog open={assigning !== null} onOpenChange={(o) => !o && setAssigning(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Привязать группы</DialogTitle>
              <DialogDescription>Предмет «{assigning}»: отметьте группы, которые будут его изучать.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <GroupPicker
                groups={allGroups}
                disabledIds={
                  new Set(subjects.find((s) => s.name === assigning)?.groups.map((g) => g.group_id) ?? [])
                }
                selected={assignGroups}
                onToggle={(id) =>
                  setAssignGroups((p) => {
                    const next = new Set(p);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
              />
              <Button
                type="button"
                className="w-fit"
                disabled={busy || assignGroups.size === 0}
                onClick={() => void doAssign()}
              >
                {busy && <Spinner />} Привязать
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}

export function SubjectsManager({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const active = canPick ? picked : teacherId;

  if (canPick && !active) {
    return (
      <div className="grid gap-4">
        <TeacherSelect value={0} onChange={setPicked} />
        <p className="text-sm text-muted-foreground">
          Выберите преподавателя, чтобы вести его предметы: добавлять названия и привязывать группы.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {canPick && <TeacherSelect value={active} onChange={setPicked} />}
      <SubjectsManagerBody key={active} teacherId={active} />
    </div>
  );
}

function SubjectsManagerBody({ teacherId }: { teacherId: number }) {
  const [data, setData] = useState<SubjectsData | null>(null);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGroups, setNewGroups] = useState<Set<number>>(new Set());

  const load = useCallback(() => {
    void tapi<SubjectsData>({ action: "subjects_manage", teacher_id: teacherId }).then((r) => {
      if (r.errors) toast({ message: r.errors.map((e) => e.message).join("; "), state: "error" });
      else if (r.data) setData(r.data);
    });
  }, [teacherId]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    const res = await tapi({
      action: "subject_create",
      teacher_id: teacherId,
      name: newName,
      group_ids: [...newGroups],
    });
    setBusy(false);
    if (res.errors) {
      toast({ message: "Не удалось создать предмет", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    setCreateOpen(false);
    setNewName("");
    setNewGroups(new Set());
    toast({ message: "Предмет добавлен", state: "success" });
    load();
  };

  const rename = async (oldName: string, newName: string) => {
    setBusy(true);
    const res = await tapi({ action: "subject_rename", teacher_id: teacherId, old_name: oldName, new_name: newName });
    setBusy(false);
    if (res.errors) {
      toast({ message: "Не удалось переименовать", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: "Название обновлено", state: "success" });
    load();
  };

  const assign = async (name: string, groupIds: number[]): Promise<boolean> => {
    setBusy(true);
    const res = await tapi<{ added: number }>({
      action: "subject_assign_groups",
      teacher_id: teacherId,
      name,
      group_ids: groupIds,
    });
    setBusy(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось привязать группы", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return false;
    }
    toast({ message: res.data.added > 0 ? `Привязано групп: ${res.data.added}` : "Все выбранные группы уже привязаны", state: "success" });
    load();
    return true;
  };

  const removeGroup = async (disciplineId: number, groupName: string, subjectName: string) => {
    const res = await tapi({
      action: "subject_remove_group",
      teacher_id: teacherId,
      discipline_id: disciplineId,
    });
    if (res.errors) {
      toast({ message: "Не удалось убрать группу", state: "error", description: res.errors.map((e) => e.message).join("; ") });
      return;
    }
    toast({ message: `Группа «${groupName}» убрана из предмета «${subjectName}»`, state: "success" });
    load();
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="dash-kicker">Ваши предметы</p>
        <Button
          type="button"
          onClick={() => {
            setNewGroups(new Set());
            setCreateOpen(true);
          }}
        >
          <Plus /> Добавить предмет
        </Button>
      </div>

      {data === null && <Skeleton className="h-24 w-full rounded-xl" />}

      {data !== null && data.subjects.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen />
            </EmptyMedia>
            <EmptyTitle>Предметов пока нет</EmptyTitle>
            <EmptyDescription>Добавьте первый предмет и привяжите к нему группы</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {data !== null && (
        <SubjectGraph
          subjects={data.subjects}
          allGroups={data.allGroups}
          teacherName={data.teacherName ?? null}
          busy={busy}
          onRename={rename}
          onAssign={assign}
          onRemove={(id, g, s) => void removeGroup(id, g, s)}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Новый предмет</DialogTitle>
            <DialogDescription>Название и группы, которые будут его изучать.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="dash-field">
              <Label className="dash-kicker">Название</Label>
              <Input placeholder="Компьютерная графика и анимация" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <GroupPicker
              groups={data?.allGroups ?? []}
              disabledIds={new Set()}
              selected={newGroups}
              onToggle={(id) =>
                setNewGroups((p) => {
                  const next = new Set(p);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
            />
            <Button type="button" className="w-fit" disabled={busy || !newName.trim() || newGroups.size === 0} onClick={() => void create()}>
              {busy && <Spinner />} Создать
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
