import { classify } from '@watsonserve/utils';
import classes from './style.module.styl';

interface ICandle {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    changePercent: number | null;
}

interface IProps {
  detailsSide: string;
  candle: ICandle;
}

export default function CandleDetail(props: any) {
  const { detailsSide, candle } = props;
  return (
    <div
      className={classify(classes['details'], classes[`details-${detailsSide}`])}
      aria-live="polite"
    >
      <strong>
      {new Intl.DateTimeFormat(navigator.language, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'UTC',
      }).format(candle.time * 1000)}
      </strong>
      <span>o: {candle.open.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}</span>
      <span>h: {candle.high.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}</span>
      <span>l: {candle.low.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}</span>
      <span>c: {candle.close.toLocaleString(navigator.language, { maximumFractionDigits: 2 })}</span>
      <span className={candle.changePercent === null
      ? undefined
      : candle.changePercent >= 0 ? classes['positive'] : classes['negative']}
      >
      涨跌幅：{candle.changePercent === null
        ? '—'
        : `${candle.changePercent >= 0 ? '+' : ''}${candle.changePercent.toFixed(2)}%`}
      </span>
    </div>
    )
}