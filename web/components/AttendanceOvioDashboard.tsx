import { ActivityFeed } from "@/components/ActivityFeed";
import { BundleSize } from "@/components/ovio/bundle-size/bundle-size";
import { Changelog, type Release } from "@/components/ovio/changelog/changelog";
import { ContributionGraph } from "@/components/ovio/contribution-graph/contribution-graph";
import { WeeklyClassesKpi } from "@/components/WeeklyClassesKpi";
import { StarHistory } from "@/components/ovio/star-history/star-history";
import { TopContributors } from "@/components/ovio/top-contributors/top-contributors";
import type { TimelineEvent } from "@/components/ovio/timeline/timeline";
import type { AttendanceDashboardData } from "@/lib/attendance-dashboard";

/**
 * Канва дашборда: четыре виджета метрик в один широкий горизонтальный ряд
 * равного размера, heatmap занятий — отдельным широким модулем ниже, под
 * ними — полоса отчётов: слева журнал версий, справа лента активности
 * пользователей. Стили живут в globals.css в блоке
 * «Premium Utilitarian Minimalism», скоуп — класс .dash на странице.
 */
export function AttendanceOvioDashboard({
  data,
  rankingLabel,
  releases,
  activity,
}: {
  data: AttendanceDashboardData;
  rankingLabel: string;
  releases: Release[];
  activity?: TimelineEvent[];
}) {
  return (
    <div className="dashboard-canvas">
      <div className="dashboard-widgets">
        <div className="ovio-widget ovio-widget--months">
          <BundleSize packageName="Занятия по месяцам" versions={data.months} />
        </div>
        <div className="ovio-widget ovio-widget--weeks">
          <WeeklyClassesKpi weeks={data.weeks} />
        </div>
        <div className="ovio-widget ovio-widget--ranking">
          <TopContributors contributors={data.contributors} repo={rankingLabel} defaultPeriod="90d" limit={4} />
        </div>
        <div className="ovio-widget ovio-widget--history">
          <StarHistory data={data.history} repo="Занятия" />
        </div>
      </div>

      <div className="ovio-widget ovio-widget--daily [contain-intrinsic-size:auto_320px] [content-visibility:auto]">
        <ContributionGraph data={data.days} endDate={data.endDate} compactMonths={6} />
      </div>

      <div className="dashboard-reports no-print [contain-intrinsic-size:auto_430px] [content-visibility:auto]">
        <aside className="dashboard-report dashboard-report--changelog" aria-label="Журнал версий">
          <Changelog releases={releases} limit={6} />
        </aside>
        {activity && activity.length > 0 && (
          <div className="dashboard-report dashboard-report--feed">
            <ActivityFeed events={activity} />
          </div>
        )}
      </div>
    </div>
  );
}
