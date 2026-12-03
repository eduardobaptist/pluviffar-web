import { Link } from "react-router"
import { CalendarDays, CalendarRange, Clock, LocateFixed, MapPin, MapPinned, Navigation } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { IntensityBadge } from "@/components/common/intensity-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import type { GeoState } from "@/hooks/use-geolocation"
import type { PublicStationSummary, RainIntensity } from "@/lib/api/types"
import { fmtMmValue, fmtRelative } from "@/lib/format"
import { nearest } from "@/lib/geo"
import { INTENSITY_LABEL, isRainIntensity } from "@/lib/rain-intensity"
import { cn } from "@/lib/utils"

const LIMIT = 8
/** Tempo em cada estação no avanço automático. */
const AUTOPLAY_MS = 5000

type Item = PublicStationSummary & { distanceKm?: number }

type Weather = "raining" | "rained" | "dry" | "unknown"

/**
 * Situação do card (nuvem e fundo): "chovendo" = a API diz que choveu nos últimos 15 min (`rainingNow`);
 * "choveu" = chuva nas últimas 24 h; "unknown" = sem leitura nas últimas 24 h.
 */
function weatherOf(s: PublicStationSummary): Weather {
  if (s.last24hMm == null) return "unknown"
  if (s.rainingNow === true) return "raining"
  return s.last24hMm > 0 ? "rained" : "dry"
}

const CLOUD_LABEL: Record<Weather, string> = {
  raining: "Chovendo agora",
  rained: "Choveu nas últimas 24 h",
  dry: "Sem chuva registrada nas últimas 24 h",
  unknown: "Sem leituras nas últimas 24 h",
}

type RainLevel = "FRACA" | "MODERADA" | "FORTE" | "VIOLENTA"

/**
 * Chuva da nuvem por intensidade da última hora (INMET): mais gotas, mais grossas, mais inclinadas e mais rápidas
 * conforme a intensidade; nuvem mais escura em FORTE/VIOLENTA e raio em VIOLENTA. Cada gota: [x, atraso em s].
 */
const RAIN_ANIM: Record<RainLevel, { drops: [number, number][]; dur: number; width: number; slant: number; dark?: boolean; bolt?: boolean }> = {
  FRACA: { drops: [[25, 0], [39, 0.7], [32, 1.1]], dur: 1.5, width: 2, slant: 1 },
  MODERADA: { drops: [[22, 0], [32, 0.45], [42, 0.2], [27, 0.7], [37, 0.95]], dur: 1.1, width: 2.5, slant: 1.5 },
  FORTE: {
    drops: [[18, 0], [24, 0.35], [30, 0.15], [36, 0.5], [42, 0.25], [48, 0.6], [27, 0.45], [45, 0.05]],
    dur: 0.75,
    width: 3,
    slant: 2.5,
    dark: true,
  },
  VIOLENTA: {
    // Todas sob a nuvem (x 16–51, como nas outras intensidades); o raio passa por cima.
    drops: [[16, 0], [21, 0.3], [26, 0.12], [31, 0.42], [36, 0.2], [41, 0.5], [46, 0.08], [51, 0.36], [24, 0.28], [44, 0.4]],
    dur: 0.5,
    width: 3,
    slant: 3,
    dark: true,
    bolt: true,
  },
}

/**
 * Nuvem do card; gotas caindo só enquanto está chovendo (`rainingNow`, chuva nos últimos 15 min), com a animação
 * proporcional à intensidade da última hora (sem intensidade conhecida, usa a moderada).
 */
function WeatherCloud({ weather, intensity, className }: { weather: Weather; intensity?: RainIntensity | null | undefined; className?: string }) {
  const rain = weather === "raining"
  const anim = RAIN_ANIM[isRainIntensity(intensity) ? intensity : "MODERADA"]
  const label = rain && isRainIntensity(intensity) ? `Chovendo agora · ${INTENSITY_LABEL[intensity].toLowerCase()}` : CLOUD_LABEL[weather]
  // viewBox começa em y=7 (topo do círculo maior): o topo visível da nuvem coincide com o topo do SVG, alinhado ao badge.
  return (
    <svg viewBox="0 7 64 53" role="img" aria-label={label} className={cn("pluvio station-cloud h-auto overflow-visible", className)}>
      <title>{label}</title>
      {rain && (
        <g stroke="var(--chart-2)" strokeWidth={anim.width} strokeLinecap="round">
          {anim.drops.map(([x, d], i) => (
            <line
              key={i}
              className="station-drop"
              x1={x}
              y1="42"
              x2={x - anim.slant}
              y2="48"
              style={{ animationDelay: `${d}s`, animationDuration: `${anim.dur}s` }}
            />
          ))}
        </g>
      )}
      {/* Raio por cima da chuva (e atrás da nuvem, que esconde o topo dele). */}
      {rain && anim.bolt && <path className="station-bolt" d="M38 33 L28 50 L35 50 L30 64 L46 44 L38.5 44 L43 33 Z" />}
      <g className={cn("station-cloud-body", rain && anim.dark && "station-cloud-body--storm")}>
        <circle cx="22" cy="27" r="11" />
        <circle cx="35" cy="21" r="14" />
        <circle cx="47" cy="29" r="9" />
        <rect x="11" y="27" width="45" height="13" rx="6.5" />
      </g>
    </svg>
  )
}

function fmtDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km < 10 ? km.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : Math.round(km).toLocaleString("pt-BR")} km`
}

/** Acumulado secundário do card (semana/mês): menor que o de 24 h; null = "Sem dados", nunca 0 mm. */
function PeriodTotal({ icon: Icon, label, mm }: { icon: LucideIcon; label: string; mm: number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="flex items-center gap-1 text-xs leading-none text-muted-foreground sm:text-sm sm:leading-none">
        <Icon className="size-3 shrink-0" aria-hidden /> {label}
      </p>
      {mm != null ? (
        <p className="flex items-baseline gap-0.5">
          <span className="text-base leading-none font-semibold tracking-tight tabular-nums sm:text-xl sm:leading-none md:text-2xl md:leading-none">{fmtMmValue(mm)}</span>
          <span className="text-xs leading-none font-medium text-muted-foreground">mm</span>
        </p>
      ) : (
        <p className="text-sm leading-none font-semibold text-muted-foreground sm:text-base sm:leading-none md:text-lg md:leading-none">Sem dados</p>
      )}
    </div>
  )
}

function StationSlide({ station: s, rank }: { station: Item; rank: number }) {
  const weather = weatherOf(s)
  // null = nenhuma leitura nas últimas 24 h ("Sem dados"), nunca 0 mm.
  const mm24 = s.last24hMm
  const wet = weather === "raining" || weather === "rained"
  // null/ausente = nenhuma leitura no período ("Sem dados"), nunca 0 mm.
  const weekMm = s.weekMm ?? null
  const monthMm = s.monthMm ?? null

  return (
    <Link to={`/estacoes/${s.id}`} className="group block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      <Card className="relative h-full gap-0 overflow-hidden py-0 shadow-card transition-[box-shadow,translate] group-hover:-translate-y-0.5 group-hover:shadow-md">
        {/* faixa superior: clima das últimas 24 h */}
        <div className={cn("relative flex items-start justify-between gap-3 px-6 pt-6 pb-3 md:px-7 md:pt-7", wet ? "bg-linear-to-br from-chart-2/20 via-chart-2/5 to-transparent" : "bg-linear-to-br from-muted to-transparent")}>
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {s.distanceKm != null ? (
                <Badge variant="secondary" className="gap-1">
                  <Navigation className="size-3" aria-hidden /> {rank === 0 ? "Mais perto · " : ""}
                  {fmtDistance(s.distanceKm)}
                </Badge>
              ) : null}
              {/* Intensidade da última hora (INMET, da API); sem chuva ou sem dados = nenhum badge. */}
              <IntensityBadge intensity={s.lastHourIntensity} mm={s.lastHourMm} />
            </div>
            <h3 className="line-clamp-2 text-2xl leading-tight font-bold tracking-tight md:text-3xl">{s.name}</h3>
          </div>
          <WeatherCloud weather={weather} intensity={s.lastHourIntensity} className="relative z-10 -mb-4 w-20 shrink-0 drop-shadow-sm sm:-mb-6 sm:w-24 md:-mb-8 md:w-28" />
        </div>

        <CardContent className="flex flex-1 flex-col justify-center gap-1 px-6 pt-1 pb-3 md:px-7 md:pb-4">
          {/* Esquerda: 24 h (destaque) e, abaixo, a última leitura. Direita: semana e mês empilhados, menores,
              com o valor do mês alinhado à linha da última leitura. Lado a lado também no celular. */}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 sm:gap-x-6">
            <div className="flex flex-col gap-1">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground md:text-base">
                <Clock className="size-3.5" aria-hidden /> Últimas 24 h
              </p>
              {mm24 != null ? (
                <p className="flex items-baseline gap-1">
                  <span className="text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl md:text-7xl">{fmtMmValue(mm24)}</span>
                  <span className="text-lg font-medium text-muted-foreground sm:text-xl md:text-2xl">mm</span>
                </p>
              ) : (
                <p className="text-3xl font-semibold text-muted-foreground sm:text-4xl md:text-5xl">Sem dados</p>
              )}
            </div>
            <div className="row-span-2 flex min-w-0 flex-col justify-end gap-1.5 self-end border-l pb-1 pl-4 sm:pl-6">
              <PeriodTotal icon={CalendarRange} label="Essa semana" mm={weekMm} />
              <PeriodTotal icon={CalendarDays} label="Esse mês" mm={monthMm} />
            </div>
            {/* No celular não alarga a coluna (quebra na largura das 24 h); a partir de sm, uma linha só. */}
            <p className="w-0 min-w-full text-sm text-muted-foreground/80 sm:w-auto sm:min-w-0 sm:whitespace-nowrap">
              {s.lastReadingAt ? `Última leitura ${fmtRelative(s.lastReadingAt)}` : "Ainda não enviou leituras"}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

/** Estado real da permissão (o Chrome devolve PERMISSION_DENIED também quando o prompt só foi fechado). */
async function permissionState(): Promise<PermissionState | "unknown"> {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state
  } catch {
    return "unknown"
  }
}

/**
 * "Ativar localização": ao clicar, pede a posição de novo — o navegador mostra o prompt de permissão. Se o
 * site está bloqueado nas configurações, o navegador não pergunta mais; aí explica como liberar.
 */
function LocationButton({ geo, onRetry }: { geo: GeoState; onRetry: () => void }) {
  if (geo.status === "granted" || geo.status === "unavailable") return null
  if (geo.status === "pending")
    return (
      <Button variant="outline" size="sm" disabled>
        <Spinner data-icon="inline-start" /> Localizando…
      </Button>
    )
  return (
    <Button
      variant="outline"
      size="sm"
      title="Ver as estações mais próximas de você"
      onClick={async () => {
        if ((await permissionState()) === "denied")
          toast.info("A localização está bloqueada para este site. Libere no ícone ao lado do endereço do navegador e clique de novo.")
        onRetry()
      }}
    >
      <LocateFixed data-icon="inline-start" /> Ativar localização
    </Button>
  )
}

/**
 * Carrossel de estações públicas do hero: as mais próximas do visitante (geolocalização do navegador) ou,
 * sem permissão, as que enviaram dados por último.
 */
export function StationCarousel({ stations, geo, onRetry, className }: { stations: PublicStationSummary[] | undefined; geo: GeoState; onRetry: () => void; className?: string }) {
  const located = geo.status === "granted"
  const list = useMemo<Item[] | undefined>(() => {
    if (!stations) return undefined
    if (geo.status === "granted") return nearest(stations, geo.coords, LIMIT)
    return [...stations].sort((a, b) => (b.lastReadingAt ?? "").localeCompare(a.lastReadingAt ?? "")).slice(0, LIMIT)
  }, [stations, geo])

  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (!api) return
    const onSelect = () => setCurrent(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect).on("reInit", onSelect)
    return () => {
      api.off("select", onSelect).off("reInit", onSelect)
    }
  }, [api])
  // Ao voltar para a janela (Alt+Tab) ou aba, reposiciona no slide atual: o navegador congela o
  // requestAnimationFrame com a janela coberta, e uma transição interrompida no meio pode deixar os slides
  // do loop fora da área visível (cards "invisíveis").
  useEffect(() => {
    if (!api) return
    const realign = () => {
      if (!document.hidden) api.reInit()
    }
    document.addEventListener("visibilitychange", realign)
    window.addEventListener("focus", realign)
    return () => {
      document.removeEventListener("visibilitychange", realign)
      window.removeEventListener("focus", realign)
    }
  }, [api])
  // Ao trocar a ordem (localização obtida), volta para a primeira.
  useEffect(() => {
    api?.scrollTo(0, true)
  }, [api, located])

  // Avanço automático: AUTOPLAY_MS em cada estação (o timer reinicia a cada troca, inclusive manual).
  // Pausa com o ponteiro em cima ou foco dentro do carrossel, com a aba oculta e com reduced-motion.
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!api || paused || (list?.length ?? 0) < 2) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = window.setTimeout(() => {
      if (!document.hidden) api.scrollNext()
    }, AUTOPLAY_MS)
    return () => window.clearTimeout(id)
  }, [api, paused, current, list?.length])

  return (
    <section aria-labelledby="carousel-title" className={cn("flex w-full min-w-0 flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="carousel-title" className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="size-4 text-primary" aria-hidden />
          {located ? "Estações perto de você" : "Estações atualizadas agora"}
        </h2>
        <LocationButton geo={geo} onRetry={onRetry} />
      </div>

      {!list ? (
        <Skeleton className="h-[18rem] w-full rounded-xl" />
      ) : list.length === 0 ? (
        <Empty className="h-[18rem] border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPinned />
            </EmptyMedia>
            <EmptyTitle>Ainda não há estações públicas</EmptyTitle>
            <EmptyDescription>Os produtores escolhem quais estações aparecem aqui.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Carousel
          setApi={setApi}
          opts={{ align: "start", loop: list.length > 1 }}
          aria-label="Estações públicas"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false)
          }}
        >
          <CarouselContent className="py-1">
            {list.map((s, i) => (
              <CarouselItem key={s.id} className={cn(list.length > 1 && "basis-[90%] sm:basis-[75%] md:basis-[92%]")} aria-label={`${i + 1} de ${list.length}`}>
                <StationSlide station={s} rank={i} />
              </CarouselItem>
            ))}
          </CarouselContent>
          {list.length > 1 && (
            <div className="mt-3 flex items-center gap-3">
              <div className="flex flex-1 items-center gap-1.5" role="tablist" aria-label="Escolher estação">
                {list.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={i === current}
                    aria-label={`Ir para ${s.name}`}
                    onClick={() => api?.scrollTo(i)}
                    className={cn("h-1.5 rounded-full transition-all", i === current ? "w-6 bg-primary" : "w-1.5 bg-foreground/20 hover:bg-foreground/40")}
                  />
                ))}
              </div>
              <CarouselPrevious aria-label="Estação anterior" className="static translate-y-0" />
              <CarouselNext aria-label="Próxima estação" className="static translate-y-0" />
            </div>
          )}
        </Carousel>
      )}

    </section>
  )
}
