import React, { useSyncExternalStore } from 'react';
import { Wallet, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getDriverAdvanceVersion,
  listDriverAdvances,
  subscribeDriverAdvances,
} from '../data/driverAdvances';

const formatMoney = (value: number) => `${value.toLocaleString('vi-VN')} đ`;

/** Chỉ hiện khi bấm nút ở bảng Demo */
const showListeners = new Set<() => void>();
export function showAdvanceArrivalNotice() {
  showListeners.forEach((listener) => listener());
}

const AdvanceArrivalNotice: React.FC = () => {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  useSyncExternalStore(subscribeDriverAdvances, getDriverAdvanceVersion);
  const item = listDriverAdvances().find((row) => row.status === 'pending');
  const [pushOpen, setPushOpen] = React.useState(false);
  const [popupOpen, setPopupOpen] = React.useState(false);

  React.useEffect(() => {
    const open = () => {
      setPushOpen(true);
      setPopupOpen(true);
    };
    showListeners.add(open);
    return () => {
      showListeners.delete(open);
    };
  }, []);

  if (!isLoggedIn || !item || (!pushOpen && !popupOpen)) return null;

  const summary = `${item.orderId} · Số yêu cầu ${formatMoney(item.requestedAmount)}`;

  const openDetail = () => {
    setPushOpen(false);
    setPopupOpen(false);
    navigate(`/advances/${item.id}`);
  };

  return (
    <>
      {pushOpen && (
        <div className="drv-push" role="status">
          <button type="button" className="drv-push__open" onClick={openDetail}>
            <span className="drv-push__icon" aria-hidden>
              <Wallet size={18} strokeWidth={2.25} />
            </span>
            <span className="drv-push__copy">
              <span className="drv-push__top">
                <span className="drv-push__app">VETC Cứu hộ</span>
                <span className="drv-push__time">bây giờ</span>
              </span>
              <strong className="drv-push__title">Yêu cầu ứng tiền mới</strong>
              <span className="drv-push__body">
                {item.orderId} · {item.plate}
              </span>
              <span className="drv-push__foot">
                <span className="drv-push__from">{item.requestedBy}</span>
                <span className="drv-push__amount">{formatMoney(item.requestedAmount)}</span>
              </span>
            </span>
          </button>
          <button
            type="button"
            className="drv-push__close"
            aria-label="Đóng thông báo đẩy"
            onClick={() => setPushOpen(false)}
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        </div>
      )}
      {popupOpen && (
        <div
          className="drv-advance-popup"
          role="dialog"
          aria-modal
          aria-labelledby="advance-popup-title"
          onClick={() => setPopupOpen(false)}
        >
          <div className="drv-advance-popup__card" onClick={(event) => event.stopPropagation()}>
            <p className="drv-advance-popup__kicker">Thông báo</p>
            <h2 id="advance-popup-title">Có yêu cầu ứng tiền mới</h2>
            <p className="drv-advance-popup__summary">{summary}</p>
            <p className="drv-advance-popup__meta">
              {item.plate} · {item.requestedBy}
            </p>
            <p className="drv-advance-popup__hint">Đã thêm vào mục Thông báo.</p>
            <div className="drv-advance-popup__actions">
              <button type="button" className="drv-advance-popup__later" onClick={() => setPopupOpen(false)}>
                Để sau
              </button>
              <button type="button" className="drv-advance-popup__open" onClick={openDetail}>
                Xem yêu cầu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdvanceArrivalNotice;
