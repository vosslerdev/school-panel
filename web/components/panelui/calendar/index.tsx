"use client";

/**
 * Calendar — месяц дней: выбор одного дня, нескольких или диапазона.
 *
 * Порт panelui Calendar (React Native, panelui.dev) на web, по их же рецепту
 * «copy the source into your project, to own and edit it». Логика — один в один
 * с оригиналом; при переносе заменено только платформенное:
 *
 * - View/Pressable/ScrollView → div/button, accessibilityRole/Label/State →
 *   role/aria-*;
 * - AppState → visibilitychange/focus в useToday («сегодня» не константа);
 * - иконки hugeicons → lucide-react, useCSSVariable → токен text-foreground;
 * - RN Popover → наш radix ui/popover для captionLayout="dropdown";
 * - размеры вынесены в CSS-переменные --cal-cell/--cal-disc/--cal-radius/
 *   --cal-text/--cal-caption (дефолты — как в оригинале: 40/36/8px, 14/16px),
 *   чтобы узкое место — например сайдбар — ужимало сетку без правки кода.
 *
 * Цвета идут семантическими токенами темы (bg-card, bg-primary, bg-accent,
 * text-muted-foreground…), так что календарь всегда в цветах приложения.
 *
 * ## Сетка всегда шесть строк
 *
 * Месяцу нужно пять строк или шесть — смотря каким днём он начинается. Рисовать
 * только используемые значит менять высоту при перелистывании: всё ниже
 * прыгает, а дни будто сдвигаются. Поэтому строк всегда шесть, свободные клетки
 * занимают дни соседних месяцев.
 *
 * ## Как рисуется диапазон
 *
 * Каждая клетка рисует свой кусок полосы позади числа и сама решает, где этому
 * куску останавливаться. Два вопроса, и это разные вопросы:
 *
 * - **Насколько широким.** День между концами заполняет клетку целиком, конец —
 *   половину, от центра наружу к середине диапазона: полоса выходит из-под
 *   диска, и они читаются одной фигурой, а не диском рядом со полосой.
 * - **Где скругление.** Только там, где полоса действительно останавливается:
 *   на конце диапазона или на краю строки — диапазон через выходные
 *   закрывается в субботу и открывается в воскресенье, а не тянется в щель
 *   между строками.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { tv } from "tailwind-variants";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";
import {
  addCalendarMonths,
  calendarDayNumber,
  calendarLongDate,
  calendarMonthLabel,
  calendarMonthNames,
  calendarParts,
  clampDate,
  isAfter,
  isBefore,
  isSameCalendarMonth,
  isSameDay,
  isWithin,
  localeWeekStart,
  monthGrid,
  normalizeWeekStart,
  resolveCalendar,
  startOfCalendarMonth,
  startOfDay,
  weekdayNames,
  type CalendarSystem,
  type DateLocale,
} from "./date";

export type { CalendarSystem, DateLocale } from "./date";

export type CalendarMode = "single" | "multiple" | "range";
export type CalendarCaptionLayout = "label" | "dropdown";

/** Диапазон в построении: `to` неопределён между двумя тапами. */
export interface DateRange {
  from: Date;
  to?: Date;
}

/**
 * Что выбирает каждый `mode`. Картой — чтобы корень, части и вызывающий код
 * читали одну и ту же ассоциацию, а не приводили типы каждый по-своему.
 */
export interface CalendarSelection {
  single: Date | undefined;
  multiple: Date[];
  range: DateRange | undefined;
}

/**
 * Какие дни нельзя выбирать. Список, отрезок или правило — правило, потому что
 * «без выходных» и «не из прошлого» — два частых случая, и ни один не
 * записывается списком, который останется верным завтра.
 */
export type CalendarDisabled = Date[] | { from: Date; to: Date } | ((date: Date) => boolean);

const calendarVariants = tv({
  slots: {
    root: "flex flex-col gap-3",
    header: "flex h-10 items-center justify-between gap-2",
    nav: "flex h-8 w-8 items-center justify-center rounded-full",
    caption: "flex flex-1 items-center justify-center gap-1",
  },
  variants: {
    /** Собственная панель календаря — для стоящего на странице. */
    bordered: {
      true: { root: "rounded-3xl border border-border bg-card p-3" },
    },
  },
  defaultVariants: {
    bordered: true,
  },
});

const dayVariants = tv({
  slots: {
    cell:
      "relative flex h-[var(--cal-cell,2.5rem)] flex-1 cursor-pointer items-center justify-center rounded-[var(--cal-radius,0.5rem)] outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-default",
    /** Полоса диапазона — рисуется позади числа, чтобы идти клетка в клетку. */
    band: "absolute inset-y-0.5 bg-accent",
    /**
     * Заливка выбранного дня, обводка сегодняшнего. Квадратный, а не круглый:
     * у круга с полосой рядом одна точка касания, и диапазон читается бусами
     * на нитке; скруглённый квадрат примыкает к полосой целой стороной.
     */
    disc:
      "flex size-[var(--cal-disc,2.25rem)] items-center justify-center rounded-[var(--cal-radius,0.5rem)]",
    label: "text-[length:var(--cal-text,0.875rem)]",
  },
  variants: {
    selected: { true: { disc: "bg-primary", label: "text-primary-foreground" } },
    today: { true: { disc: "border border-primary", label: "text-primary" } },
    outside: { true: { label: "text-muted-foreground/40" } },
    disabled: { true: { label: "text-muted-foreground/30" } },
    /** Исключённый день внутри диапазона всё ещё стоит на нём, но приглушённо. */
    fadedBand: { true: { band: "opacity-40" } },
  },
  compoundVariants: [
    // Выбранный день внутри диапазона держит сплошную заливку: полоса проходит
    // под ним, а не побеждает диск.
    { selected: true, today: true, class: { label: "text-primary-foreground" } },
  ],
});

interface CalendarContextValue {
  month: Date;
  setMonth: (month: Date) => void;
  locale: DateLocale;
  /** Уже разрешённый — `auto` settleится один раз, в корне. */
  system: "gregory" | "islamic";
  minDate?: Date;
  maxDate?: Date;
  /** Границы списков подписи — это не границы выбора. */
  startMonth?: Date;
  endMonth?: Date;
  captionLayout: CalendarCaptionLayout;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

function useCalendar(component: string): CalendarContextValue {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error(`${component} must be used within a <Calendar>`);
  }
  return context;
}

/**
 * Сегодня, и всегда свежее.
 *
 * «Сегодня» — не константа, а календарь — ровно то, что оставляют на экране
 * через границу, которая его меняет. Пересчитывается при возврате на вкладку и
 * в фокус окна, держится в состоянии — чтобы маркер реально сдвинулся.
 */
function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(new Date()));

  useEffect(() => {
    const refresh = () => {
      const now = startOfDay(new Date());
      // Новый объект на каждый чих инвалидировал бы все мемо ниже ради даты,
      // которая не изменилась.
      setToday((current) => (current.getTime() === now.getTime() ? current : now));
    };

    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return today;
}

/** Исключает ли этот день правило, список или отрезок. */
function isDisabled(
  date: Date,
  disabled: CalendarDisabled | undefined,
  minDate: Date | undefined,
  maxDate: Date | undefined,
): boolean {
  /*
   * Обе границы сравниваются в местную полночь: они про дни, а вызывающий код
   * почти всегда передаёт момент. `minDate={new Date()}` значит «с сегодня» —
   * против сырого timestamp это исключило бы уже прошедшие часы сегодняшнего
   * дня, то есть сам сегодня.
   */
  if (minDate && isBefore(date, startOfDay(minDate))) return true;
  if (maxDate && isAfter(date, startOfDay(maxDate))) return true;
  if (!disabled) return false;
  if (typeof disabled === "function") return disabled(date);
  if (Array.isArray(disabled)) return disabled.some((day) => isSameDay(day, date));
  return isWithin(date, disabled.from, disabled.to);
}

// «onSelect» исключён вдобавок к children: у div это нативное событие
// текстового выделения, а здесь — колбэк выбора; у RN ViewProps такого
// конфликта не было.
export interface CalendarProps<Mode extends CalendarMode = "single">
  extends Omit<React.ComponentProps<"div">, "children" | "onSelect"> {
  /** Один день, несколько или отрезок с двумя концами. */
  mode?: Mode;
  /** Контролируемый выбор. Его форма следует за `mode`. */
  selected?: CalendarSelection[Mode];
  /** Стартовый выбор в неконтролируемом режиме. */
  defaultSelected?: CalendarSelection[Mode];
  onSelect?: (selected: CalendarSelection[Mode]) => void;
  /** Контролируемый видимый месяц. Подойдёт любой день внутри него. */
  month?: Date;
  /** Первый месяц в неконтролируемом режиме. По умолчанию — выбор или сегодня. */
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Месяцы бок о бок. Два — то, что нужно диапазону через границу. */
  numberOfMonths?: number;
  /**
   * `dropdown` превращает подпись в выбор месяца и года — это разница между
   * днём рождения в четыре нажатия и в четыреста.
   */
  captionLayout?: CalendarCaptionLayout;
  /** Дни, которые нельзя выбрать: список, отрезок или правило. */
  disabled?: CalendarDisabled;
  /** Раньше этого дня выбирать нельзя. Также останавливает перелистывание назад. */
  minDate?: Date;
  /** Позже этого дня выбирать нельзя. */
  maxDate?: Date;
  /**
   * Самый ранний месяц в списках подписи. По умолчанию `minDate`, а без неё —
   * сто лет назад.
   *
   * Отдельно от `minDate`, потому что вопросы разные: `minDate` — про то, какие
   * дни можно выбирать, это — про то, как далеко тянутся списки. Дню рождения
   * нужен век на предложение и никаких границ на сами дни.
   */
  startMonth?: Date;
  /** Самый поздний месяц в списках подписи. По умолчанию `maxDate`, иначе +10 лет. */
  endMonth?: Date;
  /**
   * Каким днём начинается неделя. `0` — воскресенье.
   *
   * `auto` спрашивает локаль — то, чего хочет большинство мира: в `en-GB` и
   * `fr-FR` неделя с понедельника, и календарь, утверждающий обратное, wrong
   * так, что читатель замечает сразу. Не по умолчанию только потому, что
   * менять колонки существующего календаря из-под него — не то, что должна
   * делать минорная версия.
   */
  weekStartsOn?: number | "auto";
  /** Рисовать дни соседних месяцев, а не оставлять клетки пустыми. */
  showOutsideDays?: boolean;
  /**
   * Разрешить тап по дню соседнего месяца. Выключено по умолчанию: эти клетки
   * существуют, чтобы сетка была шесть строк, и тап по ним чаще промах, чем
   * попытка дотянуться в июль из июня. Стрелки — способ выбрать день в нём.
   */
  selectOutsideDays?: boolean;
  /**
   * Рисовать собственную панель — скруглённую карточку с рамкой. Включено по
   * умолчанию, для календаря на странице. Выключать, когда он уже внутри
   * чего-то, рисующего поверхность, — как здесь делает DatePicker.
   */
  bordered?: boolean;
  /** BCP 47 для названий месяцев и дней недели. По умолчанию — локаль устройства. */
  locale?: DateLocale;
  /**
   * В каком календаре считаются месяцы и числа дней.
   *
   * `gregory` по умолчанию, а не `auto`: сетка, границы месяцев которой едут
   * с языком устройства, — сюрприз, и знает про хиджру вызывающий, а не локаль.
   */
  calendar?: CalendarSystem;
}

function CalendarRoot<Mode extends CalendarMode = "single">({
  className,
  mode = "single" as Mode,
  selected,
  defaultSelected,
  onSelect,
  month: monthProp,
  defaultMonth,
  onMonthChange,
  numberOfMonths = 1,
  captionLayout = "label",
  disabled,
  minDate,
  maxDate,
  startMonth,
  endMonth,
  weekStartsOn: weekStartsOnProp = 0,
  showOutsideDays = true,
  selectOutsideDays = false,
  bordered = true,
  locale,
  calendar = "gregory",
  ...props
}: CalendarProps<Mode>) {
  // Settleится один раз здесь, а не в каждом месте использования: каждая часть
  // сетки наверняка читает один и тот же календарь.
  const system = useMemo(() => resolveCalendar(calendar, locale), [calendar, locale]);
  // Тоже один раз, и нормализуется: всё ниже индексирует массив из семи, где
  // отрицательное или за пределами значение — пустая колонка, а не ошибка,
  // которую кто-то traced бы обратно сюда.
  const weekStartsOn = useMemo(
    () =>
      weekStartsOnProp === "auto" ? localeWeekStart(locale) : normalizeWeekStart(weekStartsOnProp),
    [weekStartsOnProp, locale],
  );
  const [internalSelected, setInternalSelected] = useState<CalendarSelection[Mode] | undefined>(
    defaultSelected,
  );
  const isControlled = selected !== undefined;
  const value = (isControlled ? selected : internalSelected) as CalendarSelection[Mode];

  /**
   * Месяц, на котором открыться: на выбранном — чтобы пикер, открытый снова на
   * дате прошлого года, не приземлялся на сегодня и не делал выбор потерянным.
   */
  const initialMonth = useMemo(() => {
    if (defaultMonth) return startOfCalendarMonth(defaultMonth, system, locale);
    const first =
      value instanceof Date
        ? value
        : Array.isArray(value)
          ? value[0]
          : value && typeof value === "object" && "from" in value
            ? (value as DateRange).from
            : undefined;
    return startOfCalendarMonth(first ?? new Date(), system, locale);
    // Только первый рендер это решает; дальше месяц — собственное состояние.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [internalMonth, setInternalMonth] = useState(initialMonth);
  /*
   * Мемо на *мгновении*, не на пропе. Контролирующий вызывающий почти всегда
   * передаёт свежий `new Date(…)`, и производный новый объект месяца на каждый
   * рендер инвалидировал бы мемо сетки и мемо контекста ниже — календарь,
   * который не двигался, пересобирал бы сорок две клетки на каждое нажатие
   * где-то в другом месте экрана.
   */
  const controlledMonth = useMemo(
    () => (monthProp ? startOfCalendarMonth(monthProp, system, locale) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthProp?.getTime(), system, locale],
  );
  const month = controlledMonth ?? internalMonth;

  /*
   * Как далеко календарь можно листать, первым днём крайнего месяца в обе
   * стороны. `startMonth`/`endMonth` выигрывают, где заданы: они — про
   * *навигацию*; `minDate`/`maxDate` — про то, какие дни можно выбирать, и
   * подставляются, когда навигационных границ нет.
   */
  const monthBounds = useMemo(() => {
    const lower = startMonth ?? minDate;
    const upper = endMonth ?? maxDate;
    return {
      from: lower ? startOfCalendarMonth(lower, system, locale) : undefined,
      to: upper ? startOfCalendarMonth(upper, system, locale) : undefined,
    };
  }, [startMonth, minDate, endMonth, maxDate, system, locale]);

  const setMonth = useCallback(
    (next: Date) => {
      /*
       * Клампится здесь, а не только на стрелках. Стрелки защищают себя, но до
       * этого доходят дропдауны подписи и контролирующий вызывающий — и список
       * месяцев, предлагающий год, — плохое место узнавать, что год был за
       * границей.
       */
      const settled = clampDate(
        startOfCalendarMonth(next, system, locale),
        monthBounds.from,
        monthBounds.to,
      );
      if (!monthProp) setInternalMonth(settled);
      onMonthChange?.(settled);
    },
    [monthProp, onMonthChange, system, locale, monthBounds],
  );

  const commit = useCallback(
    (next: CalendarSelection[Mode]) => {
      if (!isControlled) setInternalSelected(next);
      onSelect?.(next);
    },
    [isControlled, onSelect],
  );

  const select = useCallback(
    (date: Date) => {
      const day = startOfDay(date);

      /*
       * Тап по клетке соседнего месяца — бывает только с `selectOutsideDays` —
       * коммитит дату, которой сетка не показывает. Листаем к ней, иначе выбор
       * падает в серую клетку месяца, на который всё ещё смотришь, и читается
       * как промах.
       */
      if (!isSameCalendarMonth(day, month, system, locale)) setMonth(day);

      if (mode === "multiple") {
        const current = (value as Date[] | undefined) ?? [];
        const without = current.filter((picked) => !isSameDay(picked, day));
        const next = without.length === current.length ? [...current, day] : without;
        commit(next as CalendarSelection[Mode]);
        return;
      }

      if (mode === "range") {
        const current = value as DateRange | undefined;
        /*
         * Три состояния, а не два: нет диапазона, половина диапазона, целый
         * диапазон. Тап с открытой половиной закрывает её — если только он не
         * раньше открытого конца: тогда он новый старт. Всё остальное просило
         * бы человека, выбравшего не тот месяц первым, сначала отменить.
         */
        if (!current || current.to || isBefore(day, current.from)) {
          commit({ from: day } as CalendarSelection[Mode]);
        } else {
          commit({ from: current.from, to: day } as CalendarSelection[Mode]);
        }
        return;
      }

      // Single. Повторный тап по выбранному дню снимает выбор.
      const current = value as Date | undefined;
      commit((isSameDay(current, day) ? undefined : day) as CalendarSelection[Mode]);
    },
    [mode, value, commit, month, system, locale, setMonth],
  );

  const context = useMemo(
    () => ({
      month,
      setMonth,
      locale,
      system,
      minDate,
      maxDate,
      startMonth,
      endMonth,
      captionLayout,
    }),
    [month, setMonth, locale, system, minDate, maxDate, startMonth, endMonth, captionLayout],
  );

  const { root } = calendarVariants({ bordered });
  const months = Math.max(1, numberOfMonths);

  return (
    <CalendarContext.Provider value={context}>
      <div {...props} data-slot="calendar" className={cn(root(), className)}>
        {Array.from({ length: months }, (_unused, offset) => (
          <div key={offset} className="flex flex-col gap-2">
            <CalendarHeader offset={offset} lastOffset={months - 1} />
            <CalendarGrid
              month={addCalendarMonths(month, offset, system, locale)}
              mode={mode}
              value={value}
              onSelect={select}
              disabled={disabled}
              minDate={minDate}
              maxDate={maxDate}
              weekStartsOn={weekStartsOn}
              showOutsideDays={showOutsideDays}
              selectOutsideDays={selectOutsideDays}
              locale={locale}
              system={system}
            />
          </div>
        ))}
      </div>
    </CalendarContext.Provider>
  );
}
CalendarRoot.displayName = "Calendar";

/* -------------------------------------------------------------------------- */
/* Подпись                                                                    */
/* -------------------------------------------------------------------------- */

export interface CalendarHeaderProps {
  /** Над каким месяцем эта подпись. `0` — первый. */
  offset?: number;
  /** Последний offset в ряду — чтобы подпись знала, её ли это стрелка. */
  lastOffset?: number;
}

/**
 * Строка над месяцем: стрелка у каждого края и название месяца между ними.
 *
 * Стрелки прижаты к краям календаря, а не упакованы вокруг подписи: две цели
 * разнесены насколько позволяет панель, а имя стоит по центру собственной
 * сетки. При нескольких месяцах они распределяются по ряду — назад на первом,
 * вперёд на последнем, — потому что два набора на обеих подписях листали бы
 * весь ряд и давали два способа сделать одно. Месяц без стрелок всё равно
 * держит распорку, иначе имя съехало бы с центра.
 */
function CalendarHeader({ offset = 0, lastOffset = 0 }: CalendarHeaderProps) {
  const { month, setMonth, locale, system, minDate, maxDate, captionLayout } =
    useCalendar("Calendar.Header");
  const { header, caption } = calendarVariants();
  const shown = addCalendarMonths(month, offset, system, locale);

  const canGoBack = !minDate || isBefore(startOfCalendarMonth(minDate, system, locale), month);
  const canGoForward = !maxDate || isAfter(startOfCalendarMonth(maxDate, system, locale), shown);

  return (
    <div className={header()}>
      {offset === 0 ? (
        <CalendarNav
          direction="previous"
          disabled={!canGoBack}
          onPress={() => setMonth(addCalendarMonths(month, -1, system, locale))}
        />
      ) : (
        <div className="h-8 w-8" />
      )}

      <div className={caption()}>
        {captionLayout === "dropdown" ? (
          <CalendarDropdowns month={shown} offset={offset} />
        ) : (
          <span className="text-[length:var(--cal-caption,1rem)] font-semibold">
            {calendarMonthLabel(shown, system, locale)}
          </span>
        )}
      </div>

      {offset === lastOffset ? (
        <CalendarNav
          direction="next"
          disabled={!canGoForward}
          onPress={() => setMonth(addCalendarMonths(month, 1, system, locale))}
        />
      ) : (
        <div className="h-8 w-8" />
      )}
    </div>
  );
}

export interface CalendarNavProps {
  direction: "previous" | "next";
  disabled?: boolean;
  onPress?: () => void;
}

/**
 * Одна стрелка перелистывания.
 *
 * Без рамки: два рамочных квадрата по краям рамочной панели читаются рядом
 * коробок, а не органов управления, и шеврон сам по себе достаточно читаем.
 * Цель — 32px.
 */
function CalendarNav({ direction, disabled = false, onPress }: CalendarNavProps) {
  const { nav } = calendarVariants();

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      aria-label={direction === "next" ? "Следующий месяц" : "Предыдущий месяц"}
      data-slot="calendar-nav"
      className={cn(
        nav(),
        "transition-colors hover:bg-accent active:bg-accent",
        disabled && "opacity-30",
      )}
    >
      {direction === "next" ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
    </button>
  );
}

/**
 * Месяц и год как чипы, открывающие список вариантов.
 *
 * Список плавает, а не раскрывается на месте: подпись — строка фиксированной
 * высоты, списку внутри неё некуда деться, и он вылился бы на сетку ниже.
 */
function CalendarDropdowns({ month, offset }: { month: Date; offset: number }) {
  const { setMonth, locale, system, minDate, maxDate, startMonth, endMonth } =
    useCalendar("Calendar.Caption");

  /*
   * Всё здесь считает тот календарь, что на экране, а не платформенный. Имена —
   * из реального года этого календаря, а не из двенадцати григорианских
   * первых чисел; годы — годы этого календаря.
   */
  const months = useMemo(
    () => calendarMonthNames(month, system, locale, "short"),
    [month, system, locale],
  );
  const current = calendarParts(month, system, locale);
  /*
   * `startMonth`/`endMonth` ограничивают списки, откатываясь к границам выбора,
   * а затем к веку назад и декаде вперёд.
   */
  const first = startMonth ?? minDate;
  const last = endMonth ?? maxDate;
  const firstParts = first ? calendarParts(first, system, locale) : null;
  const lastParts = last ? calendarParts(last, system, locale) : null;
  const bounds = {
    from: firstParts ? firstParts.year : current.year - 100,
    to: lastParts ? lastParts.year : current.year + 10,
  };
  /*
   * Список месяцев ограничен тоже: календарь, начинающийся в марте 1925-го,
   * предлагал бы январь и февраль 1925-го, и выбор вёл туда, куда календарь
   * обещал не ходить. Месяцы теряют только крайние годы границ; каждый год
   * между ними имеет все двенадцать.
   */
  const monthOptions = months
    .map((label, index) => ({ label, month: index + 1 }))
    .filter(({ month }) => {
      if (firstParts && current.year === firstParts.year && month < firstParts.month) {
        return false;
      }
      if (lastParts && current.year === lastParts.year && month > lastParts.month) {
        return false;
      }
      return true;
    });
  /*
   * Старые вперёд, как идёт год. Список длинный — век по умолчанию, — поэтому
   * открывается прокрученным на год из подписи, и именно это делает естественный
   * порядок доступным.
   */
  const years = Array.from(
    { length: Math.max(1, bounds.to - bounds.from + 1) },
    (_unused, index) => bounds.from + index,
  );

  /*
   * Навигация месяцами, а не построением даты: `new Date(hijriYear, month)` не
   * существует. Хиджрский год — всегда двенадцать месяцев, так что прыжок на
   * год — это двенадцать из них.
   */
  const choose = (months_: number) => {
    setMonth(addCalendarMonths(month, months_ - offset, system, locale));
  };

  return (
    <>
      <CaptionDropdown
        label={months[current.month - 1] ?? String(current.month)}
        accessibilityLabel="Месяц"
        options={monthOptions.map((option) => option.label)}
        active={monthOptions.findIndex((option) => option.month === current.month)}
        width={MONTH_LIST_WIDTH}
        onSelect={(index) =>
          choose((monthOptions[index]?.month ?? current.month) - current.month)
        }
      />
      <CaptionDropdown
        label={String(current.year)}
        accessibilityLabel="Год"
        options={years.map(String)}
        active={years.indexOf(current.year)}
        width={YEAR_LIST_WIDTH}
        onSelect={(index) => choose((years[index]! - current.year) * 12)}
      />
    </>
  );
}

/** Ширины панелей. Имени месяца нужен простор; четырёхзначному году — нет. */
const MONTH_LIST_WIDTH = 176;
const YEAR_LIST_WIDTH = 132;

/**
 * Высота строки списка и максимум высоты самого списка.
 *
 * Высота строки — константа, а не измерение: именно она превращает «двадцать
 * девятый вариант» в смещение прокрутки, и это должно быть известно до того,
 * как список лёг на экран.
 */
const OPTION_HEIGHT = 40;
const LIST_MAX_HEIGHT = OPTION_HEIGHT * 6.5;

/**
 * Один чип и список вариантов, который он открывает.
 *
 * Список, а не сетка чипов. Двенадцать месяцев укладываются в панель, но то же
 * лечение, применённое к веку лет, — стена четырёхзначных чисел без порядка,
 * который глаз мог бы проследить. Строки в колонку читаются списком, принимают
 * галочку и прокручиваются к конкретной.
 */
function CaptionDropdown({
  label,
  accessibilityLabel,
  options,
  active,
  width,
  onSelect,
}: {
  label: string;
  accessibilityLabel: string;
  options: string[];
  /** Индекс варианта, стоящего сейчас в подписи, или -1. */
  active: number;
  width: number;
  onSelect: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement | null>(null);

  /*
   * Открывается на варианте из подписи, по центру панели, а не прижатым к
   * краю: стоимный список, открытый сверху, показывает единственный год,
   * за которым никто не приходил.
   */
  const scrollToActive = useCallback(() => {
    if (active < 0) return;
    const centred = active * OPTION_HEIGHT - LIST_MAX_HEIGHT / 2 + OPTION_HEIGHT / 2;
    if (list.current) list.current.scrollTop = Math.max(0, centred);
  }, [active]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Контент монтируется при открытии — прокручиваем к активному, когда
        // строки уже существуют.
        if (next) requestAnimationFrame(scrollToActive);
      }}
    >
      <PopoverTrigger asChild>
        <CaptionChip label={label} accessibilityLabel={accessibilityLabel} />
      </PopoverTrigger>
      <PopoverContent align="center" style={{ width }} className="p-1.5">
        <div
          ref={list}
          role="listbox"
          aria-label={accessibilityLabel}
          className="overflow-y-auto"
          style={{ maxHeight: LIST_MAX_HEIGHT }}
        >
          {options.map((option, index) => {
            const selected = index === active;
            return (
              <button
                type="button"
                key={option}
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onSelect(index);
                  setOpen(false);
                }}
                style={{ height: OPTION_HEIGHT }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-xl px-3 transition-colors",
                  selected ? "bg-accent" : "hover:bg-accent",
                )}
              >
                <span className={cn("text-sm", selected && "font-semibold")}>{option}</span>
                {/* Галочке задан цвет: её фолбэк — белый, невидимый на заливке. */}
                {selected ? <Check size={16} className="text-foreground" /> : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CaptionChip({
  label,
  accessibilityLabel,
  ...props
}: {
  label: string;
  accessibilityLabel: string;
} & Omit<React.ComponentProps<"button">, "label">) {
  return (
    <button
      type="button"
      aria-label={accessibilityLabel}
      data-slot="calendar-caption-chip"
      className="flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent active:bg-accent"
      {...props}
    >
      <span className="text-[length:var(--cal-caption,1rem)] font-semibold">{label}</span>
      {/*
       * Шеврон говорит, что чип что-то открывает. Без него жирное слово в
       * центре подписи неотличимо от простого layout="label", и нажать его
       * никому не придёт в голову.
       */}
      <ChevronDown size={14} />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Сетка                                                                      */
/* -------------------------------------------------------------------------- */

interface GridProps {
  month: Date;
  mode: CalendarMode;
  value: unknown;
  onSelect: (date: Date) => void;
  disabled?: CalendarDisabled;
  minDate?: Date;
  maxDate?: Date;
  weekStartsOn: number;
  showOutsideDays: boolean;
  selectOutsideDays?: boolean;
  locale: DateLocale;
  system: "gregory" | "islamic";
}

function CalendarGrid({
  month,
  mode,
  value,
  onSelect,
  disabled,
  minDate,
  maxDate,
  weekStartsOn,
  showOutsideDays,
  selectOutsideDays = false,
  locale,
  system,
}: GridProps) {
  /*
   * Шесть строк идущих подряд дней, привязанные к первому числу месяца *этого*
   * календаря. Дни недели у календарей общие — отличаются только границы
   * месяцев и числа, — так что сам обход один и тот же, двигается только точка
   * старта.
   */
  const weeks = useMemo(
    () => monthGrid(month, weekStartsOn, system, locale),
    [month, weekStartsOn, system, locale],
  );
  const headings = useMemo(() => weekdayNames(locale, weekStartsOn), [locale, weekStartsOn]);
  const today = useToday();

  const range = mode === "range" ? (value as DateRange | undefined) : undefined;
  const multiple = mode === "multiple" ? ((value as Date[] | undefined) ?? []) : [];
  const single = mode === "single" ? (value as Date | undefined) : undefined;

  return (
    // Роль grid + полный день в aria-label каждой клетки: месяц объявляется
    // как сетка дней, и каждый день читается целиком, с днём недели.
    <div role="grid" className="flex flex-col gap-1">
      <div role="row" className="flex">
        {headings.map((heading) => (
          <span
            key={heading}
            role="columnheader"
            className="flex-1 text-center text-xs text-muted-foreground"
          >
            {heading}
          </span>
        ))}
      </div>

      {weeks.map((week, weekIndex) => (
        <div key={weekIndex} role="row" className="flex">
          {week.map((date, dayIndex) => {
            const outside = !isSameCalendarMonth(date, month, system, locale);
            if (outside && !showOutsideDays) {
              // Распорка, а не пустота: строка обязана оставаться шириной в
              // семь, иначе колонки разъедутся со своими заголовками.
              return <div key={dayIndex} className="h-[var(--cal-cell,2.5rem)] flex-1" />;
            }

            const isStart = mode === "range" && isSameDay(date, range?.from);
            const isEnd = mode === "range" && isSameDay(date, range?.to);

            const selected =
              mode === "range"
                ? isStart || isEnd
                : mode === "multiple"
                  ? multiple.some((picked) => isSameDay(picked, date))
                  : isSameDay(date, single);

            /*
             * Включая оба конца, в отличие от старого правила «только середина».
             * Конец обязан нести свою половину полосы, иначе между диском и
             * бегущей рядом полосой щель — именно она читалась как два диска
             * с полосой, висящей между ними.
             */
            const inRange = !!range?.to && isWithin(date, range.from, range.to);

            /*
             * Продолжается ли полоса за край этой клетки в соседнюю.
             * Останавливается на конце диапазона и на краю строки: диапазон
             * через выходные закрывается в субботу и открывается в воскресенье,
             * а не тянется в щель между строками.
             */
            const openStart = inRange && !isStart && dayIndex > 0;
            const openEnd = inRange && !isEnd && dayIndex < 6;

            // День соседнего месяца рисуется, но не предлагается. Дотянуться в
            // июль из июня — вот для чего стрелки.
            const ruledOut =
              isDisabled(date, disabled, minDate, maxDate) || (outside && !selectOutsideDays);

            return (
              <CalendarDay
                key={dayIndex}
                date={date}
                outside={outside}
                selected={selected}
                inRange={inRange}
                rangeStart={isStart}
                rangeEnd={isEnd}
                today={isSameDay(date, today)}
                disabled={ruledOut}
                openStart={openStart}
                openEnd={openEnd}
                locale={locale}
                system={system}
                onPress={() => onSelect(date)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface DayProps {
  date: Date;
  outside: boolean;
  selected: boolean;
 /** Любое место внутри диапазона, концы включены. */
  inRange: boolean;
  rangeStart?: boolean;
  rangeEnd?: boolean;
  today: boolean;
  disabled: boolean;
  /** Полоса продолжается за передний край клетки. */
  openStart: boolean;
  /** Полоса продолжается за задний край клетки. */
  openEnd: boolean;
  locale: DateLocale;
  system: "gregory" | "islamic";
  onPress: () => void;
}

function CalendarDay({
  date,
  outside,
  selected,
  inRange,
  rangeStart = false,
  rangeEnd = false,
  today,
  disabled,
  openStart,
  openEnd,
  locale,
  system,
  onPress,
}: DayProps) {
  const styles = dayVariants({
    selected,
    today: today && !selected,
    outside,
    disabled,
    fadedBand: disabled && inRange,
  });

  /*
   * Конец диапазона заполняет половину своей клетки, от центра наружу к
   * остальной части диапазона; каждый другой день в нём — клетку целиком.
   * Половина клетки — это то, что кладёт полосу под диск, а не рядом с ним:
   * диск в центре, и полоса, начинающаяся от центра, выходит из-под него, и
   * они читаются одной фигурой. Диапазон одного дня получает обе половины — и
   * никакой полосы, что верно: нечему протягиваться.
   */
  const bandStyle: CSSProperties | null = inRange
    ? {
        left: rangeStart ? "50%" : 0,
        right: rangeEnd ? "50%" : 0,
        borderTopLeftRadius: openStart ? 0 : "var(--cal-radius, 8px)",
        borderBottomLeftRadius: openStart ? 0 : "var(--cal-radius, 8px)",
        borderTopRightRadius: openEnd ? 0 : "var(--cal-radius, 8px)",
        borderBottomRightRadius: openEnd ? 0 : "var(--cal-radius, 8px)",
      }
    : null;

  return (
    <button
      type="button"
      role="gridcell"
      disabled={disabled}
      onClick={onPress}
      aria-label={calendarLongDate(date, system, locale)}
      aria-selected={selected}
      data-slot="calendar-day"
      className={styles.cell()}
    >
      {bandStyle ? <span className={styles.band()} style={bandStyle} /> : null}
      <span className={styles.disc()}>
        <span className={styles.label()}>{calendarDayNumber(date, system, locale)}</span>
      </span>
    </button>
  );
}

export const Calendar = Object.assign(CalendarRoot, {
  Header: CalendarHeader,
  Nav: CalendarNav,
  Grid: CalendarGrid,
  Day: CalendarDay,
});
