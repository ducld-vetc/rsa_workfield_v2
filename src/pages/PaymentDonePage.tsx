import React from 'react';
import { Check } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { DlsHomeIndicator } from '@dls/components';
import { useApp } from '../context/AppContext';
import { TxnHistory, usePaymentsVersion } from '../components/PaymentParts';
import { PAYMENT_STATUS_LABEL, getDriverTxns, getPaymentSummary, formatOrderHeading } from '../data/payments';
import { hasPendingRating } from '../utils/rescueStage';

/** Hiện khi phần còn lại vừa thu đủ — cùng điều kiện gửi SMS/APP cho khách (mục 11) */
const PaymentDonePage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  usePaymentsVersion();
  const { getOrder } = useApp();
  const order = getOrder(orderId ?? '');
  if (!order) {
    return (
      <div className="dm-screen">
        <p className="dm-empty">Không tìm thấy đơn.</p>
      </div>
    );
  }
  const summary = getPaymentSummary(order);
  const success = getDriverTxns(order).filter((t) => t.state === 'SUCCESS');
  const goRating = hasPendingRating();

  return (
    <div className="dm-screen">
      <div className="rescue-sheet order-detail-sheet">
        <div className="order-detail-sheet__scroll pay-done">
          <div className="pay-done__icon">
            <Check size={34} strokeWidth={3} />
          </div>
          <h1 className="pay-done__title">Đã thu đủ phần còn lại</h1>
          <p className="pay-hint pay-center">Khách đã nhận SMS và thông báo trên App VETC.</p>
          <p className="pay-hint pay-center">{formatOrderHeading(order)}</p>
          <TxnHistory
            title="Giao dịch thành công"
            txns={success}
            onOpen={(txn) => navigate(`/payments/${order.id}/txn/${txn.id}`, { replace: true })}
          />
          {summary && (
            <div className="order-detail-cost__row pay-pad">
              <span>Trạng thái đơn</span>
              <span className="pay-chip pay-chip--success">{PAYMENT_STATUS_LABEL[summary.status]}</span>
            </div>
          )}
        </div>
        <div className="order-detail-sheet__footer">
          <div className="rescue-sheet__actions-row">
            <button type="button" className="grab-btn-accept rescue-sheet__action-btn--primary" onClick={() => navigate('/home', { replace: true })}>
              {goRating ? 'Đánh giá khách hàng' : 'Về trang chủ'}
            </button>
          </div>
        </div>
      </div>
      <DlsHomeIndicator />
    </div>
  );
};

export default PaymentDonePage;
