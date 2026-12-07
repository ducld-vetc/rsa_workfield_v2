import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DlsHomeIndicator } from '@dls/components';
import { useApp } from '../context/AppContext';
import { PayDialog, PaymentStatusChip, PaymentSummaryCard, TxnHistory, kindIcon, usePaymentsVersion } from '../components/PaymentParts';
import {
  PaymentKind,
  createDriverTxn,
  formatMoney,
  getDriverTxns,
  getPaymentReturn,
  clearPaymentOrigin,
  getPaymentSummary,
  isCollectibleOrder,
  kindBlockReason,
  validateAmount,
  formatOrderHeading,
} from '../data/payments';
import { RescueOrder } from '../types';

const METHODS: { kind: PaymentKind; title: string }[] = [
  { kind: 'PUSH_ORDER', title: 'Ứng dụng VETC' },
  { kind: 'QRCODE', title: 'Mã QR' },
  { kind: 'CASH', title: 'Tiền mặt' },
];

/** Nội dung hộp xác nhận trước khi tạo giao dịch, tránh bấm nhầm */
const CONFIRM_COPY: Record<PaymentKind, { title: string; message: string; confirm: string }> = {
  PUSH_ORDER: {
    title: 'Đẩy thanh toán lên Ứng dụng VETC?',
    message: 'Khách nhận thông báo trên App VETC và tự thanh toán bằng ví hoặc thẻ.',
    confirm: 'Đẩy thanh toán',
  },
  QRCODE: {
    title: 'Tạo mã QR thanh toán?',
    message: 'Mã có hiệu lực 15 phút. Đưa màn hình cho khách quét để thanh toán.',
    confirm: 'Tạo mã QR',
  },
  CASH: {
    title: 'Thu bằng tiền mặt?',
    message: 'Sau khi nhận tiền, bạn chụp ảnh tiền đã thu rồi xác nhận để hoàn tất.',
    confirm: 'Thu tiền mặt',
  },
};

const digitsOf = (value: string) => Number(value.replace(/\D/g, '')) || 0;
const formatInput = (value: number) => (value > 0 ? value.toLocaleString('vi-VN') : '');

/** Tài xế đang giữ đơn mới được thu. Không cần hoàn thành cứu hộ. */
export function canDriverCollect(order: RescueOrder, driverId: string, isQuoteOnly: boolean): boolean {
  return (
    !isQuoteOnly &&
    isCollectibleOrder(order) &&
    order.activeHandlerDriverId === driverId &&
    (order.status === 'dang-cuu-ho' || order.status === 'hoan-thanh')
  );
}

const PaymentCollectPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  usePaymentsVersion();
  const { getOrder, currentDriverId, currentDriverName, driverRole } = useApp();
  const order = getOrder(orderId ?? '');
  const fromComplete = params.get('from') === 'complete';
  const notice = (location.state as { notice?: string; amount?: number } | null)?.notice;
  const presetAmount = (location.state as { amount?: number } | null)?.amount;

  const summary = order ? getPaymentSummary(order) : null;
  const [amountText, setAmountText] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmKind, setConfirmKind] = React.useState<PaymentKind | null>(null);

  React.useEffect(() => {
    if (!summary) return;
    const start = presetAmount && presetAmount <= summary.assignable ? presetAmount : summary.assignable;
    setAmountText(formatInput(start));
    setTouched(false);
    setError(null);
    // Điền lại khi số còn phải thu đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.assignable]);

  // Trong cụm /payments mọi bước đều replace, nên một lần -1 là về đúng màn đã mở Thanh toán.
  // Lịch sử lệch (reload, mở bằng link) thì thay bằng màn gốc, không có thì về trang mặc định.
  const back = () => {
    const target = getPaymentReturn(orderId ?? '');
    clearPaymentOrigin();
    if (target === 'back') navigate(-1);
    else navigate(target ?? (fromComplete ? '/home' : `/orders/${orderId}`), { replace: true });
  };

  if (!order || !summary) {
    return (
      <div className="dm-screen">
        <div className="rescue-sheet order-detail-sheet">
          <header className="grab-page-header">
            <div className="drv-vehicle-header__main">
              <button type="button" className="drv-vehicle-back" onClick={back} aria-label="Quay lại">
                <ChevronLeft size={24} strokeWidth={2} />
              </button>
              <h1 className="pay-title">Thanh toán</h1>
            </div>
          </header>
          <div className="order-detail-sheet__scroll order-detail-sheet__scroll--tail">
            <div className="pay-empty">{order ? 'Đơn chưa có phí phải thu. Tổng đài sẽ chốt phí trên CMS.' : 'Không tìm thấy đơn.'}</div>
          </div>
        </div>
        <DlsHomeIndicator />
      </div>
    );
  }

  const canCollect = canDriverCollect(order, currentDriverId, driverRole === 'quote-only');
  const amount = digitsOf(amountText);
  const amountError = touched ? validateAmount(amount, summary.assignable) : null;
  const list = getDriverTxns(order);
  const missingInfo = METHODS.some((m) => kindBlockReason(order, m.kind));

  const choose = (kind: PaymentKind) => {
    setTouched(true);
    const amountErr = validateAmount(amount, summary.assignable);
    if (amountErr) {
      setError(amountErr);
      return;
    }
    setConfirmKind(kind);
  };

  const create = (kind: PaymentKind) => {
    setConfirmKind(null);
    const result = createDriverTxn(order, kind, amount, { id: currentDriverId, name: currentDriverName });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    navigate(`/payments/${order.id}/txn/${result.txn.id}${fromComplete ? '?from=complete' : ''}`, { replace: true });
  };

  return (
    <div className="dm-screen">
      <div className="rescue-sheet order-detail-sheet">
        <header className="grab-page-header">
          <div className="drv-vehicle-header__main">
            <button type="button" className="drv-vehicle-back" onClick={back} aria-label="Quay lại">
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <div>
              <div className="pay-title-row">
                <h1 className="pay-title">Thanh toán</h1>
                <PaymentStatusChip status={summary.status} />
              </div>
              <p className="drv-detail-kicker">{formatOrderHeading(order)}</p>
            </div>
          </div>
        </header>

        <div className={`order-detail-sheet__scroll${fromComplete ? '' : ' order-detail-sheet__scroll--tail'}`}>
          {notice && <p className="pay-notice" role="status">{notice}</p>}
          {fromComplete && summary.remaining > 0 && (
            <p className="pay-notice pay-notice--info">Đã hoàn thành cứu hộ. Khách còn {formatMoney(summary.remaining)} chưa thanh toán.</p>
          )}

          <PaymentSummaryCard summary={summary} hideStatus />

          {canCollect && summary.remaining === 0 && (
            <div className="pay-empty">Đơn đã thanh toán đủ.</div>
          )}

          {canCollect && summary.remaining > 0 && summary.assignable === 0 && (
            <div className="pay-empty">Đã gán hết số còn phải thu. Hủy giao dịch đang chờ nếu muốn tạo dòng khác.</div>
          )}

          {canCollect && summary.assignable > 0 && (
            <div className="pay-form">
              <div>
                <p className="pay-label">Số còn phải thu</p>
                <p className="pay-big">{formatMoney(summary.assignable)}</p>
              </div>
              <label className="pay-label" htmlFor="pay-amount">
                Số tiền giao dịch <span className="pay-req">*</span>
              </label>
              <div className={`pay-input${amountError ? ' pay-input--error' : ''}`}>
                <input
                  id="pay-amount"
                  inputMode="numeric"
                  value={amountText}
                  onChange={(e) => {
                    setTouched(true);
                    setError(null);
                    setAmountText(formatInput(digitsOf(e.target.value)));
                  }}
                  aria-describedby="pay-amount-help"
                />
                <span>đ</span>
              </div>
              <p id="pay-amount-help" className={amountError ? 'pay-error' : 'pay-hint'}>
                {amountError ?? 'Nhập số nhỏ hơn để chia nhiều cách thu.'}
              </p>

              <p className="pay-label">Phương thức thanh toán</p>
              <div className="pay-methods">
                {METHODS.map((m) => {
                  const block = kindBlockReason(order, m.kind);
                  return (
                    <button
                      key={m.kind}
                      type="button"
                      className="pay-method"
                      disabled={Boolean(block) || Boolean(validateAmount(amount, summary.assignable))}
                      onClick={() => choose(m.kind)}
                      aria-label={m.title}
                    >
                      <span className="pay-method__icon">{kindIcon(m.kind)}</span>
                      <b>{m.title}</b>
                    </button>
                  );
                })}
              </div>
              {missingInfo && <p className="pay-hint">Đơn thiếu SĐT hoặc biển số nên chưa dùng được Ứng dụng VETC và Mã QR.</p>}
              {error && <p className="pay-error" role="alert">{error}</p>}
            </div>
          )}

          <TxnHistory
            txns={list}
            onOpen={(txn) => navigate(`/payments/${order.id}/txn/${txn.id}`, { replace: true })}
          />
        </div>

        {fromComplete && (
          <div className="order-detail-sheet__footer">
            <div className="rescue-sheet__actions-row">
              <button type="button" className="grab-btn-accept rescue-sheet__action-btn--primary pay-btn-ghost" onClick={back}>
                {summary.remaining > 0 ? 'Khách trả sau' : 'Xong'}
              </button>
            </div>
          </div>
        )}
      </div>
      <PayDialog
        open={confirmKind != null}
        icon={confirmKind ? kindIcon(confirmKind) : null}
        title={confirmKind ? CONFIRM_COPY[confirmKind].title : ''}
        message={confirmKind ? CONFIRM_COPY[confirmKind].message : ''}
        detail={<><span>Số tiền giao dịch</span><b>{formatMoney(amount)}</b></>}
        confirmLabel={confirmKind ? CONFIRM_COPY[confirmKind].confirm : ''}
        cancelLabel="Quay lại"
        onConfirm={() => confirmKind && create(confirmKind)}
        onCancel={() => setConfirmKind(null)}
      />
      <DlsHomeIndicator />
    </div>
  );
};

export default PaymentCollectPage;
