import { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import { loadRecords } from '@/api';
import { EnMarket, EnTType, type ITade } from '@/entities';
import { viewRow } from '@/helpers/view-data';
import DataTable from '@/components/data-table';
import RecordFilters, { IFilterType } from '@/components/record-filters';
import classes from '@/components/data-table/index.module.styl';
import pageClasses from './index.module.styl';

const ROW_HEIGHT = 32;
const headerFileds = ['ttime', 'nc', 'cost', 'count', 'realise'];

function getQuarterRange(anchor: Date) {
  const quarterMonth = Math.floor(anchor.getUTCMonth() / 3) * 3;
  const start = Date.UTC(anchor.getUTCFullYear(), quarterMonth, 1);

  return {
    start: Math.floor(start / 1000),
    end: Math.floor(anchor.getTime() / 1000)
  };
}

enum EnLoadStat {
  ARMED = 'armed',
  LOADING = 'loading',
  DONE = 'done',
}

export default function Records() {
  const [records, setRecords] = useState<ITade[]>([]);
  const [conds, setConds] = useState<IFilterType>({ market: null, tradeType: null });
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadState = useRef({ quarter: new Date(), status: EnLoadStat.ARMED  });
  const data = useMemo(() => records.map(item => viewRow(classes, headerFileds, item)), [records]);

  const loadPage = useCallback(async (replace: boolean, query: IFilterType, recordCount: number, state = loadState.current) => {
    if (EnLoadStat.ARMED !== state.status) return;

    state.status = EnLoadStat.LOADING;

    try {
      while (loadState.current === state) {
        const { start, end } = getQuarterRange(state.quarter);
        const list = await loadRecords(start, end, query.market, query.tradeType);
        if (loadState.current !== state) return;

        state.quarter = new Date(start * 1000 - 1000);

        if (null === list) {
          state.status = EnLoadStat.DONE;
          return;
        }

        if (!list.length) continue;

        recordCount += list.length;
        setRecords(current => replace ? list : [...current, ...list]);

        const viewportHeight = scrollRef.current?.clientHeight || window.innerHeight;
        if (recordCount * ROW_HEIGHT >= viewportHeight) {
          state.status = EnLoadStat.ARMED;
          return;
        }
        replace = false;
      }
    } catch (error) {
      if (loadState.current === state && EnLoadStat.DONE !== state.status) {
        state.status = EnLoadStat.ARMED;
      }
      console.error(error);
    }
  }, []);

  const resetAndLoad = useCallback((query: IFilterType) => {
    setConds(query);
    const state = { quarter: new Date(), status: EnLoadStat.ARMED };
    loadState.current = state;
    setRecords([]);
    loadPage(true, query, 0, state);
  }, [loadPage]);

  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    const { clientHeight, scrollHeight, scrollTop } = event.currentTarget;
    const state = loadState.current;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;

    distanceToBottom < clientHeight * 0.2 && EnLoadStat.ARMED === state.status && loadPage(false, conds, records.length);
  }, [loadPage, conds, records.length]);


  useEffect(() => {
    const state = loadState.current;
    loadPage(true, conds, 0, state);

    return () => {
      if (loadState.current === state) loadState.current = { ...state };
    };
  }, []);

  return (
    <div className={pageClasses['records-page']}>
      <RecordFilters conds={conds} onChange={resetAndLoad} />
      <div className={pageClasses['scroll-wrapper']} ref={scrollRef} onScroll={handleScroll}>
        <DataTable headerFileds={headerFileds} viewData={data} />
      </div>
    </div>
  );
}
