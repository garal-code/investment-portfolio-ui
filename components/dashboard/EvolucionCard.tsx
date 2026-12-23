'use client'
import { useState } from 'react'
import {
  EvolucionValorChart,
  RentabilidadAcumuladaChart,
  RentabilidadDiariaChart,
} from '@/components/charts/EvolucionCarteraCharts'
import { Loading, EmptyState } from '@/components/ui/Loading'
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/SegmentedControl'
import { useEvolucion } from '@/hooks/useCartera'
import { usePreferences } from '@/lib/preferences'
import { getErrorStatus } from '@/lib/utils'
import { PERIODO_DESCRIPCION, type PeriodoSeleccionado } from './ValueBlock'

export type VistaEvolucion = 'valor' | 'acumulada' | 'diaria'

const VISTA_OPTIONS: SegmentedControlOption<VistaEvolucion>[] = [
  { value: 'valor', label: 'Valor' },
  { value: 'acumulada', label: 'Rentabilidad acumulada' },
  { value: 'diaria', label: 'Rentabilidad diaria' },
]

const MENSAJE_PROVEEDOR_CAIDO = 'El proveedor de precios no está disponible. Prueba de nuevo en unos minutos.'
const MENSAJE_ERROR = 'No se ha podido cargar la evolución de tu cartera.'

interface EvolucionCardProps {
  carteraId: number | null
  periodo: PeriodoSeleccionado
}

// Daily value and TWR return of the cartera for the dashboard's period, one
// chart at a time ("Valor" by default). 'total' is requested without periodo.
export function EvolucionCard({ carteraId, periodo }: EvolucionCardProps) {
  const [vista, setVista] = useState<VistaEvolucion>('valor')
  const { privacy } = usePreferences()
  const { data: evolucion, isLoading, isError, error } = useEvolucion(carteraId, periodo === 'total' ? null : periodo)

  function renderContenido() {
    if (isLoading) return <Loading text="Cargando evolución..." />
    if (isError) return <EmptyState text={getErrorStatus(error) === 503 ? MENSAJE_PROVEEDOR_CAIDO : MENSAJE_ERROR} />
    if (!evolucion || evolucion.puntos.length === 0) {
      return <EmptyState text="Todavía no hay datos para dibujar la evolución de tu cartera." />
    }
    if (vista === 'acumulada') return <RentabilidadAcumuladaChart puntos={evolucion.puntos} />
    if (vista === 'diaria') return <RentabilidadDiariaChart puntos={evolucion.puntos} />
    return <EvolucionValorChart puntos={evolucion.puntos} ocultarImportes={privacy} />
  }

  const tickersSinDato = evolucion?.tickers_sin_dato ?? []

  return (
    <section
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 14,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <h2 className="font-serif" style={{ fontSize: 20, fontWeight: 700 }}>
            Evolución
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-muted)' }}>{PERIODO_DESCRIPCION[periodo]}</p>
        </div>
        <SegmentedControl options={VISTA_OPTIONS} value={vista} onChange={setVista} aria-label="Vista de la evolución" />
      </div>

      {renderContenido()}

      {tickersSinDato.length > 0 && (
        <p className="font-lora italic" style={{ fontSize: 12, color: 'var(--color-muted)' }}>
          {`Sin datos de precio para ${tickersSinDato.join(', ')}: no cuentan en la evolución.`}
        </p>
      )}
    </section>
  )
}
