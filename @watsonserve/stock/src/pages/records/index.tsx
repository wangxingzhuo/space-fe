import { useCallback, useEffect, useRef, useState } from 'react';
import { loadRecords } from '@/api';
import { EnMarket, EnTType, type ITade } from '@/entities';
import { viewRow } from '@/helpers/view-data';
import DataTable from '@/components/data-table';
import RecordFilters from '@/components/record-filters';
import classes from '@/components/data-table/index.module.styl';
import pageClasses from './index.module.styl';

const ROW_HEIGHT = 32;

function getQuarterRange(anchor: Date) {
  const quarterMonth = Math.floor(anchor.getUTCMonth() / 3) * 3;
  const start = Date.UTC(anchor.getUTCFullYear(), quarterMonth, 1);

  return {
    start: Math.floor(start / 1000),
    end: Math.floor(anchor.getTime() / 1000)
  };
}

export default function Records() {
  const headerFileds = ['ttime', 'nc', 'cost', 'count', 'realise'];
  const [records, setRecords] = useState<ITade[]>([]);
  const [market, setMarket] = useState<EnMarket | null>(null);
  const [tradeType, setTradeType] = useState<EnTType | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadState = useRef({
    quarter: new Date(),
    status: 'armed' as 'armed' | 'loading' | 'done'
  });

  const loadPage = useCallback(async (
    replace: boolean,
    queryMarket: EnMarket | null,
    queryTradeType: EnTType | null,
    recordCount: number,
    state = loadState.current
  ) => {
    if ('loading' === state.status || 'done' === state.status) return;

    state.status = 'loading';

    try {
      while (loadState.current === state) {
        const { start, end } = getQuarterRange(state.quarter);
        const list = await loadRecords(start, end, queryMarket, queryTradeType);
        if (loadState.current !== state) return;
        state.quarter = new Date(start * 1000 - 1000);

        if (null === list) {
          state.status = 'done';
          return;
        }

        if (list.length) {
          recordCount += list.length;
          setRecords(current => replace ? list : [...current, ...list]);

          const viewportHeight = scrollRef.current?.clientHeight || window.innerHeight;
          if (recordCount * ROW_HEIGHT >= viewportHeight) {
            state.status = 'armed';
            return;
          }
          replace = false;
        }
      }
    } catch (error) {
      if (loadState.current === state && 'done' !== state.status) {
        state.status = 'armed';
      }
      console.error(error);
    }
  }, []);

  const resetAndLoad = useCallback((
    queryMarket: EnMarket | null,
    queryTradeType: EnTType | null
  ) => {
    const state = {
      quarter: new Date(),
      status: 'armed' as 'armed' | 'loading' | 'done'
    };
    loadState.current = state;
    setRecords([]);
    void loadPage(true, queryMarket, queryTradeType, 0, state);
  }, [loadPage]);

  useEffect(() => {
    const state = loadState.current;
    void loadPage(true, market, tradeType, 0, state);

    return () => {
      if (loadState.current === state) loadState.current = { ...state };
    };
  }, []);

  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const { clientHeight, scrollHeight, scrollTop } = event.currentTarget;
    const state = loadState.current;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    if (distanceToBottom > clientHeight * 0.2) {
      if ('loading' !== state.status && 'done' !== state.status) state.status = 'armed';
      return;
    }

    if ('armed' === state.status) {
      void loadPage(false, market, tradeType, records.length);
    }
  }, [loadPage, market, records.length, tradeType]);

  const handleMarketChange = useCallback((nextMarket: EnMarket | null) => {
    setMarket(nextMarket);
    resetAndLoad(nextMarket, tradeType);
  }, [resetAndLoad, tradeType]);

  const handleTradeTypeChange = useCallback((nextTradeType: EnTType | null) => {
    setTradeType(nextTradeType);
    resetAndLoad(market, nextTradeType);
  }, [market, resetAndLoad]);

  const data = records.map(item => viewRow(classes, headerFileds, item));

  return (
    <div className={pageClasses['records-page']}>
      <RecordFilters
        market={market}
        tradeType={tradeType}
        onMarketChange={handleMarketChange}
        onTradeTypeChange={handleTradeTypeChange}
      />
      <div className={pageClasses['scroll-wrapper']} ref={scrollRef} onScroll={handleScroll}>
        <DataTable headerFileds={headerFileds} viewData={data} />
      </div>
    </div>
  );
}
