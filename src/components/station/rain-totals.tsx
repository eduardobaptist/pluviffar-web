import { AlertTriangle, CloudRain } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PrecipitationTotals } from "@/lib/api/types"
import { fmtMm, fmtMmValue } from "@/lib/format"
import { IntensityBadge } from "@/components/common/intensity-badge"
import { CoverageBadge } from "@/components/common/status-badges"
import { cn } from "@/lib/utils"

export type TotalsWindow = "lastHour" | "today" | "last24h" | "last7d" | "last30d"

type MmKey = "lastHourMm" | "todayMm" | "last24hMm" | "last7dMm" | "last30dMm"
type CoverageKey = "lastHourCoveragePct" | "todayCoveragePct" | "last24hCoveragePct" | "last7dCoveragePct" | "last30dCoveragePct"

const ITEMS: { id: TotalsWindow; key: MmKey; cov: CoverageKey; label: string }[] = [
  { id: "lastHour", key: "lastHourMm", cov: "lastHourCoveragePct", label: "Última hora" },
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
  windows,
  featured = false,
}: {
  totals: PrecipitationTotals | undefined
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
        // null = nenhuma leitura na janela ("Sem dados", nunca 0 mm) — vem assim da API.
        const value = totals ? (totals[it.key] ?? null) : null
        if (featured)
          return (
            <Card key={it.key} className="min-w-0">
              <CardHeader>
                <CardDescription className="flex min-w-0 items-center gap-2 text-lg font-normal text-foreground md:text-xl">
                  <CloudRain className="size-5 shrink-0 text-rain" aria-hidden /> <span className="truncate">{it.label}</span>
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl md:text-5xl">
                  {!totals ? (
                    <Skeleton className="h-10 w-32 max-w-full" />
                  ) : value == null ? (
                    <span className="text-2xl text-muted-foreground md:text-3xl">Sem dados</span>
                  ) : (
                    <>
                      {fmtMmValue(value)}
                      <span className="ml-1 text-base font-medium text-muted-foreground sm:text-lg md:text-xl">mm</span>
                    </>
                  )}
                </CardTitle>
                {/* Cobertura abaixo do valor: no canto não cabe com 4 cards. */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  cobertura <CoverageBadge value={cov} />
                </div>
                {it.id === "lastHour" && totals && (
                  // Intensidade INMET sempre abaixo da cobertura, com a taxa (lastHourMm = mm/h), inclusive sem chuva.
                  <IntensityBadge intensity={totals.lastHourIntensity} mm={totals.lastHourMm} always className="h-auto w-fit max-w-full flex-wrap justify-start whitespace-normal" />
                )}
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

