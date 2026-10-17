"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Columns3, GripHorizontal, Plus, RotateCcw, Rows3, Search, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TeacherPicker } from "@/components/TeacherPicker";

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
}

interface GridData {
  discipline: { id: number; name: string; group: { id: number; name: string } };
  classes: { id: number; date: string; time_start: string }[];
  students: { id: number; name: string }[];
  marks: Record<string, boolean>;
}

async function tapi<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  const res = await fetch("/api/teacher", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function fmtDay(d: string): string {
  return new Date(d + "T00:00:00").toLocaleDateString("ru-RU", { day: "2-digit", month: "short" });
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

/** Граф-редактор «преподаватель → предметы → группы»: рёбра прилипают к
 * перетаскиваемым ячейкам, редактирование — прямо в узлах: двойной клик по
 * предмету переименовывает, «+» на предмете привязывает группы, «×» на группе
 * снимает привязку. Пустое место — панорама, колесо/кнопки — масштаб. */
function SubjectGraph({
  subjects,
  allGroups,
  busy,
  onRename,
  onAssign,
  onRemove,
}: {
  subjects: { name: string; groups: SubjectEntry[] }[];
  allGroups: { id: number; name: string }[];
  busy: boolean;
  onRename: (oldName: string, newName: string) => void;
  onAssign: (name: string, groupIds: number[]) => Promise<boolean>;
  onRemove: (disciplineId: number, groupName: string, subjectName: string) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomRef = useRef(1);
  const [canvasH, setCanvasH] = useState(420);
  const resize = useRef<{ sy: number; h: number } | null>(null);
  const [vertical, setVertical] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assignGroups, setAssignGroups] = useState<Set<number>>(new Set());
  const drag = useRef<
    | { kind: "pan"; sx: number; sy: number; px: number; py: number }
    | { kind: "node"; key: string; sx: number; sy: number; dx: number; dy: number }
    | null
  >(null);

  const ROW = 64;
  const groupNodes = subjects.flatMap((s) =>
    s.groups.map((g) => ({ key: `s:${s.name}|g:${g.group_name}`, name: g.group_name, subject: s.name, entry: g })),
  );
  const nS = Math.max(subjects.length, 1);
  const nG = Math.max(groupNodes.length, 1);

  const teacherBox = { w: 170, h: 48 };
  const subjBox = { w: 250, h: 42 };
  const groupBox = { w: 180, h: 36 };

  // раскладка: горизонтально — три колонки, вертикально — три ряда
  const W = vertical ? Math.max(nS, nG) * 280 + 40 : 860;
  const H = vertical ? 400 : Math.max(subjects.length, groupNodes.length, 1) * ROW + 28;
  const hY = (i: number, n: number) => 14 + (i + 0.5) * ((H - 28) / Math.max(n, 1));
  const vX = (i: number, n: number) => 20 + (i + 0.5) * ((W - 40) / Math.max(n, 1));

  const off = (key: string) => offsets[key] ?? { dx: 0, dy: 0 };
  const tC = {
    x: (vertical ? W / 2 : 10 + teacherBox.w / 2) + off("t").dx,
    y: (vertical ? 38 : H / 2) + off("t").dy,
  };
  const sC = subjects.map((s, i) => ({
    key: `s:${s.name}`,
    name: s.name,
    x: (vertical ? vX(i, nS) : 300 + subjBox.w / 2) + off(`s:${s.name}`).dx,
    y: (vertical ? 190 : hY(i, nS)) + off(`s:${s.name}`).dy,
  }));
  const gC = groupNodes.map((n, i) => ({
    key: n.key,
    name: n.name,
    subject: n.subject,
    entry: n.entry,
    x: (vertical ? vX(i, nG) : 650 + groupBox.w / 2) + off(n.key).dx,
    y: (vertical ? 320 : hY(i, nG)) + off(n.key).dy,
  }));

  // рёбра прилипают к границам перетаскиваемых ячеек
  const anchor = (c: { x: number; y: number }, box: { w: number; h: number }, side: "out" | "in") =>
    vertical
      ? { x: c.x, y: c.y + (side === "out" ? box.h / 2 : -box.h / 2) }
      : { x: c.x + (side === "out" ? box.w / 2 : -box.w / 2), y: c.y };
  const edge = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    vertical
      ? `M ${a.x} ${a.y} C ${a.x} ${a.y + 56}, ${b.x} ${b.y - 56}, ${b.x} ${b.y}`
      : `M ${a.x} ${a.y} C ${a.x + 56} ${a.y}, ${b.x - 56} ${b.y}, ${b.x} ${b.y}`;

  // точка курсора в координатах viewBox: контейнер может быть непропорционален
  // viewBox (высоту тянет пользователь), поэтому масштаб — min по сторонам
  const viewPoint = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { vx: 0, vy: 0, scale: 1 };
    const scale = Math.min(rect.width / W, rect.height / H);
    const ox = (rect.width - W * scale) / 2;
    const oy = (rect.height - H * scale) / 2;
    return { vx: (clientX - rect.left - ox) / scale, vy: (clientY - rect.top - oy) / scale, scale };
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
  };
  const startNode = (key: string) => (e: React.PointerEvent<SVGGElement>) => {
    if (editing?.key === key) return; // в узле открыт ввод — не тащим
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const o = off(key);
    drag.current = { kind: "node", key, sx: e.clientX, sy: e.clientY, dx: o.dx, dy: o.dy };
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const { scale } = viewPoint(e.clientX, e.clientY);
    if (d.kind === "pan") {
      setPan({
        x: d.px + (e.clientX - d.sx) / scale,
        y: d.py + (e.clientY - d.sy) / scale,
      });
    } else {
      setOffsets((prev) => ({
        ...prev,
        [d.key]: {
          dx: d.dx + (e.clientX - d.sx) / scale / zoomRef.current,
          dy: d.dy + (e.clientY - d.sy) / scale / zoomRef.current,
        },
      }));
    }
  };
  const endDrag = () => {
    drag.current = null;
  };

  // колесо: зум вокруг точки под курсором; слушатель не passive, чтобы
  // страница не прокручивалась вместе с масштабированием
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { vx, vy } = viewPoint(e.clientX, e.clientY);
      const z = zoomRef.current;
      const nz = Math.min(3, Math.max(0.4, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      zoomRef.current = nz;
      setZoom(nz);
      setPan({ x: vx - ((vx - pan.x) / z) * nz, y: vy - ((vy - pan.y) / z) * nz });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
    // pan берётся текущий на каждый рендер — обработчик перецепляется
  });

  const reset = () => {
    setPan({ x: 0, y: 0 });
    zoomRef.current = 1;
    setZoom(1);
    setOffsets({});
  };

  const zoomBy = (factor: number) => {
    const nz = Math.min(3, Math.max(0.4, zoomRef.current * factor));
    const cx = W / 2;
    const cyv = H / 2;
    const z = zoomRef.current;
    zoomRef.current = nz;
    setZoom(nz);
    setPan((p) => ({ x: cx - ((cx - p.x) / z) * nz, y: cyv - ((cyv - p.y) / z) * nz }));
  };

  const toggleOrientation = () => {
    setVertical((v) => !v);
    setPan({ x: 0, y: 0 });
    zoomRef.current = 1;
    setZoom(1);
    setOffsets({});
  };

  const stop = (e: React.PointerEvent) => e.stopPropagation();

  const saveRename = () => {
    if (!editing) return;
    const oldName = editing.key.slice(2);
    if (editing.value.trim() && editing.value.trim() !== oldName) onRename(oldName, editing.value.trim());
    setEditing(null);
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
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="text-base">Карта предметов</CardTitle>
          <CardDescription>
            двойной клик по предмету — переименовать · «+» на предмете — привязать группу · «×» на группе — убрать ·
            тяните узлы · пустое место — панорама · колесо — масштаб
          </CardDescription>
        </div>
        <div className="flex gap-1.5">
          <Button
            type="button"
            size="icon-sm"
            variant={vertical ? "outline" : "default"}
            aria-label="Горизонтальное дерево"
            title="Горизонтальное дерево"
            onClick={() => vertical && toggleOrientation()}
          >
            <Columns3 />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant={vertical ? "default" : "outline"}
            aria-label="Вертикальное дерево"
            title="Вертикальное дерево"
            onClick={() => !vertical && toggleOrientation()}
          >
            <Rows3 />
          </Button>
          <Button type="button" size="icon-sm" variant="outline" aria-label="Уменьшить" onClick={() => zoomBy(1 / 1.25)}>
            <ZoomOut />
          </Button>
          <Button type="button" size="icon-sm" variant="outline" aria-label="Увеличить" onClick={() => zoomBy(1.25)}>
            <ZoomIn />
          </Button>
          <Button type="button" size="icon-sm" variant="outline" aria-label="Сбросить вид" onClick={reset}>
            <RotateCcw />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="relative w-full overflow-hidden rounded-lg border bg-muted/20" style={{ height: canvasH }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="absolute inset-0 h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
            style={{ overflow: "visible" }}
            role="img"
            aria-label="Карта предметов и групп"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
          <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>
            {sC.map((c) => (
              <path
                key={`e1-${c.key}`}
                d={edge(anchor(tC, teacherBox, "out"), anchor(c, subjBox, "in"))}
                className="stroke-border"
                fill="none"
                strokeWidth="1.5"
              />
            ))}
            {sC.flatMap((sc) =>
              gC.filter((gc) => gc.subject === sc.name).map((gc) => (
                <path
                  key={`e2-${gc.key}`}
                  d={edge(anchor(sc, subjBox, "out"), anchor(gc, groupBox, "in"))}
                  className="stroke-border"
                  fill="none"
                  strokeWidth="1.5"
                />
              )),
            )}
            <g
              transform={`translate(${tC.x - teacherBox.w / 2},${tC.y - teacherBox.h / 2})`}
              className="cursor-grab"
              onPointerDown={startNode("t")}
            >
              <rect width={teacherBox.w} height={teacherBox.h} rx="14" className="fill-neutral-900" />
              <text x={teacherBox.w / 2} y={teacherBox.h / 2 + 4} textAnchor="middle" className="fill-white text-[13px] font-medium">
                Преподаватель
              </text>
            </g>
            {sC.map((c) => (
              <g
                key={c.key}
                transform={`translate(${c.x - subjBox.w / 2},${c.y - subjBox.h / 2})`}
                className="cursor-grab"
                onPointerDown={startNode(c.key)}
                onDoubleClick={() => setEditing({ key: c.key, value: c.name })}
              >
                <rect
                  width={subjBox.w}
                  height={subjBox.h}
                  rx="11"
                  className={
                    editing?.key === c.key
                      ? "fill-primary/5 stroke-primary"
                      : "fill-primary/10 stroke-primary/40 transition-colors hover:stroke-primary"
                  }
                  strokeWidth={editing?.key === c.key ? 2 : 1}
                />
                {editing?.key === c.key ? (
                  <foreignObject x="3" y="3" width={subjBox.w - 6} height={subjBox.h - 6}>
                    <input
                      autoFocus
                      value={editing.value}
                      onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                      onBlur={saveRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename();
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-full w-full rounded-[11px] bg-background px-3 text-[13px] font-medium text-foreground shadow-sm outline-none"
                    />
                  </foreignObject>
                ) : (
                  <text x={(subjBox.w - 32) / 2 + 4} y={subjBox.h / 2 + 4} textAnchor="middle" className="fill-foreground text-[13px]">
                    {c.name.length > 26 ? c.name.slice(0, 25) + "…" : c.name}
                  </text>
                )}
                {/* «+»: привязать группы к предмету */}
                <g
                  className="cursor-pointer transition-transform hover:scale-110"
                  onPointerDown={stop}
                  onDoubleClick={(e) => e.stopPropagation()}
                  onClick={() => {
                    setAssignGroups(new Set());
                    setAssigning(c.name);
                  }}
                >
                  <title>Привязать группы</title>
                  <circle cx={subjBox.w + 2} cy={2} r="11" className="fill-emerald-50 stroke-emerald-300" strokeWidth="1.5" />
                  <text x={subjBox.w + 2} y={6} textAnchor="middle" className="fill-emerald-600 text-[14px] font-bold">
                    +
                  </text>
                </g>
              </g>
            ))}
            {gC.map((c) => (
              <g
                key={c.key}
                transform={`translate(${c.x - groupBox.w / 2},${c.y - groupBox.h / 2})`}
                className="cursor-grab"
                onPointerDown={startNode(c.key)}
              >
                <rect width={groupBox.w} height={groupBox.h} rx="18" className="fill-muted" />
                <text x={groupBox.w / 2} y={groupBox.h / 2 + 4} textAnchor="middle" className="fill-foreground text-[12px]">
                  {c.name}
                </text>
                {/* «×»: снять группу с предмета */}
                <g
                  className="cursor-pointer transition-transform hover:scale-110"
                  onPointerDown={stop}
                  onClick={() => {
                    if (window.confirm(`Убрать группу «${c.name}» из предмета «${c.subject}»?`)) {
                      onRemove(c.entry.id, c.name, c.subject);
                    }
                  }}
                >
                  <title>Убрать группу из предмета</title>
                  <circle cx={groupBox.w - 2} cy={0} r="11" className="fill-rose-50 stroke-rose-300" strokeWidth="1.5" />
                  <text x={groupBox.w - 2} y={4.5} textAnchor="middle" className="fill-rose-600 text-[13px] font-bold">
                    ×
                  </text>
                </g>
              </g>
            ))}
          </g>
        </svg>
        </div>
        <div
          className="flex h-6 cursor-ns-resize items-center justify-center rounded-b-lg border bg-muted/40"
          role="separator"
          aria-label="Изменить высоту карты"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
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
      </CardContent>
    </Card>
  );
}

export function SubjectsManager({ teacherId, canPick = false }: { teacherId: number; canPick?: boolean }) {
  const [picked, setPicked] = useState(0);
  const active = canPick ? picked : teacherId;

  if (canPick && !active) {
    return (
      <div className="grid gap-4">
        <TeacherPicker value={0} onChange={setPicked} />
        <p className="text-sm text-muted-foreground">
          Выберите преподавателя, чтобы вести его предметы: добавлять названия, привязывать
          группы и смотреть таблицу пропусков.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {canPick && <TeacherPicker value={active} onChange={setPicked} />}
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

  // Отчёт ТЗ «Предметы» (только просмотр): предмет → группа → таблица
  // «студенты × проведённые пары» с отметками посещаемости.
  const [reportSubject, setReportSubject] = useState("");
  const [reportGroup, setReportGroup] = useState("");
  const [grid, setGrid] = useState<GridData | null>(null);
  const [gridBusy, setGridBusy] = useState(false);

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

  const loadGrid = async (disciplineId: number) => {
    setGridBusy(true);
    setGrid(null);
    const res = await tapi<GridData>({
      action: "discipline_grid",
      teacher_id: teacherId,
      discipline_id: disciplineId,
    });
    setGridBusy(false);
    if (res.errors || !res.data) {
      toast({ message: "Не удалось загрузить таблицу пропусков", state: "error", description: res.errors?.map((e) => e.message).join("; ") });
      return;
    }
    setGrid(res.data);
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Предметы</h2>
          <p className="text-sm text-muted-foreground">
            Ваши предметы: добавляйте названия и привязывайте группы, которые их изучают.
          </p>
        </div>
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

      {data === null && <Skeleton className="h-24 w-full rounded-lg" />}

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
          busy={busy}
          onRename={rename}
          onAssign={assign}
          onRemove={(id, g, s) => void removeGroup(id, g, s)}
        />
      )}

      {data !== null && data.subjects.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Пропуски по предмету</CardTitle>
            <CardDescription>
              Отчёт по проведённым парам: студенты группы и отметки посещаемости. Только просмотр.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid min-w-56 gap-1.5">
                <Label>Предмет</Label>
                <Select
                  value={reportSubject || undefined}
                  onValueChange={(v) => {
                    setReportSubject(v);
                    setReportGroup("");
                    setGrid(null);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="— выберите —" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.subjects.map((s) => (
                      <SelectItem key={s.name} value={s.name}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid min-w-40 gap-1.5">
                <Label>Группа</Label>
                <Select
                  value={reportGroup || undefined}
                  onValueChange={(v) => {
                    setReportGroup(v);
                    void loadGrid(Number(v));
                  }}
                  disabled={!reportSubject}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={reportSubject ? "— выберите —" : "сначала предмет"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(data.subjects.find((s) => s.name === reportSubject)?.groups ?? []).map((g) => (
                      <SelectItem key={g.id} value={String(g.id)}>
                        {g.group_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {gridBusy && <Skeleton className="h-24 w-full rounded-lg" />}

            {!gridBusy && grid && (
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 bg-background">Студент</TableHead>
                      {grid.classes.map((c) => (
                        <TableHead key={c.id} className="text-center">
                          {fmtDay(c.date)}
                          <div className="text-[10px] font-normal text-muted-foreground">{c.time_start.slice(0, 5)}</div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grid.students.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={grid.classes.length + 1} className="text-center text-sm text-muted-foreground">
                          В группе нет студентов
                        </TableCell>
                      </TableRow>
                    ) : (
                      grid.students.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="sticky left-0 bg-background font-medium">{s.name}</TableCell>
                          {grid.classes.map((c) => {
                            const mark = grid.marks[`${c.id}:${s.id}`];
                            return (
                              <TableCell key={c.id} className="text-center">
                                {mark === undefined ? (
                                  <span className="text-muted-foreground/50">—</span>
                                ) : mark ? (
                                  <span className="text-emerald-600">✓</span>
                                ) : (
                                  <span className="text-destructive">✗</span>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {!gridBusy && grid && grid.classes.length === 0 && (
              <p className="text-sm text-muted-foreground">Проведённых пар у предмета пока нет.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Новый предмет</DialogTitle>
            <DialogDescription>Название и группы, которые будут его изучать.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Название</Label>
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
