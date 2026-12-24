import { EnMarket, EnTType, HandleStock, IRedirect, IHandleStock, IUsr, ITade, IROR, ICalendar, IFiscalYearPeriod, ISummary } from '@/entities';
import { Method, request } from '@watsonserve/connector';

export async function loadUsr() {
  try {
    const { data: body } = await request({
      api: `${globalThis.location?.origin || ''}/api/usr`
    });

    const { location: redirect, ...usr } = (body as { data: Partial<IUsr> & Partial<IRedirect> }).data;

    if (redirect) {
      location.replace(redirect);
      return null;
    }

    return usr as IUsr;
  } catch (err) {
    console.error((err as Error).message);
  }
  return null;
}

interface IHandle {
  stocks: IHandleStock[];
  fxs: Record<string, number>;
}

interface IIndexData {
  time: number;
  c: number;
}

export async function loadIndex() {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/index`
  });
  return (body as Record<string, IIndexData[]>).data;
}

export async function loadHoldings() {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/holdings`
  });

  const { stocks: _stocks, fxs = {} } = (body as Record<string, IHandle>).data;

  let totalUSDAsset = 0;
  let totalUSDCost = 0;
  const stocks: HandleStock[] = [];

  for (const _st of _stocks) {
    const st = new HandleStock(_st, fxs?.[_st.currency] || 1);
    stocks.push(st);
    const { usdMarketValue, usdCost } = st;
    totalUSDAsset += usdMarketValue;
    totalUSDCost += usdCost;
  }

  return { stocks, fxs, totalUSDAsset, totalUSDCost };
}

export async function recordAtrade(payload: ITade): Promise<void> {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/record`,
    method: Method.PUT,
    data: payload,
    mode: 'same-origin',
    credentials: 'include'
  });

  const { status, msg } = body as Record<string, any>;
  return 200 === status ? undefined : Promise.reject(new Error(msg));
}

export interface ISummaryResp {
  unrealised: number;
  realised: number;
  all_dividend: number;
  twrr: number;
  srr: number;
  twrr_for_year: number;
  srr_for_year: number;
  mwrr_for_year: number;
}

export async function loadRR(currency: string, start: number, end: number) {
  const { status, statusText, data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/summary?currency=${currency}&start=${start}&end=${end}`
  });

  const { msg, data } = (body || {}) as { msg: string; data: ISummaryResp };
  if (200 !== status || !body || !data)
    return Promise.reject(new Error(msg || statusText || 'No data received'));

  const {
    unrealised: unrealised,
    realised: realised,
    all_dividend: allDividend,
    twrr: twrr,
    srr: srr,
    twrr_for_year: twrrForYear,
    srr_for_year: srrForYear,
    mwrr_for_year: mwrrForYear,
  } = data;

  return { unrealised, realised, allDividend, twrr, srr, twrrForYear, srrForYear, mwrrForYear } as ISummary;
}

export async function loadRecords(
  start: number,
  end: number,
  market: EnMarket | null = null,
  tradeType: EnTType | null = null
): Promise<ITade[] | null> {
  const { status: responseStatus, statusText, data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/record`,
    method: Method.GET,
    data: {
      start,
      end,
      ...(null !== market ? { market } : {}),
      ...(null !== tradeType ? { ttype: tradeType } : {})
    }
  });

  if (204 === responseStatus) return null;

  const { status, msg, data } = body as Record<string, any>;
  const { list, has_more: hasMore } = data;
  if (200 !== responseStatus || 200 !== status || !Array.isArray(list)) {
    return Promise.reject(new Error(msg || statusText || 'No data received'));
  }
  return list.length || hasMore ? list : null;
}

export async function loadCalendar() {
  const { data: list } = await request({ api: `${globalThis.location?.origin || ''}/api/calendar` });

  const markets: Record<string, ICalendar[]> = {};

  for (const item of list as ICalendar[]) {
    const { market, title, start, end } = item;

    const subList = markets[market] || [];
    markets[market] = subList;
    const afterOne = subList[0];

    // concat two holidays by weekend
    if (6 === new Date(end * 1000).getUTCDay() && afterOne && end + (86400000 << 1) === afterOne.start) {
      afterOne.start = start;
      afterOne.title = `${title} & ${afterOne.title}`;
      continue;
    }
    subList.unshift({ market, title, start, end });
  }

  return Object.values(markets).flat().sort((a, b) => b.start - a.start);
}

export async function loadFiscalYearOptions() {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/fiscal-year-options`
  });
  return body as IFiscalYearPeriod[];
}

export async function loadFiscalYear() {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/fiscal-year`
  });
  return (body as { data: string }).data;
}

export async function saveFiscalYear(period: string): Promise<void> {
  const { data: body } = await request({
    api: `${globalThis.location?.origin || ''}/api/fiscal-year`,
    method: Method.POST,
    data: { period },
    mode: 'same-origin',
    credentials: 'include'
  });

  const { status, msg } = body as Record<string, any>;
  return 200 === status ? undefined : Promise.reject(new Error(msg));
}

export async function frushDividend() {
  const resp = await request({
    api: `${globalThis.location?.origin || ''}/api/frush-dividend`
  });
  return resp.ok;
}
