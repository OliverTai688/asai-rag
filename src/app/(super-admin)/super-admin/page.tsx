import {
  Activity,
  AlertTriangle,
  Clock,
  CreditCard,
  FileSearch,
  LockKeyhole,
  ServerCog,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  PLATFORM_SESSION_BOUNDARY,
  evaluateImpersonationRequest,
} from "@/domains/platform/impersonation";
import { requirePlatformRoute } from "@/lib/auth/route-guards";
import {
  getPlatformReleaseReadiness,
  type ReleaseGateStatus,
} from "@/lib/platform/platform-release-readiness-repository";
import { getPlatformAiTurnUsage } from "@/lib/platform/platform-read-repository";

const TURN_TIME_FORMATTER = new Intl.DateTimeFormat("zh-TW", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export const dynamic = "force-dynamic";

function formatTurnTime(iso: string) {
  return TURN_TIME_FORMATTER.format(new Date(iso));
}

const now = new Date("2026-06-18T10:00:00+08:00");
const sampleDecision = evaluateImpersonationRequest({
  actorUserId: "platform_support_demo",
  actorRole: "SUPPORT",
  targetOrgId: "demo_org_asai_personal",
  targetUserId: "demo_user_member",
  reason: "客戶回報分享頁權限錯誤，需要限時確認授權狀態。",
  scope: ["ORG_SUMMARY", "SUPPORT_DIAGNOSTICS"],
  startsAt: now.toISOString(),
  expiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
});

const auditRows = [
  {
    action: "IMPERSONATION_START",
    actor: "support@sincere-ai.internal",
    target: "demo-asai-personal",
    sensitivity: "BREAK_GLASS",
    time: "10:00",
  },
  {
    action: "BILLING_UPDATE",
    actor: "finance@sincere-ai.internal",
    target: "永信保險經紀",
    sensitivity: "MEDIUM",
    time: "09:42",
  },
  {
    action: "VIEW_SUMMARY",
    actor: "admin@sincere-ai.internal",
    target: "平台彙總",
    sensitivity: "LOW",
    time: "09:20",
  },
];

const AUDIT_ACTION_LABELS: Record<string, string> = {
  IMPERSONATION_START: "啟動代管存取",
  IMPERSONATION_END: "結束代管存取",
  BILLING_UPDATE: "帳務更新",
  VIEW_SUMMARY: "檢視彙總",
  PLAN_UPDATE: "方案更新",
  BREAK_GLASS: "緊急存取",
  SUPPORT_NOTE: "客服備註",
};

const AUDIT_SENSITIVITY_LABELS: Record<string, string> = {
  BREAK_GLASS: "緊急存取",
  HIGH: "高",
  MEDIUM: "中",
  LOW: "低",
};

const PLATFORM_ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "超級管理員",
  SUPPORT: "客服人員",
  FINANCE: "財務人員",
};

export default async function SuperAdminPage() {
  await requirePlatformRoute();
  const readiness = await getPlatformReleaseReadiness();
  const turnUsage = await getPlatformAiTurnUsage({ limit: 25 });
  const maxQuotaUsage = readiness.quota.topOrganizations[0]?.usagePercent ?? 0;
  const highRiskControls = readiness.productionControls.controls.filter(
    (control) => control.status !== "pass",
  );
  const metrics = [
    {
      label: "活躍組織",
      value: String(readiness.organizations.active),
      helper: `${readiness.organizations.demo} 個示範 / 共 ${readiness.organizations.total} 個`,
      icon: Activity,
    },
    {
      label: "AI 用量",
      value: `${maxQuotaUsage}%`,
      helper: `${readiness.aiUsage.requests} 次請求，${readiness.aiUsage.errorCount} 次錯誤`,
      icon: FileSearch,
    },
    {
      label: "帳務佇列",
      value: String(readiness.productionControls.pendingBillingOrders),
      helper: "待處理／失敗訂單",
      icon: CreditCard,
    },
    {
      label: "上線阻擋項",
      value: String(readiness.overall.blockerCount),
      helper: `${readiness.overall.warningCount} 項警示`,
      icon: AlertTriangle,
    },
  ];

  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-6 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-4 border-b border-hairline pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="rounded-full border-hairline">
                平台工作階段
              </Badge>
              <Badge variant="secondary" className="rounded-full">
                與一般帳號、客戶帳號分離
              </Badge>
            </div>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-ink">超級管理員控制台</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                預設只看彙總、用量、付款、事件與支援資訊。查看敏感內容或代管存取必須有原因、範圍、到期時間與稽核紀錄。
              </p>
            </div>
          </div>
          <Button variant="mono" className="h-10 w-fit gap-2">
            <LockKeyhole className="size-4" />
            緊急存取申請
          </Button>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <Card key={metric.label} className="border-hairline bg-card">
              <CardContent className="space-y-4 p-4">
                <div className="flex items-center justify-between gap-3">
                  <metric.icon className="size-4 text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">平台</span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{metric.label}</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums text-ink">{metric.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{metric.helper}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="border-hairline bg-card">
            <CardContent className="space-y-5 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <ServerCog className="size-4 text-muted-foreground" />
                    <h2 className="text-base font-semibold text-ink">上線就緒狀態</h2>
                  </div>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    正式環境控管項目僅供檢視。被阻擋的項目會持續顯示，直到取得操作者核可或補齊上線證據為止。
                  </p>
                </div>
                <ReadinessBadge status={readiness.overall.status} label={readiness.overall.label} />
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <ReadinessMetric label="阻擋項" value={String(readiness.overall.blockerCount)} />
                <ReadinessMetric label="警示" value={String(readiness.overall.warningCount)} />
                <ReadinessMetric label="AI 成本" value={`$${readiness.aiUsage.estimatedCostUsd.toFixed(4)}`} />
              </div>
              <div className="divide-y divide-hairline rounded-lg border border-hairline">
                {readiness.productionControls.controls.map((control) => (
                  <div
                    key={control.key}
                    className="grid gap-3 p-4 md:grid-cols-[150px_minmax(0,1fr)] md:items-start"
                  >
                    <ReadinessBadge status={control.status} label={control.status} compact />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{control.label}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{control.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-hairline bg-card">
            <CardContent className="space-y-5 p-5">
              <div>
                <h2 className="text-base font-semibold text-ink">AI 用量警示</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  月用量達 80% 以上的組織，需經操作者審核後才能擴大測試名額。
                </p>
              </div>
              <div className="space-y-3">
                {readiness.quota.topOrganizations.map((organization) => (
                  <div key={organization.id} className="rounded-lg border border-hairline p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-ink">{organization.name}</p>
                      <Badge
                        variant={organization.usagePercent >= 100 ? "destructive" : organization.usagePercent >= 80 ? "warning" : "outline"}
                        className="rounded-full"
                      >
                        {organization.usagePercent}%
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      本月 AI 用量 {organization.monthlyAiUsed} / {organization.monthlyAiQuota}
                    </p>
                  </div>
                ))}
                {readiness.quota.topOrganizations.length === 0 ? (
                  <p className="rounded-lg border border-hairline p-3 text-sm text-muted-foreground">
                    目前尚無組織用量紀錄。
                  </p>
                ) : null}
              </div>
              {highRiskControls.length > 0 ? (
                <div className="rounded-lg border border-hairline bg-muted/20 p-3">
                  <p className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">
                    下一個上線阻擋項
                  </p>
                  <p className="mt-1 text-sm leading-6 text-ink">{highRiskControls[0].label}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{highRiskControls[0].detail}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="border-hairline bg-card">
            <CardContent className="p-0">
              <div className="border-b border-hairline p-5">
                <h2 className="text-base font-semibold text-ink">代管存取閘門</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  客服人員可限時代管帳號；財務人員不可代管操作。所有操作都必須寫入稽核紀錄。
                </p>
              </div>
              <div className="grid gap-4 p-5 lg:grid-cols-3">
                <PolicyTile
                  icon={ShieldCheck}
                  label="允許的平台角色"
                  value={PLATFORM_SESSION_BOUNDARY.allowedRoles
                    .map((role) => PLATFORM_ROLE_LABELS[role] ?? role)
                    .join(" / ")}
                />
                <PolicyTile icon={Clock} label="到期時間" value="必填，最多 60 分鐘" />
                <PolicyTile icon={UserRoundCog} label="範圍" value="必填，不允許全域無痕接管" />
              </div>
              <div className="border-t border-hairline p-5">
                <div className="rounded-lg border border-hairline bg-muted/20 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-ink">客服請求範例</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        客戶回報分享頁權限錯誤，需要限時確認授權狀態。
                      </p>
                    </div>
                    <Badge
                      variant={sampleDecision.allowed ? "success" : "destructive"}
                      className="w-fit rounded-full"
                    >
                      {sampleDecision.allowed ? "可稽核" : "已阻擋"}
                    </Badge>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">{sampleDecision.message}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-hairline bg-card">
            <CardContent className="space-y-5 p-5">
              <div>
                <h2 className="text-base font-semibold text-ink">緊急存取規則</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  敏感讀取不在預設視圖中出現。
                </p>
              </div>
              {[
                "無原因不可代管存取。",
                "無到期時間不可代管存取。",
                "客服人員不可永久接管帳號。",
                "所有敏感讀寫必須帶代管存取階段編號。",
              ].map((rule) => (
                <div key={rule} className="flex items-start gap-3 border-b border-hairline pb-3 last:border-b-0 last:pb-0">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <p className="text-sm leading-6 text-ink">{rule}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="border-hairline bg-card">
            <CardContent className="p-0">
              <div className="border-b border-hairline p-5">
                <h2 className="text-base font-semibold text-ink">稽核紀錄</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  範例顯示稽核中繼資料，不顯示客戶明細或對話全文。
                </p>
              </div>
              <div className="divide-y divide-hairline">
                {auditRows.map((row) => (
                  <div key={`${row.action}-${row.time}`} className="grid gap-3 p-5 md:grid-cols-[180px_minmax(0,1fr)_120px] md:items-center">
                    <div>
                      <p className="text-xs font-semibold text-ink">{AUDIT_ACTION_LABELS[row.action] ?? row.action}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{row.time}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{row.actor}</p>
                      <p className="truncate text-xs text-muted-foreground">對象：{row.target}</p>
                    </div>
                    <Badge variant={row.sensitivity === "BREAK_GLASS" ? "destructive" : "outline"} className="w-fit rounded-full">
                      {AUDIT_SENSITIVITY_LABELS[row.sensitivity] ?? row.sensitivity}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-hairline bg-card">
            <CardContent className="space-y-5 p-5">
              <div>
                <h2 className="text-base font-semibold text-ink">預設顯示範圍</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  超級管理員預設不讀取敏感內容。
                </p>
              </div>
              {[
                "組織方案／帳務狀態",
                "AI 用量成本與額度",
                "錯誤、客服、稽核事件的中繼資料",
                "未經緊急存取核准不顯示客戶明細",
              ].map((item) => (
                <div key={item} className="rounded-md border border-hairline p-3 text-sm text-ink">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section>
          <Card className="border-hairline bg-card">
            <CardContent className="p-0">
              <div className="flex flex-col gap-2 border-b border-hairline p-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-ink">AI 對話輪用量</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    本月每一次對話輪的用量明細（模型、token 數、延遲、成本、追蹤來源）。預設不顯示對話內容；客戶身份僅顯示編號。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="rounded-full border-hairline">
                    {turnUsage.counts.returned} 筆對話輪
                  </Badge>
                  <Badge
                    variant={turnUsage.counts.errorTurns > 0 ? "destructive" : "outline"}
                    className="rounded-full"
                  >
                    {turnUsage.counts.errorTurns} 筆錯誤
                  </Badge>
                  <Badge
                    variant={turnUsage.counts.missingTraceTurns > 0 ? "warning" : "outline"}
                    className="rounded-full"
                  >
                    {turnUsage.counts.missingTraceTurns} 筆缺追蹤
                  </Badge>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline text-[11px] uppercase tracking-normal text-muted-foreground">
                      <th className="px-5 py-3 font-medium">時間</th>
                      <th className="px-3 py-3 font-medium">組織</th>
                      <th className="px-3 py-3 font-medium">成員</th>
                      <th className="px-3 py-3 font-medium">模組</th>
                      <th className="px-3 py-3 font-medium">模型</th>
                      <th className="px-3 py-3 text-right font-medium">Token 數</th>
                      <th className="px-3 py-3 text-right font-medium">延遲</th>
                      <th className="px-3 py-3 text-right font-medium">成本</th>
                      <th className="px-3 py-3 font-medium">追蹤</th>
                      <th className="px-5 py-3 font-medium">狀態</th>
                    </tr>
                  </thead>
                  <tbody>
                    {turnUsage.turns.map((turn) => (
                      <tr key={turn.usageLogId} className="border-b border-hairline last:border-b-0">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted-foreground">
                          {formatTurnTime(turn.createdAt)}
                        </td>
                        <td className="max-w-[160px] truncate px-3 py-3 text-ink">
                          {turn.organization?.name ?? "—"}
                        </td>
                        <td className="max-w-[120px] truncate px-3 py-3 text-muted-foreground">
                          {turn.user?.name ?? "—"}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {turn.module}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted-foreground">
                          {turn.model ?? "—"}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-ink">
                          {turn.totalTokens ?? 0}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-muted-foreground">
                          {turn.latencyMs != null ? `${turn.latencyMs}ms` : "—"}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-muted-foreground">
                          {turn.costUsd != null ? `$${Number(turn.costUsd).toFixed(4)}` : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {turn.trace.source ?? "缺追蹤"}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            variant={turn.error ? "destructive" : "success"}
                            className="rounded-full text-[11px]"
                          >
                            {turn.error ? "錯誤" : "正常"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {turnUsage.turns.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-5 py-8 text-center text-sm text-muted-foreground">
                          本月尚無 AI 對話輪用量紀錄。
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}

function PolicyTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ShieldCheck;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-hairline p-4">
      <Icon className="size-4 text-muted-foreground" />
      <p className="mt-3 text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function ReadinessMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-hairline p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function ReadinessBadge({
  status,
  label,
  compact = false,
}: {
  status: ReleaseGateStatus;
  label: string;
  compact?: boolean;
}) {
  const variant = status === "pass" ? "success" : status === "warning" ? "warning" : "destructive";

  return (
    <Badge variant={variant} className={`rounded-full ${compact ? "capitalize" : ""}`}>
      {label}
    </Badge>
  );
}
