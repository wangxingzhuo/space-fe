import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  createChart,
  PriceScaleMode,
  type CandlestickData,
  type UTCTimestamp,
} from 'lightweight-charts';
import classes from './style.module.styl';
import { loadIndex } from '@/api';

export interface ClosePoint {
  time: number;
  c: number;
}

export function aggregateWeeklyCandles(data: ClosePoint[]): CandlestickData[] {
  const weeks = new Map<number, number[]>();
  const sorted = data
    .map(point => ({
      time: point.time > 1e12 ? Math.floor(point.time / 1000) : Math.floor(point.time),
      c: point.c,
    }))
    .filter(point => Number.isFinite(point.time) && Number.isFinite(point.c) && point.c > 0)
    .sort((a, b) => a.time - b.time);

  for (const point of sorted) {
    const date = new Date(point.time * 1000);
    const day = date.getUTCDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    date.setUTCDate(date.getUTCDate() + mondayOffset);
    date.setUTCHours(0, 0, 0, 0);
    const weekStart = Math.floor(date.getTime() / 1000);
    const closes = weeks.get(weekStart) || [];
    closes.push(point.c);
    weeks.set(weekStart, closes);
  }

  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, closes]) => ({
      time: time as UTCTimestamp,
      open: closes[0],
      high: Math.max(...closes),
      low: Math.min(...closes),
      close: closes[closes.length - 1],
    }));
}

async function loadData() {
  let ret: ClosePoint[] = [];
  try {
    const ret = await loadIndex();
  } catch (err) {
    console.error((err as Error).message);
  }
  return ret;
}

export default function KLineChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setCloseData] = useState<ClosePoint[]>([]);

  useEffect(() => {
    loadData().then(list => setCloseData(list));
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 360,
      localization: { locale: 'zh-CN' },
      rightPriceScale: { mode: PriceScaleMode.Logarithmic, borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true },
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
    });
    series.setData(aggregateWeeklyCandles(data));
    chart.timeScale().fitContent();

    const observer = new ResizeObserver(() => {
      if (containerRef.current) chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [data]);

  return (
    <section className={classes['contain']} aria-label="周K线">
      <h2>周K线</h2>
      {data.length === 0
        ? <div className={classes['empty']}>暂无收盘价数据</div>
        : <div ref={containerRef} className={classes['chart']} />}
    </section>
  );
}
