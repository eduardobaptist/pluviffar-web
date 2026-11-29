import { AlertTriangle, CloudRain } from "lucide-react"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PrecipitationTotals } from "@/lib/api/types"
import { fmtMm, fmtMmValue } from "@/lib/format"
import { CoverageBadge } from "@/components/common/status-badges"
import { cn } from "@/lib/utils"

export type TotalsWindow = "today" | "last24h" | "last7d" | "last30d"

type MmKey = "todayMm" | "last24hMm" | "last7dMm" | "last30dMm"
type CoverageKey = "todayCoveragePct" | "last24hCoveragePct" | "last7dCoveragePct" | "last30dCoveragePct"

const ITEMS: { id: TotalsWindow; key: MmKey; cov: CoverageKey; label: string }[] = [
  { id: "today", key: "todayMm", cov: "todayCoveragePct", label: "Hoje" },
  { id: "last24h", key: "last24hMm", cov: "last24hCoveragePct", label: "Últimas 24 h" },
  { id: "last7d", key: "last7dMm", cov: "last7dCoveragePct", label: "7 dias" },
  { id: "last30d", key: "last30dMm", cov: "last30dCoveragePct", label: "30 dias" },
]

/**
 * Acumulados de chuva, sempre acompanhados da cobertura temporal de cada janela, calculada pela API
 * (`*CoveragePct`; `null` = não estimável, mostrado como "—", nunca 0%).
 */
export function RainTotals({
  totals,
  neverReported,
  windows,
  featured = false,
}: {
  totals: PrecipitationTotals | undefined
  /** Estação nunca enviou leitura → "Sem dados" em vez de 0 mm. */
  neverReported?: boolean
  /** Janelas exibidas (padrão: todas). */
  windows?: TotalsWindow[]
  /** Destaque (painel do produtor): números maiores e só o percentual de cobertura, sem o aviso "acumulado parcial". */
  featured?: boolean
}) {
  const items = windows ? ITEMS.filter((it) => windows.includes(it.id)) : ITEMS
  return (
    <div className={cn("grid gap-3", featured ? (items.length === 3 ? "sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4") : "grid-cols-2 lg:grid-cols-4")}>
      {items.map((it) => {
        const cov = totals?.[it.cov] ?? null
        const value = totals && !neverReported ? totals[it.key] : null
        if (featured)
          return (
            <Card key={it.key}>
              <CardHeader>
                <CardDescription className="flex items-center gap-2 text-base font-medium text-foreground md:text-lg">
                  <CloudRain className="size-5 text-rain" aria-hidden /> {it.label}
                </CardDescription>
                <CardAction className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  cobertura <CoverageBadge value={cov} />
                </CardAction>
                <CardTitle className="text-4xl font-semibold tracking-tight tabular-nums md:text-5xl">
                  {!totals ? (
                    <Skeleton className="h-10 w-32" />
                  ) : value == null ? (
                    <span className="text-3xl text-muted-foreground md:text-4xl">Sem dados</span>
                  ) : (
                    <>
                      {fmtMmValue(value)}
                      <span className="ml-1 text-lg font-medium text-muted-foreground md:text-xl">mm</span>
                    </>
                  )}
                </CardTitle>
              </CardHeader>
            </Card>
          )
        return (
          <Card key={it.key} size="sm">
            <CardHeader>
              <CardDescription>{it.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {totals ? fmtMm(value) : <Skeleton className="h-7 w-24" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              Cobertura <CoverageBadge value={cov} />
              {cov != null && cov < 99.5 && value != null && (
                <span className="flex items-center gap-1 text-warning-foreground">
                  <AlertTriangle className="size-3" /> acumulado parcial
                </span>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

