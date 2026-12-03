import { Badge } from "@/components/ui/badge"
import type { RainIntensity } from "@/lib/api/types"
import { fmtMmValue } from "@/lib/format"
import { INTENSITY_CLASS, INTENSITY_LABEL, INTENSITY_RANGE, isRainIntensity } from "@/lib/rain-intensity"
import { cn } from "@/lib/utils"

/**
 * Intensidade da chuva na última hora (INMET, calculada pela API), com a taxa em mm/h.
 * Por padrão só aparece quando choveu na última hora (`SEM_CHUVA` e `null` não renderizam nada). Com `always`,
 * aparece sempre: "Sem chuva · 0,0 mm/h" neutro e, sem leitura (`null`), "Sem dados" — nunca 0 mm/h.
 */
export function IntensityBadge({
  intensity,
  mm,
  always = false,
  className,
}: {
  intensity: RainIntensity | null | undefined
  mm?: number | null
  always?: boolean
  className?: string
}) {
  if (!isRainIntensity(intensity)) {
    if (!always) return null
    if (intensity == null)
      return (
        <Badge variant="outline" className={cn("text-muted-foreground", className)} title="Nenhuma leitura na última hora">
          Sem dados
        </Badge>
      )
  }
  const level = intensity!
  return (
    <Badge variant="outline" className={cn(INTENSITY_CLASS[level], className)} title={`Intensidade na última hora (INMET): ${INTENSITY_RANGE[level]}`}>
      {INTENSITY_LABEL[level]}
      {mm != null && <span className="font-normal tabular-nums opacity-90">· {fmtMmValue(mm)} mm/h</span>}
    </Badge>
  )
}
