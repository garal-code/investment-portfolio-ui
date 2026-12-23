'use client'
import type { ReactElement, ReactNode } from 'react'
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, Rectangle, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
  type BarShapeProps,
} from 'recharts'
import { INITIAL_DIMENSION } from './initialDimension'
import { computeColorPorSigno, COLOR_GANANCIA } from '@/components/dashboard/ValueBlock'
import { formatEur, formatFecha, formatNum, formatPct, maskAmount } from '@/lib/utils'
import type { PuntoEvolucion } from '@/types'

const axisTick = { fill: '#a09080', fontSize: 11 }
const CHART_MARGIN = { top: 8, right: 16, bottom: 8, left: 8 }

// "2026-01-05" → "5 ene", parsed by hand like formatFecha so the date never
// shifts to the previous day in UTC+X zones.
function formatFechaCorta(fecha: string): string {
  const [year, month, day] = fecha.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

// `*_pct` values are already percentages (-0.24 means -0.24 %).
const formatAxisPct = (porcentaje: number) => `${formatNum(porcentaje, 1)} %`

interface EvolucionTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: PuntoEvolucion }>
  etiqueta: string
  renderValor: (punto: PuntoEvolucion) => ReactNode
}

export function EvolucionTooltip({ active, payload, etiqueta, renderValor }: EvolucionTooltipProps) {
  const punto = payload?.[0]?.payload
  if (!active || !punto) return null
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #ece7e1',
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,.06)',
        padding: '8px 12px',
        fontSize: 12,
      }}
    >
      <p style={{ color: '#a09080', marginBottom: 4 }}>{formatFecha(punto.fecha)}</p>
      <p style={{ color: '#221e1a' }}>
        {etiqueta}: <span style={{ fontWeight: 700 }}>{renderValor(punto)}</span>
      </p>
    </div>
  )
}

function ChartFrame({ ariaLabel, children }: { ariaLabel: string; children: ReactElement }) {
  return (
    <div className="h-[220px] md:h-[280px]" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={INITIAL_DIMENSION}>
        {children}
      </ResponsiveContainer>
    </div>
  )
}

function renderFechaAxis() {
  return (
    <XAxis
      dataKey="fecha"
      tickFormatter={formatFechaCorta}
      tick={axisTick}
      stroke="#ece7e1"
      minTickGap={24}
    />
  )
}

interface EvolucionChartProps {
  puntos: PuntoEvolucion[]
}

interface EvolucionValorChartProps extends EvolucionChartProps {
  // Privacy mode: axis and tooltip amounts are masked, as in ValueBlock.
  ocultarImportes: boolean
}

// "Valor" view: one line with the portfolio value per day.
export function EvolucionValorChart({ puntos, ocultarImportes }: EvolucionValorChartProps) {
  const renderImporte = (importe: number) => (ocultarImportes ? maskAmount('EUR') : formatEur(importe, 0))
  return (
    <ChartFrame ariaLabel="Gráfico de la evolución diaria del valor de la cartera">
      <LineChart data={puntos} margin={CHART_MARGIN}>
        <CartesianGrid stroke="#f5f0eb" vertical={false} />
        {renderFechaAxis()}
        <YAxis domain={['auto', 'auto']} tickFormatter={renderImporte} tick={axisTick} stroke="#ece7e1" width={80} />
        <Tooltip
          content={props => (
            <EvolucionTooltip
              active={props.active}
              payload={props.payload}
              etiqueta="Valor"
              renderValor={punto => (ocultarImportes ? maskAmount('EUR') : formatEur(punto.valor_eur))}
            />
          )}
        />
        <Line
          type="monotone"
          dataKey="valor_eur"
          name="Valor"
          stroke={COLOR_GANANCIA}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartFrame>
  )
}

// "Rentabilidad acumulada" view: one line with the cumulative TWR in %.
export function RentabilidadAcumuladaChart({ puntos }: EvolucionChartProps) {
  return (
    <ChartFrame ariaLabel="Gráfico de la rentabilidad acumulada de la cartera">
      <LineChart data={puntos} margin={CHART_MARGIN}>
        <CartesianGrid stroke="#f5f0eb" vertical={false} />
        {renderFechaAxis()}
        <YAxis domain={['auto', 'auto']} tickFormatter={formatAxisPct} tick={axisTick} stroke="#ece7e1" width={64} />
        <ReferenceLine y={0} stroke="#d8cfc4" />
        <Tooltip
          content={props => (
            <EvolucionTooltip
              active={props.active}
              payload={props.payload}
              etiqueta="Rentabilidad acumulada"
              renderValor={punto => formatPct(punto.rentabilidad_acumulada_pct)}
            />
          )}
        />
        <Line
          type="monotone"
          dataKey="rentabilidad_acumulada_pct"
          name="Rentabilidad acumulada"
          stroke={COLOR_GANANCIA}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartFrame>
  )
}

function RentabilidadDiariaBar(props: BarShapeProps) {
  const punto = props.payload as PuntoEvolucion
  return <Rectangle {...props} fill={computeColorPorSigno(punto.rentabilidad_diaria_pct)} />
}

// "Rentabilidad diaria" view: one bar per day, gain colour for ≥ 0 and plum for < 0.
export function RentabilidadDiariaChart({ puntos }: EvolucionChartProps) {
  return (
    <ChartFrame ariaLabel="Gráfico de la rentabilidad diaria de la cartera">
      <BarChart data={puntos} margin={CHART_MARGIN}>
        <CartesianGrid stroke="#f5f0eb" vertical={false} />
        {renderFechaAxis()}
        <YAxis tickFormatter={formatAxisPct} tick={axisTick} stroke="#ece7e1" width={64} />
        <ReferenceLine y={0} stroke="#d8cfc4" />
        <Tooltip
          cursor={{ fill: '#f5f0eb' }}
          content={props => (
            <EvolucionTooltip
              active={props.active}
              payload={props.payload}
              etiqueta="Rentabilidad diaria"
              renderValor={punto => formatPct(punto.rentabilidad_diaria_pct)}
            />
          )}
        />
        <Bar
          dataKey="rentabilidad_diaria_pct"
          name="Rentabilidad diaria"
          shape={RentabilidadDiariaBar}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartFrame>
  )
}
