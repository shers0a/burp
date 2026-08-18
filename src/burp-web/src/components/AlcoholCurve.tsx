import { useId } from 'react'
import { formatClock } from '../metrics'
import type { AlcoholSample } from '../types'

/**
 * Alcoolemia de-a lungul serii. O singură serie, deci fără legendă — titlul cardului
 * o numește. Etichetăm direct doar cele două puncte care contează, vârful și „acum”;
 * restul valorilor se citesc din istoricul de dedesubt.
 */
export function AlcoholCurve({ curve, peakAt }: { curve: AlcoholSample[]; peakAt: string | null }) {
  const gradientId = useId()
  if (curve.length < 2) return null

  const W = 320
  const H = 104
  const padTop = 18
  const padBottom = 20
  const padX = 10

  const max = Math.max(...curve.map(p => p.grams))
  if (max <= 0) return null

  const x = (i: number) => padX + (i / (curve.length - 1)) * (W - padX * 2)
  const y = (g: number) => H - padBottom - (g / max) * (H - padTop - padBottom)

  const line = curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.grams).toFixed(1)}`).join(' ')
  const area = `${line} L${x(curve.length - 1).toFixed(1)},${H - padBottom} L${x(0).toFixed(1)},${H - padBottom} Z`

  const peakIndex = curve.reduce((best, p, i) => (p.grams > curve[best].grams ? i : best), 0)
  const lastIndex = curve.length - 1
  const last = curve[lastIndex]
  // Nu dublăm eticheta când vârful e chiar acum.
  const showPeak = peakIndex < lastIndex - 1 && curve[peakIndex].grams > last.grams * 1.15

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
        aria-label={`Alcool în sânge de-a lungul serii, maxim ${max.toFixed(1)} grame`}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--cat-current)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--cat-current)" stopOpacity="0" />
          </linearGradient>
        </defs>

        <line className="chart-axis" x1={padX} y1={H - padBottom} x2={W - padX} y2={H - padBottom} />
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} className="chart-line" />

        {showPeak && (
          <>
            <circle className="chart-dot dim" cx={x(peakIndex)} cy={y(curve[peakIndex].grams)} r="3.5" />
            <text className="chart-label" x={x(peakIndex)} y={y(curve[peakIndex].grams) - 8} textAnchor="middle">
              vârf {curve[peakIndex].grams.toFixed(0)} g
            </text>
          </>
        )}

        <circle className="chart-dot" cx={x(lastIndex)} cy={y(last.grams)} r="4" />
        <text
          className="chart-label strong"
          x={Math.min(x(lastIndex), W - padX)}
          y={Math.max(y(last.grams) - 9, 11)}
          textAnchor="end"
        >
          {last.grams.toFixed(1)} g acum
        </text>

        <text className="chart-tick" x={padX} y={H - 6}>{formatClock(curve[0].at)}</text>
        <text className="chart-tick" x={W - padX} y={H - 6} textAnchor="end">
          {formatClock(last.at)}
        </text>
      </svg>
      <figcaption className="hint tight">
        Alcool în sânge, de la prima consumație până acum
        {peakAt && ` · vârful a fost la ${formatClock(peakAt)}`}.
      </figcaption>
    </figure>
  )
}
