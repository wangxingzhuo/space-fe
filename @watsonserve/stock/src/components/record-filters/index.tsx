import { useCallback } from 'react';
import Selector from '@watsonserve/ui/selector';
import { type INameTitle } from '@watsonserve/ui/types';
import { EnMarket, EnTType } from '@/entities';
import classes from './index.module.styl';

export interface IFilterType {
  market: EnMarket | null;
  tradeType: EnTType | null;
};

const marketOptions: INameTitle<EnMarket | null>[] = [
  { name: null, title: 'All' },
  { name: EnMarket.US, title: 'US' },
  { name: EnMarket.SG, title: 'SG' },
  { name: EnMarket.HK, title: 'HK' }
];

const tradeTypeOptions: INameTitle<EnTType | null>[] = [
  { name: null, title: 'All' },
  { name: EnTType.BUY, title: 'BUY' },
  { name: EnTType.SELL, title: 'SELL' },
  { name: EnTType.XD, title: 'XD' },
  { name: EnTType.XR, title: 'XR' }
];

interface IProps {
  conds: IFilterType;
  onChange: (target: IFilterType) => void;
}

export default function RecordFilters({ conds, onChange }: IProps) {
  const handleMarketChange = useCallback((market: EnMarket) => {
    onChange?.({ market, tradeType: conds.tradeType });
  }, [conds, onChange]);

  const handleTradeTypeChange = useCallback((tradeType: EnTType) => {
    onChange?.({ market: conds.market, tradeType });
  }, [conds, onChange]);

  return (
    <div className={classes.filters}>
      <div className={classes.filter}>
        <span>Market</span>
        <Selector className={classes.selector} value={conds.market} options={marketOptions} onInput={handleMarketChange} />
      </div>
      <div className={classes.filter}>
        <span>Transaction type</span>
        <Selector className={classes.selector} value={conds.tradeType} options={tradeTypeOptions} onInput={handleTradeTypeChange} />
      </div>
    </div>
  );
}
