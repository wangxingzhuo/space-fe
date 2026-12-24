import { useEffect, useMemo, useRef, useState } from 'react';
import { IHoliday } from '@/entities';
import Modal from '@/components/modal';
import Button from '@watsonserve/ui/button';
import classes from './index.module.styl';
import IconTurn from '@/assets/icons/turn.svg';

interface IProps {
  holidays: IHoliday[];
  comingDivs: string[];
  onFrush: () => Promise<boolean>;
  onClose: () => void;
}

export default function Tips(props: IProps) {
  const { holidays: _holidays, comingDivs, onClose } = props;
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holidays = useMemo(() => _holidays.map(item => ({
    ...item,
    desc: item.desc.split('; ')
  })), [_holidays]);
  const dividends = useMemo(() => comingDivs.map(item => item.split('\t')), [comingDivs]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const handleRefresh = async () => {
    if (refreshing) return;

    setRefreshing(true);
    try {
      const refreshed = await props.onFrush();
      setToast(refreshed ? 'Dividends refreshed' : 'Failed to refresh dividends');
    } catch (err) {
      console.error(err);
      setToast('Failed to refresh dividends');
    } finally {
      setRefreshing(false);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(''), 3000);
    }
  };

  return (
    <Modal onClose={onClose}>
      <div className={classes['tips']}>
        <h4 className={classes['tips-category']}>Holidays</h4>
        {holidays.map(item => (
          <dl className={classes['tips-detail']} key={item.title}>
            <dt className={classes['tips-holiday']}>{item.title}</dt>
            {item.desc.map(desc => (<dd key={desc}>{desc}</dd>))}
          </dl>
        ))}

        <hr />

        <h4 className={classes['tips-category']}>
          Dividends
          <Button type="round" className={classes['btn-bell']} title="tip" disabled={refreshing} onClick={handleRefresh}>
            <IconTurn className={`${classes['tips-flush']} ${refreshing ? classes['loading'] : ''}`} />
          </Button>
        </h4>
        <table className={classes['tips-table']}>
          <thead>
            <tr>
              <th className={classes['tips-date']}>date</th>
              <th className={classes['tips-code']}>code</th>
              <th className={classes['tips-amount']}>amount</th>
            </tr>
          </thead>
          <tbody>
            {dividends.map((row, idx) => (
              <tr key={idx}>
                <td className={classes['tips-date']}>{row[0]}</td>
                <td className={classes['tips-code']}>{row[1]}</td>
                <td className={classes['tips-amount']}>{row[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {toast && <div className={classes['toast']} role="status" aria-live="polite">{toast}</div>}
    </Modal>
  );
}
