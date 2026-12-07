import React from 'react';
import { Check } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DlsHomeIndicator } from '@dls/components';
import { useApp } from '../context/AppContext';
import { usePaymentsVersion } from '../components/PaymentParts';
import {
  KIND_LABEL,
  clearPaymentOrigin,
  formatDateTime,
  formatMoney,
  formatOrderHeading,
  getCreatorUsername,
  getPaymentReturn,
  getPaymentSummary,
  getTxn,
  maskPhone,
} from '../data/payments';

const PAID_BY: Record<string, string> = { EWALLET: 'Ví VETC', CREDIT_CARD: 'Thẻ', QRCODE: 'Quét mã QR', CASH: 'Tiền mặt' };

/** Một giao dịch vừa thành công (sau Kiểm tra trạng thái, khách trả, hoặc xác nhận tiền mặt) */
const PaymentTxnSuccessPage: React.FC = () => {
  const { orderId, txnId } = useParams<{ orderId: string; txnId: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  usePaymentsVersion();
  const { getOrder } = useApp();
  const order = getOrder(orderId ?? '');
  const txn = getTxn(txnId ?? '');
  const fromComplete = params.get('from') === 'complete';
  const query = fromComplete ? '?from=complete' : '';
  const collectPath = `/payments/${orderId}${query}`;

  if (!order || !txn || txn.state !== 'SUCCESS') {
    return (
      <div className="dm-screen">
        <div className="rescue-sheet order-detail-sheet">
          <div className="order-detail-sheet__scroll order-detail-sheet__scroll--tail">
            <div className="pay-empty">Không tìm thấy giao dịch thành công.</div>
            <button type="button" className="pay-btn pay-btn--outline" onClick={() => navigate(collectPath, { replace: true })}>
              Về màn Thanh toán
            </button>
          </div>
        </div>
        <DlsHomeIndicator />
      </div>
    );
  }

  const summary = getPaymentSummary(order);
  const remaining = summary?.remaining ?? 0;

  // Để sau: về màn đã mở Thanh toán, giống nút back của màn Thanh toán
  const later = () => {
    const target = getPaymentReturn(order.id);
    clearPaymentOrigin();
    if (target === 'back') navigate(-1);
    else navigate(target ?? (fromComplete ? '/home' : `/orders/${order.id}`), { replace: true });
  };

  const rows: [string, React.ReactNode][] = [
    ['Phương thức', KIND_LABEL[txn.kind]],
    ...(txn.paymentMethod && txn.kind === 'PUSH_ORDER'
      ? ([['Khách trả bằng', PAID_BY[txn.paymentMethod] ?? txn.paymentMethod]] as [string, React.ReactNode][])
      : []),
    ...(txn.kind === 'PUSH_ORDER' ? ([['Khách hàng nhận', maskPhone(order.customerPhone)]] as [string, React.ReactNode][]) : []),
    ['Thời gian', formatDateTime(txn.doneAt ?? txn.createdAt)],
    ['Người tạo', getCreatorUsername(txn)],
    ['Mã giao dịch', txn.id.toUpperCase()],
  ];

  return (
    <div className="dm-screen">
      <div className="rescue-sheet order-detail-sheet">
        <div className="order-detail-sheet__scroll pay-success">
          <div className="pay-success__hero">
            <div className="pay-success__icon">
              <Check size={36} strokeWidth={3} />
            </div>
            <h1 className="pay-success__title">Thanh toán thành công</h1>
            <p className="pay-success__amount">{formatMoney(txn.amount)}</p>
            <p className="pay-hint pay-center">{formatOrderHeading(order)}</p>
          </div>

          <div className="order-detail-cost pay-success__card">
            {rows.map(([label, value]) => (
              <div key={label} className="order-detail-cost__row">
                <span>{label}</span>
                <span>{value}</span>
              </div>
            ))}
            <div className={`order-detail-cost__remain${remaining > 0 ? ' pay-success__remain--due' : ''}`}>
              <span>Đơn còn lại</span>
              <span>{formatMoney(remaining)}</span>
            </div>
          </div>

          <p className="pay-hint pay-center">
            {remaining > 0
              ? 'Khách còn phải thanh toán phần còn lại của đơn.'
              : 'Đơn đã thanh toán đủ. Khách nhận SMS và thông báo trên App VETC.'}
          </p>
        </div>

        <div className="order-detail-sheet__footer">
          <div className="pay-actions">
            {remaining > 0 ? (
              <>
                <button type="button" className="pay-btn pay-btn--ghost" onClick={later}>Để sau</button>
                <button type="button" className="pay-btn pay-btn--primary" onClick={() => navigate(collectPath, { replace: true })}>
                  Thu tiếp {formatMoney(remaining)}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="pay-btn pay-btn--primary"
                onClick={() => navigate(`/payments/${order.id}/done${query}`, { replace: true })}
              >
                Hoàn tất
              </button>
            )}
          </div>
        </div>
      </div>
      <DlsHomeIndicator />
    </div>
  );
};

export default PaymentTxnSuccessPage;
