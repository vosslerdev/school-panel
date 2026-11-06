"use client";

import {
  Frame,
  FrameAction,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/panelui/frame";
import {
  RangeMeter,
  RangeMeterLabel,
  RangeMeterScale,
} from "@/components/panelui/range-meter";

export function GraphqlHealthPanel({
  ok,
  endpoint,
  errors,
}: {
  ok: boolean;
  endpoint: string;
  errors?: string[];
}) {
  return (
    <Frame variant="band" className="w-full max-w-sm">
      <FrameHeader>
        <FrameTitle>GraphQL API</FrameTitle>
        <FrameAction>Constellation</FrameAction>
      </FrameHeader>

      <FramePanel className="gap-4 p-5">
        <div className="grid gap-1">
          <span className="text-sm font-medium">Состояние endpoint</span>
          <code className="break-all text-xs text-muted-foreground">{endpoint}</code>
        </div>

        <div className="flex flex-col gap-2">
          <RangeMeterLabel>Проверка соединения</RangeMeterLabel>
          <RangeMeter
            value={ok ? 100 : 0}
            color={ok ? "success" : "destructive"}
            formatValue={() => (ok ? "OK" : "Ошибка")}
            label="Состояние GraphQL endpoint"
            valueText={ok ? "GraphQL endpoint отвечает" : "GraphQL endpoint не отвечает"}
          />
          <RangeMeterScale start="Нет ответа" end="Соединение установлено" />
        </div>

        {errors && errors.length > 0 ? (
          <pre className="overflow-x-auto rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm whitespace-pre-wrap text-destructive">
            {errors.join("\n")}
          </pre>
        ) : null}
      </FramePanel>
    </Frame>
  );
}
