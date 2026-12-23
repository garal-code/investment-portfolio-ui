import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/test/mocks/server'
import { evolucionCarteraFixture } from '@/test/mocks/fixtures/evolucionCartera'
import { PreferencesProvider } from '@/lib/preferences'
import { EvolucionCard } from './EvolucionCard'
import type { PeriodoSeleccionado } from './ValueBlock'
import type { EvolucionCartera } from '@/types'

const STORAGE_KEY = 'garal.preferences.v1'
const COLOR_GANANCIA = '#2D6A5A'
const COLOR_PERDIDA = '#8a3a6a'

// jsdom has no layout, so ResponsiveContainer measures 0x0 and recharts draws
// nothing. Give the chart a fixed size so axes, lines and bars exist.
vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) =>
      isValidElement(children)
        ? cloneElement(children as ReactElement<{ width: number; height: number }>, { width: 600, height: 300 })
        : null,
  }
})

function respondWithEvolucion(body: Partial<EvolucionCartera>, status = 200) {
  const requestedUrls: URL[] = []
  server.use(
    http.get('/api/v1/carteras/:id/evolucion', ({ request }) => {
      requestedUrls.push(new URL(request.url))
      return HttpResponse.json(status === 200 ? { ...evolucionCarteraFixture, ...body } : body, { status })
    }),
  )
  return requestedUrls
}

function renderCard(periodo: PeriodoSeleccionado = 'ytd') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <EvolucionCard carteraId={1} periodo={periodo} />
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

const valorChartName = 'Gráfico de la evolución diaria del valor de la cartera'
const acumuladaChartName = 'Gráfico de la rentabilidad acumulada de la cartera'
const diariaChartName = 'Gráfico de la rentabilidad diaria de la cartera'

describe('EvolucionCard — request', () => {
  it('asks for the dashboard periodo', async () => {
    const requestedUrls = respondWithEvolucion({})
    renderCard('6m')

    await screen.findByRole('img', { name: valorChartName })
    expect(requestedUrls[0].pathname).toBe('/api/v1/carteras/1/evolucion')
    expect(requestedUrls[0].searchParams.get('periodo')).toBe('6m')
  })

  it('sends no periodo when the dashboard shows "total"', async () => {
    const requestedUrls = respondWithEvolucion({ periodo: null })
    renderCard('total')

    await screen.findByRole('img', { name: valorChartName })
    expect(requestedUrls[0].searchParams.has('periodo')).toBe(false)
  })
})

describe('EvolucionCard — views', () => {
  it('is titled "Evolución", shows a loading state and then the "Valor" view by default', async () => {
    renderCard()

    expect(screen.getByRole('heading', { name: 'Evolución' })).toBeInTheDocument()
    expect(screen.getByText('Cargando evolución...')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: valorChartName })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Valor' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('en lo que va de año')).toBeInTheDocument()
  })

  it('switches between one chart at a time with the toggle', async () => {
    const { container } = renderCard()
    await screen.findByRole('img', { name: valorChartName })
    expect(container.querySelectorAll('.recharts-line')).toHaveLength(1)

    fireEvent.click(screen.getByRole('tab', { name: 'Rentabilidad acumulada' }))
    expect(screen.getByRole('tab', { name: 'Rentabilidad acumulada' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('img', { name: acumuladaChartName })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: valorChartName })).not.toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-line')).toHaveLength(1)

    fireEvent.click(screen.getByRole('tab', { name: 'Rentabilidad diaria' }))
    expect(screen.getByRole('img', { name: diariaChartName })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: acumuladaChartName })).not.toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-line')).toHaveLength(0)
    expect(container.querySelectorAll('.recharts-bar')).toHaveLength(1)
  })

  it('colours daily bars by sign: gain for ≥ 0, plum for < 0', async () => {
    const { container } = renderCard()
    await screen.findByRole('img', { name: valorChartName })

    fireEvent.click(screen.getByRole('tab', { name: 'Rentabilidad diaria' }))

    const barFills = Array.from(container.querySelectorAll('.recharts-bar-rectangle path')).map(bar =>
      bar.getAttribute('fill'),
    )
    // Fixture: 0 (base point, zero height), −0.24, +2
    expect(barFills.slice(-2)).toEqual([COLOR_PERDIDA, COLOR_GANANCIA])
    expect(barFills.every(fill => fill === COLOR_PERDIDA || fill === COLOR_GANANCIA)).toBe(true)
  })

  it('formats the value axis in euros and the return axes as percentages', async () => {
    const { container } = renderCard()
    await screen.findByRole('img', { name: valorChartName })
    const tickTexts = () => Array.from(container.querySelectorAll('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')).map(t => t.textContent)

    expect(tickTexts().length).toBeGreaterThan(0)
    expect(tickTexts().every(text => /\d\s€$/.test(text ?? ''))).toBe(true)

    fireEvent.click(screen.getByRole('tab', { name: 'Rentabilidad acumulada' }))
    expect(tickTexts().every(text => /\d\s%$/.test(text ?? ''))).toBe(true)
  })
})

describe('EvolucionCard — privacy mode', () => {
  it('masks money amounts but not the percentages', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ privacy: true }))
    const { container } = renderCard()
    await screen.findByRole('img', { name: valorChartName })
    const tickTexts = () => Array.from(container.querySelectorAll('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')).map(t => t.textContent)

    await waitFor(() => expect(tickTexts().length).toBeGreaterThan(0))
    await waitFor(() => expect(tickTexts().every(text => text === '••••• €')).toBe(true))
    expect(container.textContent).not.toMatch(/\d\s€/)

    fireEvent.click(screen.getByRole('tab', { name: 'Rentabilidad acumulada' }))
    expect(tickTexts().every(text => /\d\s%$/.test(text ?? ''))).toBe(true)
  })
})

describe('EvolucionCard — states', () => {
  it('shows an empty state when there are no points', async () => {
    respondWithEvolucion({ puntos: [] })
    renderCard()

    expect(await screen.findByText('Todavía no hay datos para dibujar la evolución de tu cartera.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('shows an error state when the request fails', async () => {
    respondWithEvolucion({ detail: 'boom' } as never, 500)
    renderCard()

    expect(await screen.findByText('No se ha podido cargar la evolución de tu cartera.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('explains a price provider outage (503)', async () => {
    respondWithEvolucion({ detail: 'yfinance caído' } as never, 503)
    renderCard()

    expect(
      await screen.findByText('El proveedor de precios no está disponible. Prueba de nuevo en unos minutos.'),
    ).toBeInTheDocument()
  })

  it('names the tickers without data in a short note', async () => {
    respondWithEvolucion({ tickers_sin_dato: ['MSFT', 'IE00B4L5Y983'] })
    renderCard()

    expect(
      await screen.findByText('Sin datos de precio para MSFT, IE00B4L5Y983: no cuentan en la evolución.'),
    ).toBeInTheDocument()
  })

  it('shows no note when every ticker has data', async () => {
    renderCard()

    await screen.findByRole('img', { name: valorChartName })
    expect(screen.queryByText(/Sin datos de precio/)).not.toBeInTheDocument()
  })
})
