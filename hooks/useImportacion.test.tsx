import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/test/mocks/server'
import { useConfirmarImportacion } from './useImportacion'

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, wrapper }
}

describe('useConfirmarImportacion', () => {
  it('invalidates the rentabilidad and the evolución of the cartera', async () => {
    server.use(
      http.post('/api/v1/carteras/:id/importaciones', () => HttpResponse.json({ importados: 1 }, { status: 201 })),
    )
    const { queryClient, wrapper } = setup()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useConfirmarImportacion(5), { wrapper })

    await act(() => result.current.mutateAsync({ contenido: 'csv', plantillaId: 1, huella: 'abc' }))

    expect(spy).toHaveBeenCalledWith({ queryKey: ['rentabilidad', 5] })
    expect(spy).toHaveBeenCalledWith({ queryKey: ['evolucion', 5] })
  })
})
