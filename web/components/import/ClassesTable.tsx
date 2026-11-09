"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ParsedClass } from "@/components/import/shared";

/** Таблица разобранных пар с подгруппами, курсом и статусом сопоставления. */
export function ClassesTable({
  classes,
  willCreate,
}: {
  classes: ParsedClass[];
  /** имена преподавателей, которых админ отметил к добавлению */
  willCreate: Set<string>;
}) {
  return (
    <Card className="rounded-2xl border-border/70">
      <CardHeader className="pb-3">
        <CardTitle className="text-base tracking-tight">Пары</CardTitle>
        <CardDescription>
          Группы и дисциплины создаются при отсутствии; преподаватели — отмеченные выше.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-[520px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Время</TableHead>
                <TableHead>Группа</TableHead>
                <TableHead>Предмет</TableHead>
                <TableHead>Тип</TableHead>
                <TableHead>Преподаватель</TableHead>
                <TableHead>Ауд.</TableHead>
                <TableHead>Статус</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classes.map((c, i) => (
                <TableRow key={i}>
                  <TableCell className="whitespace-nowrap">{c.date}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {c.time_start}–{c.time_end}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-medium">{c.group_name}</span>
                    {c.subgroup && (
                      <span className="block text-xs text-muted-foreground">{c.subgroup}</span>
                    )}
                    {c.group_status === "new" && (
                      <Badge variant="outline" className="mt-1 w-fit">
                        новая · {c.group_year}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {c.discipline_name}
                    {c.course && <span className="block text-xs text-muted-foreground">{c.course}</span>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{c.kind}</TableCell>
                  <TableCell>
                    {c.teacher_name || "—"}
                    {c.teacher_db_name && c.teacher_db_name !== c.teacher_name && (
                      <span className="block text-xs text-muted-foreground">= {c.teacher_db_name}</span>
                    )}
                  </TableCell>
                  <TableCell>{c.room || "—"}</TableCell>
                  <TableCell>
                    {c.duplicate ? (
                      <Badge variant="secondary">уже загружено</Badge>
                    ) : c.skip_reason && !willCreate.has(c.teacher_name) ? (
                      <span className="text-xs text-destructive">{c.skip_reason}</span>
                    ) : c.skip_reason ? (
                      <Badge variant="secondary">добавим</Badge>
                    ) : (
                      <Badge variant="outline">ок</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}