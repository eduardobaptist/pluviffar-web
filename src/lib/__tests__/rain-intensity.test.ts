import { describe, expect, it } from "vitest"
import { INTENSITY_CLASS, INTENSITY_LABEL, isRainIntensity } from "../rain-intensity"

describe("rain-intensity", () => {
  it("só FRACA ou acima conta como chuva; SEM_CHUVA e null (sem dados) não", () => {
    expect(isRainIntensity(null)).toBe(false)
    expect(isRainIntensity(undefined)).toBe(false)
    expect(isRainIntensity("SEM_CHUVA")).toBe(false)
    for (const i of ["FRACA", "MODERADA", "FORTE", "VIOLENTA"] as const) expect(isRainIntensity(i)).toBe(true)
  })

  it("tem rótulo e cor para cada nível com chuva", () => {
    expect(INTENSITY_LABEL.MODERADA).toBe("Chuva moderada")
    for (const i of ["FRACA", "MODERADA", "FORTE", "VIOLENTA"] as const) expect(INTENSITY_CLASS[i]).toMatch(/bg-rain-\d/)
  })
})
