import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { carteras, movimientos, portfolio, instrumentos } from '@/lib/api'
import { getErrorStatus } from '@/lib/utils'
import type { CarteraCreate, MovimientoCreate, InstrumentoUpdate, PeriodoRentabilidad } from '@/types'

// ── Carteras ──────────────────────────────────────────────────────────────────

export function useCarteras() {
  return useQuery({
    queryKey: ['carteras'],
    queryFn: carteras.listar,
  })
}

export function useCrearCartera() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CarteraCreate) => carteras.crear(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['carteras'] }),
  })
}

export function useEliminarCartera() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => carteras.eliminar(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['carteras'] }),
  })
}

// ── Resumen y análisis ────────────────────────────────────────────────────────

export function useResumen(carteraId: number | null) {
  return useQuery({
    queryKey: ['resumen', carteraId],
    queryFn: () => portfolio.resumen(carteraId as number),
    enabled: carteraId !== null,
    refetchInterval: 5 * 60 * 1000,  // refresca precios cada 5 min
  })
}

// 400 (insufficient data), 404 (foreign cartera) and 503 (price provider down)
// will not change on an immediate retry; anything else keeps the app default
// of a single retry (`app/providers.tsx`).
const FRONTERA_NO_RETRY_STATUSES = [400, 404, 503]

export function useFronteraEficiente(carteraId: number | null, anios: number) {
  return useQuery({
    queryKey: ['frontera', carteraId, anios],
    queryFn: () => portfolio.fronteraEficiente(carteraId as number, anios),
    enabled: carteraId !== null,
    retry: (failureCount, error) =>
      !FRONTERA_NO_RETRY_STATUSES.includes(getErrorStatus(error) ?? 0) && failureCount < 1,
  })
}

/**
 * `periodo: null` desactiva el fetch (ej. cuando el usuario eligió "Total",
 * que ya se cubre con useResumen). Solo se pide un periodo concreto cuando
 * el usuario lo selecciona explícitamente.
 */
export function useRentabilidad(carteraId: number | null, periodo: PeriodoRentabilidad | null) {
  return useQuery({
    queryKey: ['rentabilidad', carteraId, periodo],
    queryFn: () => portfolio.rentabilidad(carteraId as number, periodo as PeriodoRentabilidad),
    enabled: carteraId !== null && periodo !== null,
  })
}

/**
 * Evolución diaria (valor y rentabilidad TWR). A diferencia de
 * useRentabilidad, `periodo: null` sí pide datos: es "total" y se envía sin
 * `periodo`.
 */
export function useEvolucion(carteraId: number | null, periodo: PeriodoRentabilidad | null) {
  return useQuery({
    queryKey: ['evolucion', carteraId, periodo],
    queryFn: () => portfolio.evolucion(carteraId as number, periodo ?? undefined),
    enabled: carteraId !== null,
  })
}

// ── Movimientos ───────────────────────────────────────────────────────────────

export function useMovimientos(carteraId: number | null) {
  return useQuery({
    queryKey: ['movimientos', carteraId],
    queryFn: () => movimientos.listar(carteraId as number),
    enabled: carteraId !== null,
  })
}

export function useCrearMovimiento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: MovimientoCreate) => movimientos.crear(data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['movimientos', vars.cartera_id] })
      qc.invalidateQueries({ queryKey: ['resumen', vars.cartera_id] })
      qc.invalidateQueries({ queryKey: ['frontera', vars.cartera_id] })
      qc.invalidateQueries({ queryKey: ['evolucion', vars.cartera_id] })
    },
  })
}

export function useEliminarMovimiento(carteraId: number | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => movimientos.eliminar(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['movimientos', carteraId] })
      qc.invalidateQueries({ queryKey: ['resumen', carteraId] })
      qc.invalidateQueries({ queryKey: ['frontera', carteraId] })
      qc.invalidateQueries({ queryKey: ['evolucion', carteraId] })
    },
  })
}

// ── Instrumentos ──────────────────────────────────────────────────────────────

export function useAutodescubrir(isin: string) {
  return useQuery({
    queryKey: ['instrumento', isin],
    queryFn: () => instrumentos.autodescubrir(isin),
    enabled: isin.length >= 12,   // solo busca cuando el ISIN tiene longitud mínima
    staleTime: Infinity,           // el ISIN no cambia, no refetchear
  })
}

export function useActualizarInstrumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: InstrumentoUpdate }) =>
      instrumentos.actualizar(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resumen'] })
      qc.invalidateQueries({ queryKey: ['frontera'] })
      qc.invalidateQueries({ queryKey: ['evolucion'] })
    },
  })
}
