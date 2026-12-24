import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  LineSeries,
  PriceScaleMode,
  type CandlestickData,
  type LineData,
  type UTCTimestamp,
} from 'lightweight-charts';
import classes from './style.module.styl';
import { loadIndex } from '@/api';
import CandleDetail from './candle-detail';

export interface ClosePoint {
  time: number;
  c: number;
}

interface CandleDetails {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
  changePercent: number | null;
}

interface ExtremumLabel {
  value: number;
  x: number;
  y: number;
}

interface VisibleExtrema {
  high: ExtremumLabel;
  low: ExtremumLabel;
}

export type KLinePeriod = 'week' | 'month' | 'quarter' | 'year';

export function getPeriodStart(time: number, period: KLinePeriod): number {
  const date = new Date(time * 1000);
  date.setUTCHours(0, 0, 0, 0);

  if (period === 'week') {
    const day = date.getUTCDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    date.setUTCDate(date.getUTCDate() + mondayOffset);
  } else if (period === 'month') {
    date.setUTCDate(1);
  } else if (period === 'quarter') {
    date.setUTCMonth(Math.floor(date.getUTCMonth() / 3) * 3, 1);
  } else {
    date.setUTCMonth(0, 1);
  }

  return Math.floor(date.getTime() / 1000);
}

export function aggregateCandles(data: ClosePoint[], period: KLinePeriod): CandlestickData[] {
  const buckets = new Map<number, number[]>();
  const sorted = data
    .map(point => ({
      time: point.time > 1e12 ? Math.floor(point.time / 1000) : Math.floor(point.time),
      c: point.c,
    }))
    .filter(point => Number.isFinite(point.time) && Number.isFinite(point.c) && point.c > 0)
    .sort((a, b) => a.time - b.time);

  for (const point of sorted) {
    const periodStart = getPeriodStart(point.time, period);
    const closes = buckets.get(periodStart) || [];
    closes.push(point.c);
    buckets.set(periodStart, closes);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, closes]) => ({
      time: time as UTCTimestamp,
      open: closes[0],
      high: Math.max(...closes),
      low: Math.min(...closes),
      close: closes[closes.length - 1],
    }));
}

export function aggregateWeeklyCandles(data: ClosePoint[]): CandlestickData[] {
  return aggregateCandles(data, 'week');
}

export function calculateMovingAverage(candles: CandlestickData[], window: number): LineData[] {
  if (!Number.isInteger(window) || window <= 0) return [];

  return candles.flatMap((candle, index) => {
    if (index < window - 1) return [];

    const average = candles
      .slice(index - window + 1, index + 1)
      .reduce((sum, item) => sum + item.close, 0) / window;
    return [{ time: candle.time, value: average }];
  });
}

export function calculateBollingerBands(
  candles: CandlestickData[],
  window = 20,
  standardDeviations = 2
): { upper: LineData[]; lower: LineData[] } {
  if (!Number.isInteger(window) || window <= 0 || standardDeviations < 0) {
    return { upper: [], lower: [] };
  }

  const upper: LineData[] = [];
  const lower: LineData[] = [];
  for (let index = window - 1; index < candles.length; index += 1) {
    const closes = candles.slice(index - window + 1, index + 1).map(candle => candle.close);
    const average = closes.reduce((sum, close) => sum + close, 0) / window;
    const variance = closes.reduce((sum, close) => sum + (close - average) ** 2, 0) / window;
    const deviation = Math.sqrt(variance) * standardDeviations;
    const time = candles[index].time;
    upper.push({ time, value: average + deviation });
    lower.push({ time, value: average - deviation });
  }

  return { upper, lower };
}

async function loadData() {
  let ret: ClosePoint[] = [];
  try {
    const list = await loadIndex();
    ret = Array.isArray(list) ? list : [];
  } catch (err) {
    console.error((err as Error).message);
  }
  return ret;
}

export default function KLineChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setCloseData] = useState<ClosePoint[]>([]);
  const [period, setPeriod] = useState<KLinePeriod>('week');
  const [hoveredCandle, setHoveredCandle] = useState<CandleDetails | null>(null);
  const [detailsSide, setDetailsSide] = useState<'left' | 'right'>('right');
  const [visibleExtrema, setVisibleExtrema] = useState<VisibleExtrema | null>(null);
  const periodOptions: Array<{ value: KLinePeriod; label: string }> = [
    { value: 'week', label: '周' },
    { value: 'month', label: '月' },
    { value: 'quarter', label: '季度' },
    { value: 'year', label: '年' },
  ];
  const movingAverages = useMemo(() => [
    { window: 20, color: '#f5a623' },
    { window: 60, color: '#4a90e2' },
    ...(period === 'week' ? [{ window: 52, color: '#9b59b6' }] : []),
    ...(period === 'month' ? [{ window: 24, color: '#2ecc71' }] : []),
  ], [period]);
  const candles = useMemo(() => aggregateCandles(data, period), [data, period]);
  const movingAverageData = useMemo(
    () => movingAverages.map(average => ({
      ...average,
      data: calculateMovingAverage(candles, average.window),
    })),
    [candles, movingAverages]
  );
  const bollingerBands = useMemo(() => calculateBollingerBands(candles), [candles]);
  const periodLabel = periodOptions.find(option => option.value === period)?.label || '周';

  useEffect(() => {
    loadData().then(list => setCloseData(list));
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    setHoveredCandle(null);
    setVisibleExtrema(null);

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 480,
      localization: { locale: navigator.language },
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#ffffff',
      },
      rightPriceScale: { mode: PriceScaleMode.Logarithmic, borderVisible: false, textColor: '#ffffff' },
      timeScale: { borderVisible: false, timeVisible: true, textColor: '#ffffff' },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.06)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.06)' },
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderUpColor: '#26a69a',
      borderDownColor: '#ef5350',
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
      lastValueVisible: false,
    });
    series.setData(candles);
    const updateVisibleExtrema = (range: { from: number; to: number } | null) => {
      if (!range || candles.length === 0) {
        setVisibleExtrema(null);
        return;
      }

      const firstIndex = Math.max(0, Math.ceil(range.from));
      const lastIndex = Math.min(candles.length - 1, Math.floor(range.to));
      if (firstIndex > lastIndex) {
        setVisibleExtrema(null);
        return;
      }

      let highest = candles[firstIndex];
      let lowest = candles[firstIndex];
      for (let index = firstIndex; index <= lastIndex; index += 1) {
        if (candles[index].high > highest.high) highest = candles[index];
        if (candles[index].low < lowest.low) lowest = candles[index];
      }

      const highX = chart.timeScale().timeToCoordinate(highest.time);
      const highY = series.priceToCoordinate(highest.high);
      const lowX = chart.timeScale().timeToCoordinate(lowest.time);
      const lowY = series.priceToCoordinate(lowest.low);
      if (highX === null || highY === null || lowX === null || lowY === null) {
        setVisibleExtrema(null);
        return;
      }

      setVisibleExtrema({
        high: { value: highest.high, x: highX, y: highY },
        low: { value: lowest.low, x: lowX, y: lowY },
      });
    };
    const handleVisibleRangeChange = updateVisibleExtrema;
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleVisibleRangeChange);
    let applyingPanLimit = false;
    const panLimit = (range: { from: number; to: number } | null) => {
      if (!range || candles.length === 0 || applyingPanLimit) return;

      const barSpacing = chart.timeScale().options().barSpacing;
      if (!Number.isFinite(barSpacing) || barSpacing <= 0) return;

      const marginInBars = 40 / barSpacing;
      let limitedFrom = range.from;
      let limitedTo = range.to;
      if (limitedFrom < -marginInBars) {
        const shift = -marginInBars - limitedFrom;
        limitedFrom += shift;
        limitedTo += shift;
      }
      const rightLimit = candles.length - 1 + marginInBars;
      if (limitedTo > rightLimit) {
        const shift = limitedTo - rightLimit;
        limitedFrom -= shift;
        limitedTo -= shift;
      }
      if (limitedFrom !== range.from || limitedTo !== range.to) {
        applyingPanLimit = true;
        chart.timeScale().setVisibleLogicalRange({ from: limitedFrom, to: limitedTo });
        applyingPanLimit = false;
      }
    };
    const handlePanLimit = (range: { from: number; to: number } | null) => panLimit(range);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handlePanLimit);
    chart.subscribeCrosshairMove(param => {
      if (!param.point || !param.time || typeof param.time !== 'number') {
        setHoveredCandle(null);
        return;
      }

      const candle = param.seriesData.get(series);
      if (!candle || !('open' in candle)) {
        setHoveredCandle(null);
        return;
      }

      const candleIndex = candles.findIndex(item => item.time === param.time);
      const previousClose = candleIndex > 0 ? candles[candleIndex - 1].close : null;
      const chartWidth = containerRef.current?.clientWidth ?? 0;
      setDetailsSide(param.point.x < chartWidth / 2 ? 'right' : 'left');
      setHoveredCandle({
        time: param.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        changePercent: previousClose === null
          ? null
          : (candle.close / previousClose - 1) * 100,
      });
    });
    movingAverageData.forEach(({ window, color, data: averageData }) => {
      const averageSeries = chart.addSeries(LineSeries, {
        color,
        lineWidth: 1,
        // title: `MA${window}`,
        lastValueVisible: false,
        priceLineVisible: false,
      });
      averageSeries.setData(averageData);
    });
    [
      { color: '#e57373', data: bollingerBands.upper },
      { color: '#64b5f6', data: bollingerBands.lower },
    ].forEach(({ color, data: bandData }) => {
      const bandSeries = chart.addSeries(LineSeries, {
        color,
        lineWidth: 1,
        lastValueVisible: false,
        priceLineVisible: false,
      });
      bandSeries.setData(bandData);
    });
    chart.timeScale().fitContent();
    updateVisibleExtrema(chart.timeScale().getVisibleLogicalRange());
    panLimit(chart.timeScale().getVisibleLogicalRange());

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
        updateVisibleExtrema(chart.timeScale().getVisibleLogicalRange());
      }
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleVisibleRangeChange);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handlePanLimit);
      chart.remove();
    };
  }, [candles, movingAverageData, bollingerBands]);

  return (
    <section className={classes['contain']} aria-label={`${periodLabel}K线`}>
      <div className={classes['header']}>
        <h2>{periodLabel}K线</h2>
        <div className={classes['toolbar']}>
          <div className={classes['legend']} aria-label="均线和布林线">
            {movingAverages.map(({ window, color }) => (
              <span key={window} style={{ color }}>
                <i style={{ backgroundColor: color }} />
                MA{window} {movingAverageData
                  .find(average => average.window === window)
                  ?.data.at(-1)?.value.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) || '—'}
              </span>
            ))}
          </div>
          <div className={classes['periods']} aria-label="选择K线周期">
            {periodOptions.map(option => (
              <button
                key={option.value}
                type="button"
                className={period === option.value ? classes['active'] : undefined}
                aria-pressed={period === option.value}
                onClick={() => setPeriod(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {data.length === 0
        ? <div className={classes['empty']}>暂无收盘价数据</div>
        : (
          <div className={classes['chartWrap']}>
            <div ref={containerRef} className={classes['chart']} />
            {visibleExtrema && (
              <>
                <span
                  className={`${classes['extremumLabel']} ${classes['extremumHigh']}`}
                  style={{ left: visibleExtrema.high.x, top: visibleExtrema.high.y }}
                >
                  {visibleExtrema.high.value.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}
                </span>
                <span
                  className={`${classes['extremumLabel']} ${classes['extremumLow']}`}
                  style={{ left: visibleExtrema.low.x, top: visibleExtrema.low.y }}
                >
                  {visibleExtrema.low.value.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}
                </span>
              </>
            )}
            {hoveredCandle && (
              <CandleDetail detailsSide={detailsSide} candle={hoveredCandle} />
            )}
          </div>
        )}
    </section>
  );
}
