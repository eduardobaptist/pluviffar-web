import type { RainIntensity } from "./api/types"

/**
 * Intensidade da chuva na última hora (classificação do INMET, em mm/h). A **API** classifica
 * (`lastHourIntensity`); aqui ficam só rótulos e cores. `null` = sem leitura na última hora ("Sem dados").
 */
export const INTENSITY_LABEL: Record<RainIntensity, string> = {
  SEM_CHUVA: "Sem chuva",
  FRACA: "Chuva fraca",
  MODERADA: "Chuva moderada",
  FORTE: "Chuva forte",
  VIOLENTA: "Chuva violenta",
}

/** Faixa de cada nível em mm/h (texto de ajuda). */
export const INTENSITY_RANGE: Record<RainIntensity, string> = {
  SEM_CHUVA: "0 mm/h",
  FRACA: "menos de 2,5 mm/h",
  MODERADA: "de 2,5 a 10 mm/h",
  FORTE: "de 10 a 50 mm/h",
  VIOLENTA: "50 mm/h ou mais",
}

// Classes estáticas (o Tailwind precisa enxergar os nomes completos); escala `--rain-*` do calendário.
export const INTENSITY_CLASS: Record<RainIntensity, string> = {
  SEM_CHUVA: "",
  FRACA: "border-transparent bg-rain-2 text-rain-2-foreground",
  MODERADA: "border-transparent bg-rain-4 text-rain-4-foreground",
  FORTE: "border-transparent bg-rain-5 text-rain-5-foreground",
  VIOLENTA: "border-transparent bg-rain-6 text-rain-6-foreground",
}

/** Há chuva na última hora (FRACA ou acima). `SEM_CHUVA` e `null` (sem dados) → false. */
export function isRainIntensity(i: RainIntensity | null | undefined): i is Exclude<RainIntensity, "SEM_CHUVA"> {
  return i != null && i !== "SEM_CHUVA"
}
