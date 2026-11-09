import { NextRequest, NextResponse } from "next/server";

import { requireTeacherCaller } from "@/lib/device-auth";

import { deletePlannedClass, listPlannedClasses } from "@/lib/planning";
import { getReminders } from "@/lib/reminders";
import { sessionActor, writeAudit } from "@/lib/audit";

import {
  curatorAddStudent,
  curatorRemoveStudent,
  curatorUpdateStudent,
  getAbsencesSummary,
  getClassForTeacher,
  getCuratorGroups,
  getDisciplineGrid,
  getGroupSizes,
  getGroupsOverview,
  parseAbsencesRange,
  getMyDisciplines,
  getRoster,
  getSchedule,
  getStudentAbsences,
  getSubjectsManage,
  getTeacherDashboard,
  getTeacherProfile,
  classCreate,
  saveTeacherProfile,
  setPresence,
  subjectAssignGroups,
  subjectCreate,
  subjectRemoveGroup,
  subjectRename,
  type PresenceMark,
  classUpdate,
  getTeacherOptions,
} from "@/lib/teacher";

export async function POST(req: NextRequest) {
  const auth = await requireTeacherCaller(req);
  if (!auth.ok) return auth.response;
  const { caller, run } = auth;

  const body = await req.json().catch(() => ({}));
  const action: string = body.action ?? "";

  // Преподаватель определяется сессией веб-клиента или привязкой устройства
  // (teacher.id = app_user.id): значение teacher_id из тела запроса для роли
  // TEACHER игнорируется, иначе можно было бы открыть чужое расписание и
  // отметить посещаемость чужой группы. Администратор может запросить кабинет
  // любого преподавателя.
  const teacherId = caller.role === "ADMIN" ? Number(body.teacher_id ?? caller.id) : caller.id;

  try {
    switch (action) {
      case "schedule": {
        const [items, sizes] = await Promise.all([getSchedule(teacherId, run), getGroupSizes(run)]);
        return NextResponse.json({ data: { items, group_sizes: sizes } });
      }
      case "roster": {
        const owned = await getClassForTeacher(Number(body.class_id), teacherId, run);
        if (!owned.ok) {
          return NextResponse.json({ errors: [{ message: owned.reason }] });
        }
        const d = owned.row.discipline as { group: { id: number } };
        const res = await getRoster(Number(body.class_id), d.group.id, run);
        return NextResponse.json({ data: { ...res, class: owned.row } });
      }
      case "set_presence": {
        // Отметка приходит одним полем kind: present / late(+minutes) / absent.
        const kind = String(body.mark ?? body.kind ?? (body.present === false ? "absent" : "present"));
        const minutes = Number(body.minutes ?? 0);
        // Минуты проверяет setPresence: 1..240; всё иное — отказ.
        const mark =
          kind === "absent"
            ? ({ kind: "absent" } as PresenceMark)
            : kind === "late"
              ? ({ kind: "late", minutes } as PresenceMark)
              : ({ kind: "present" } as PresenceMark);
        await setPresence(teacherId, Number(body.class_id), Number(body.student_id), mark, run);
        return NextResponse.json({ data: { ok: true } });
      }
      case "roster_multi": {
        // Один слот может вести себя как пара для нескольких групп (так ложится
        // импорт Excel). Объединенный список: студент встречается один раз,
        // его отметка пишется в его собственную пару (class_id у студента свой).
        const ids: number[] = Array.isArray(body.class_ids) ? body.class_ids.map(Number).filter(Number.isFinite) : [];
        if (ids.length === 0) {
          return NextResponse.json({ errors: [{ message: "Не выбраны занятия" }] });
        }
        const detailed = await Promise.all(
          ids.map(async (classId) => {
            const owned = await getClassForTeacher(classId, teacherId, run);
            if (!owned.ok) {
              return { ok: false as const, reason: String(owned.reason) };
            }
            const d = owned.row.discipline as { group: { id: number; name: string } };
            void (d.group.id);
            const roster = await getRoster(classId, d.group.id, run);
            return {
              ok: true as const,
              class: owned.row,
              students: roster.students,
              statuses: roster.statuses,
            };
          }),
        );
        const failed = detailed.find((r) => !r.ok) as { ok: boolean; reason?: string } | undefined;
        if (failed && !failed.ok) {
          return NextResponse.json({ errors: [{ message: failed.reason ?? "Занятие недоступно" }] });
        }
        const okItems = detailed.filter((r): r is Extract<typeof r, { ok: true }> => r.ok);
        if (okItems.length === 0) {
          return NextResponse.json({ errors: [{ message: "Занятия не найдены" }] });
        }

        // Дедупликация студентов: строка несёт class_id своей пары.
        const byStudent = new Map<number, { id: number; name: string; class_id: number }>();
        const statusesOut: { student_id: number; class_id: number; present: boolean; late_minutes: number | null }[] = [];
        const seenClassIds: number[] = [];
        for (const item of okItems) {
          seenClassIds.push(item.class.id);
          for (const stRaw of item.students) {
            const st = stRaw as { id: number; name: string };
            if (!byStudent.has(st.id)) {
              byStudent.set(st.id, { id: st.id, name: st.name, class_id: Number(item.class.id) });
            }
          }
          for (const stRaw of item.statuses) {
            const st = stRaw as { student_id: number; present: boolean; late_minutes: number | null };
            statusesOut.push({
              student_id: Number(st.student_id),
              class_id: Number(item.class.id),
              present: Boolean(st.present),
              late_minutes: st.late_minutes === null || st.late_minutes === undefined ? null : Number(st.late_minutes),
            });
          }
        }
        const studentsOut = [...byStudent.values()];
        const statusesByStudent = new Map(statusesOut.map((s) => [s.student_id, s]));

        return NextResponse.json({
          data: {
            class: okItems[0].class,
            class_ids: ids,
            group_count: okItems.length,
            students: studentsOut.map((st) => ({ id: st.id, name: st.name, class_id: st.class_id })),
            statuses: studentsOut.map((st) => ({
              student_id: st.id,
              class_id: st.class_id,
              present: statusesByStudent.get(st.id)?.present ?? false,
              late_minutes: statusesByStudent.get(st.id)?.late_minutes ?? null,
            })),
          },
        });
      }
      case "dashboard": {
        const data = await getTeacherDashboard(teacherId, run);
        return NextResponse.json({ data });
      }
      case "class_create": {
        const input = {
          disciplineId: Number(body.discipline_id),
          date: String(body.date ?? ""),
          timeStart: String(body.time_start ?? ""),
          timeEnd: String(body.time_end ?? ""),
          room: String(body.room ?? ""),
          teacherId: body.pair_teacher_id ? Number(body.pair_teacher_id) : undefined,
          substitutionReason: body.substitution_reason ? String(body.substitution_reason) : undefined,
        };
        await classCreate(teacherId, input, run);
        // Журнал действий пишет только веб-клиент: у запроса с устройства сессии нет.
        if (auth.session) {
          await writeAudit(sessionActor(auth.session), {
            action: "class_create",
            entity: "class",
            summary: `Пара создана: ${input.date}, ${input.timeStart}–${input.timeEnd}${
              input.room ? `, ауд. ${input.room}` : ""
            }`,
            meta: input,
          });
        }
        return NextResponse.json({ data: { ok: true } });
      }
      case "class_update": {
        const input = {
          date: String(body.date ?? ""),
          timeStart: String(body.time_start ?? ""),
          timeEnd: String(body.time_end ?? ""),
          room: String(body.room ?? ""),
          teacherId: body.pair_teacher_id ? Number(body.pair_teacher_id) : undefined,
          substitutionReason: body.substitution_reason ? String(body.substitution_reason) : undefined,
        };
        await classUpdate(teacherId, Number(body.class_id), input, run);
        if (auth.session) {
          await writeAudit(sessionActor(auth.session), {
            action: "class_update",
            entity: "class",
            summary: `Пара изменена: ${input.date}, ${input.timeStart}–${input.timeEnd}${
              input.room ? `, ауд. ${input.room}` : ""
            }`,
            meta: input,
          });
        }
        return NextResponse.json({ data: { ok: true } });
      }
      case "teachers_options": {
        const items = await getTeacherOptions(run);
        return NextResponse.json({ data: { items } });
      }
      case "subjects_manage": {
        const data = await getSubjectsManage(teacherId, run);
        return NextResponse.json({ data });
      }
      case "subject_create": {
        await subjectCreate(
          teacherId,
          String(body.name ?? ""),
          Array.isArray(body.group_ids) ? body.group_ids.map(Number).filter(Number.isFinite) : [],
          run,
        );
        return NextResponse.json({ data: { ok: true } });
      }
      case "subject_rename": {
        await subjectRename(teacherId, String(body.old_name ?? ""), String(body.new_name ?? ""), run);
        return NextResponse.json({ data: { ok: true } });
      }
      case "subject_assign_groups": {
        const added = await subjectAssignGroups(
          teacherId,
          String(body.name ?? ""),
          Array.isArray(body.group_ids) ? body.group_ids.map(Number).filter(Number.isFinite) : [],
          run,
        );
        return NextResponse.json({ data: { added } });
      }
      case "subject_remove_group": {
        await subjectRemoveGroup(teacherId, Number(body.discipline_id), run);
        return NextResponse.json({ data: { ok: true } });
      }
      case "groups_overview": {
        const overview = await getGroupsOverview(
          parseAbsencesRange(body.date_from, body.date_to),
          { includeArchived: Boolean(body.include_archived) },
          run,
        );
        return NextResponse.json({ data: overview });
      }
      case "absences_summary": {
        const items = await getAbsencesSummary(run, parseAbsencesRange(body.date_from, body.date_to));
        return NextResponse.json({ data: { items } });
      }
      case "my_disciplines": {
        const items = await getMyDisciplines(teacherId, run);
        return NextResponse.json({ data: { items } });
      }
      case "discipline_grid": {
        const grid = await getDisciplineGrid(teacherId, Number(body.discipline_id), run);
        return NextResponse.json({ data: grid });
      }
      case "student_absences": {
        const data = await getStudentAbsences(Number(body.student_id), run);
        return NextResponse.json({ data });
      }
      case "profile_get": {
        const profile = await getTeacherProfile(teacherId, run);
        return NextResponse.json({ data: profile });
      }
      case "profile_save": {
        await saveTeacherProfile(teacherId, {
          phone: String(body.phone ?? ""),
          office: String(body.office ?? ""),
          position: String(body.position ?? ""),
          academic_degree: String(body.academic_degree ?? ""),
          academic_title: String(body.academic_title ?? ""),
          bio: String(body.bio ?? ""),
        }, run);
        return NextResponse.json({ data: { ok: true } });
      }
      case "curator_groups": {
        const items = await getCuratorGroups(teacherId, run);
        return NextResponse.json({ data: { items } });
      }
      case "curator_add_student": {
        const res = await curatorAddStudent(
          teacherId,
          Number(body.group_id),
          String(body.name ?? ""),
          run,
        );
        return NextResponse.json({ data: res });
      }
      case "curator_update_student": {
        const status = body.status === "active" || body.status === "archived" ? body.status : undefined;
        await curatorUpdateStudent(
          teacherId,
          Number(body.student_id),
          String(body.name ?? ""),
          String(body.phone ?? ""),
          run,
          status,
        );
        return NextResponse.json({ data: { ok: true } });
      }
      case "curator_remove_student": {
        await curatorRemoveStudent(teacherId, Number(body.student_id), run);
        return NextResponse.json({ data: { ok: true } });
      }
      // Планирование: заметки преподавателя о парах, которые нужно добавить в
      // календарь. Пара создаётся существующим `class_create`, здесь — список
      // запланированного на будущее и удаление лишнего.
      case "reminders": {
        const data = await getReminders(teacherId, run);
        return NextResponse.json({ data });
      }
      case "plan_list": {
        const from = /^\d{4}-\d{2}-\d{2}$/.test(String(body.from ?? ""))
          ? String(body.from)
          : new Date().toISOString().slice(0, 10);
        const items = await listPlannedClasses(teacherId, from, run);
        return NextResponse.json({ data: { items } });
      }
      case "plan_delete": {
        const classId = Number(body.class_id);
        await deletePlannedClass(teacherId, classId, run);
        if (auth.session) {
          await writeAudit(sessionActor(auth.session), {
            action: "class_delete",
            entity: "class",
            entityId: classId,
            summary: `Пара удалена из расписания (id ${classId})`,
          });
        }
        return NextResponse.json({ data: { ok: true } });
      }
      default:
        return NextResponse.json({ errors: [{ message: "Неизвестное действие" }] });
    }
  } catch (e) {
    return NextResponse.json({
      errors: [{ message: e instanceof Error ? e.message : String(e) }],
    });
  }
}