import { BundleSize } from "@/components/ovio/bundle-size/bundle-size";
import { Changelog } from "@/components/ovio/changelog/changelog";
import { ContributionGraph } from "@/components/ovio/contribution-graph/contribution-graph";
import { NpmDownloads } from "@/components/ovio/npm-downloads/npm-downloads";
import { StarHistory } from "@/components/ovio/star-history/star-history";
import { TopContributors } from "@/components/ovio/top-contributors/top-contributors";
import type { AttendanceDashboardData } from "@/lib/attendance-dashboard";
import { RELEASES } from "@/lib/releases";

export function AttendanceOvioDashboard({
  data,
  rankingLabel,
}: {
  data: AttendanceDashboardData;
  rankingLabel: string;
}) {
  return (
    <div className="dashboard-with-activity">
      <div className="grid min-w-0 gap-4">
        <div className="dashboard-widgets">
          <div className="ovio-widget ovio-widget--months">
            <BundleSize packageName="Занятия по месяцам" versions={data.months} />
          </div>
          <div className="ovio-widget ovio-widget--weeks">
            <NpmDownloads packageName="Занятия" data={data.weeks} weeks={12} />
          </div>
          <div className="ovio-widget ovio-widget--ranking">
            <TopContributors contributors={data.contributors} repo={rankingLabel} defaultPeriod="90d" limit={4} />
          </div>
          <div className="ovio-widget ovio-widget--history">
            <StarHistory data={data.history} repo="Занятия" />
          </div>
          <div className="ovio-widget ovio-widget--daily">
            <ContributionGraph data={data.days} endDate={data.endDate} compactMonths={6} />
          </div>
        </div>
      </div>

      <aside className="dashboard-activity no-print" aria-label="Активность версий">
        <Changelog releases={RELEASES} limit={6} />
      </aside>
    </div>
  );
}
