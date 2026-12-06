import { useMemo } from 'react';
import { IViewData } from '@/entities';
import { PanView, type ICate } from './pan-view';
import classes from './index.module.styl';

interface INamedRange {
  title: string;
  percent: number[];
}

interface ICategory { category: string; percent: number; }

interface IProps {
  holdings: IViewData[];
  categoryDict: Record<string, string>;
}

const pfTable = [
  { title: '>=10%', percent: [10, 100] },
  { title: '5-10%', percent: [5, 10] },
  { title: '<5%', percent: [0, 5] },
];

const gainTable = [
  { title: '>=50%', percent: [50, 200] },
  { title: '20-50%', percent: [20, 50] },
  { title: '<20%', percent: [0, 20] },
  { title: 'loss', percent: [-100, 0] },
];

const yieldTable = [
  { title: '>=5%', percent: [5, 100] },
  { title: '2-5%', percent: [2, 5] },
  { title: '<2%', percent: [0, 2] },
];

function collection(holdings: IViewData[], field: keyof IViewData, serial: INamedRange[]) {
  const pre: Record<string, ICategory> = {};

  for (const item of holdings) {
    const val = item[field] as number;
    const dst = serial.find(({ percent }) => {
      const [min, max] = percent;
      return min <= val && val < max;
    });

    const cate = dst!.title;
    const percent = +((pre[cate]?.percent ?? 0) + item.percent).toFixed(2);
    pre[cate] = { category: cate, percent };
  }

  return serial.map(item => pre[item.title]);
}

export default function Category(props: IProps) {
  const { holdings = [], categoryDict = {} } = props;

  const data = useMemo(() => Object.values(holdings?.reduce<Record<string, ICate>>((pre, item) => {
    const cate = categoryDict[item.nc] || 'another';
    const percent = +((pre[cate]?.percent ?? 0) + item.percent).toFixed(2);
    pre[cate] = { category: cate, percent };
    return pre;
  }, {})), [categoryDict, holdings]);

  const markets = useMemo(() => Object.values(holdings?.reduce<Record<string, ICate>>((pre, item) => {
    const cate = item.currency;
    const percent = +((pre[cate]?.percent ?? 0) + item.percent).toFixed(2);
    pre[cate] = { category: cate, percent };
    return pre;
  }, {})), [holdings]);

  const pf = useMemo(() => collection(holdings, 'percent', pfTable), [holdings]);
  const gain = useMemo(() => collection(holdings, 'gainRate', gainTable), [holdings]);
  const divYield = useMemo(() => collection(holdings, 'dividendYield', yieldTable), [holdings]);

  return (
    <div className={classes['pan-set']}>
      <PanView title="Category" data={data} sort />
      <PanView title="Markets" data={markets} sort step={2} />
      <PanView title="Portfolio" data={pf} offset={1} step={2} />
      <PanView title="Gain" data={gain} offset={2} step={2} />
      <PanView title="Dividend Yield" data={divYield} offset={0} step={3} />
    </div>
  )
}
