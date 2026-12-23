import type { EvolucionCartera } from '@/types'

// Daily evolution following the S6 worked example: base point at 1,700 €, a
// day with a +322 € net flow closing at 2,018 € (TWR −0.24 %), then a +2 %
// day. Cumulative return: 0.9976 × 1.02 − 1 = +1.76 %.
export const evolucionCarteraFixture: EvolucionCartera = {
  cartera_id: 1,
  periodo: 'ytd',
  fecha_inicio: '2026-01-02',
  fecha_fin: '2026-01-06',
  puntos: [
    { fecha: '2026-01-02', valor_eur: 1700, flujo_neto_eur: 0, rentabilidad_diaria_pct: 0, rentabilidad_acumulada_pct: 0 },
    { fecha: '2026-01-05', valor_eur: 2018, flujo_neto_eur: 322, rentabilidad_diaria_pct: -0.24, rentabilidad_acumulada_pct: -0.24 },
    { fecha: '2026-01-06', valor_eur: 2058.36, flujo_neto_eur: 0, rentabilidad_diaria_pct: 2, rentabilidad_acumulada_pct: 1.76 },
  ],
  tickers_sin_dato: [],
}
