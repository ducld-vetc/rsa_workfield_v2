import React from 'react';
import { Banknote, ChevronRight, QrCode, Smartphone } from 'lucide-react';
import {
  KIND_LABEL,
  PAYMENT_STATUS_LABEL,
  PaymentSummary,
  PaymentTxn,
  PaymentTxnState,
  STATE_LABEL,
  formatMoney,
  formatTime,
  getPaymentsVersion,
  subscribePayments,
} from '../data/payments';

/** Re-render khi store thanh toán đổi */
export function usePaymentsVersion(): number {
  return React.useSyncExternalStore(subscribePayments, getPaymentsVersion);
}

/** Đồng hồ cho đếm ngược */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

const STATE_TONE: Record<PaymentTxnState, string> = {
  PENDING: 'pending',
  SUCCESS: 'success',
  CANCELLED: 'muted',
  FAILED: 'danger',
};

export const TxnStateChip: React.FC<{ state: PaymentTxnState }> = ({ state }) => (
  <span className={`pay-chip pay-chip--${STATE_TONE[state]}`}>{STATE_LABEL[state]}</span>
);

export const PaymentStatusChip: React.FC<{ status: PaymentSummary['status'] }> = ({ status }) => (
  <span className={`pay-chip pay-chip--${status === 'PAID' ? 'success' : status === 'PARTIALLY_PAID' ? 'pending' : 'muted'}`}>
    {PAYMENT_STATUS_LABEL[status]}
  </span>
);

export const PaymentSummaryCard: React.FC<{
  summary: PaymentSummary;
  historyCount?: number;
  onHistory?: () => void;
  hideStatus?: boolean;
  children?: React.ReactNode;
}> = ({ summary, historyCount, onHistory, hideStatus, children }) => (
  <div className="order-detail-cost pay-summary">
    <div className="pay-summary__head">
      <p className="order-detail-cost__title">Thanh toán</p>
      {!hideStatus && <PaymentStatusChip status={summary.status} />}
    </div>
    <div className="order-detail-cost__row">
      <span>Phí phải thu</span>
      <span>{formatMoney(summary.billable)}</span>
    </div>
    <div className="order-detail-cost__row">
      <span>Đã cọc</span>
      <span>{formatMoney(summary.depositPaid)}</span>
    </div>
    <div className="order-detail-cost__row">
      <span>Đã thanh toán</span>
      <span>{formatMoney(summary.paid)}</span>
    </div>
    {summary.pending > 0 && (
      <div className="order-detail-cost__row">
        <span>Đang chờ</span>
        <span className="pay-text-pending">{formatMoney(summary.pending)}</span>
      </div>
    )}
    {summary.refund > 0 && (
      <div className="order-detail-cost__row">
        <span>Tiền hoàn</span>
        <span className="pay-text-pending">{formatMoney(summary.refund)}</span>
      </div>
    )}
    <div className="order-detail-cost__remain">
      <span>Còn lại</span>
      <span>{formatMoney(summary.remaining)}</span>
    </div>
    {summary.refund > 0 && (
      <p className="pay-summary__note">Khách trả thừa. Tổng đài sẽ hoàn cho khách, tài xế không trả lại tại chỗ.</p>
    )}
    {onHistory && (
      <button type="button" className="pay-summary__link" onClick={onHistory}>
        <span>Lịch sử giao dịch{historyCount != null ? ` (${historyCount})` : ''}</span>
        <ChevronRight size={16} strokeWidth={2} />
      </button>
    )}
    {children}
  </div>
);

const KIND_ICON: Record<PaymentTxn['kind'], React.ReactNode> = {
  PUSH_ORDER: <Smartphone size={18} strokeWidth={1.75} />,
  QRCODE: <QrCode size={18} strokeWidth={1.75} />,
  CASH: <Banknote size={18} strokeWidth={1.75} />,
};

export function kindIcon(kind: PaymentTxn['kind']): React.ReactNode {
  return KIND_ICON[kind];
}

const formatDayTime = (at: number) => {
  const d = new Date(at);
  return `${formatTime(at)} · ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const TxnRow: React.FC<{ txn: PaymentTxn; onClick?: () => void }> = ({ txn, onClick }) => {
  // Chỉ giao dịch đang chờ mới mở chi tiết; giao dịch đã xong chỉ để xem trong danh sách
  const openable = txn.state === 'PENDING' && Boolean(onClick);
  const body = (
    <>
      <span className="pay-txn-row__icon" aria-hidden>{KIND_ICON[txn.kind]}</span>
      <span className="pay-txn-row__main">
        <span className="pay-txn-row__title">{KIND_LABEL[txn.kind]}</span>
        <span className="pay-txn-row__meta">{formatDayTime(txn.createdAt)}</span>
      </span>
      <span className="pay-txn-row__side">
        <span className="pay-txn-row__amount">{formatMoney(txn.amount)}</span>
        <TxnStateChip state={txn.state} />
      </span>
    </>
  );
  if (!openable) {
    return <div className={`pay-txn-row pay-txn-row--static pay-txn-row--${txn.state.toLowerCase()}`}>{body}</div>;
  }
  return (
    <button type="button" className={`pay-txn-row pay-txn-row--${txn.state.toLowerCase()}`} onClick={onClick}>
      {body}
      <ChevronRight className="pay-txn-row__chev" size={16} strokeWidth={2} aria-hidden />
    </button>
  );
};

/** Lịch sử giao dịch của tài xế trên đơn */
export const TxnHistory: React.FC<{ txns: PaymentTxn[]; onOpen: (txn: PaymentTxn) => void; title?: string }> = ({
  txns,
  onOpen,
  title = 'Lịch sử giao dịch',
}) => (
  <section className="pay-history" aria-label={title}>
    <div className="pay-history__head">
      <p className="pay-history__title">{title}</p>
      {txns.length > 0 && <span className="pay-history__count">{txns.length}</span>}
    </div>
    {txns.length === 0 ? (
      <div className="pay-history__empty">Chưa có giao dịch nào do bạn tạo trên đơn này.</div>
    ) : (
      <div className="pay-history__list">
        {txns.map((txn) => (
          <TxnRow key={txn.id} txn={txn} onClick={() => onOpen(txn)} />
        ))}
      </div>
    )}
  </section>
);

/** Mã QR minh họa, dựng từ nội dung mã */
export const QrMock: React.FC<{ value: string; dim?: boolean }> = ({ value, dim }) => {
  const cells = React.useMemo(() => {
    let s = 0;
    for (let i = 0; i < value.length; i += 1) s = (s * 31 + value.charCodeAt(i)) % 2147483647;
    s = s || 7;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    const inFinder = (x: number, y: number) =>
      (x < 8 && y < 8) || (x > 20 && y < 8) || (x < 8 && y > 20);
    const out: string[] = [];
    for (let y = 0; y < 29; y += 1) {
      for (let x = 0; x < 29; x += 1) {
        if (!inFinder(x, y) && rnd() > 0.52) out.push(`M${x} ${y}h1v1h-1z`);
      }
    }
    return out.join('');
  }, [value]);
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#091b37" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#091b37" />
    </g>
  );
  return (
    <svg className={`pay-qr${dim ? ' pay-qr--dim' : ''}`} viewBox="-2 -2 33 33" role="img" aria-label="Mã QR thanh toán">
      <rect x={-2} y={-2} width={33} height={33} fill="#fff" />
      <path d={cells} fill="#091b37" />
      {finder(0, 0)}
      {finder(22, 0)}
      {finder(0, 22)}
    </svg>
  );
};

/** Hộp xác nhận của luồng thanh toán */
export const PayDialog: React.FC<{
  open: boolean;
  tone?: 'danger' | 'brand';
  icon: React.ReactNode;
  title: string;
  message: string;
  detail?: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, tone = 'brand', icon, title, message, detail, confirmLabel, cancelLabel, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="dls-dialog-overlay pay-dialog-overlay" role="dialog" aria-modal aria-labelledby="pay-dialog-title" onClick={onCancel}>
      <div className="pay-dialog" onClick={(e) => e.stopPropagation()}>
        <span className={`pay-dialog__icon pay-dialog__icon--${tone}`} aria-hidden>{icon}</span>
        <h3 id="pay-dialog-title" className="pay-dialog__title">{title}</h3>
        <p className="pay-dialog__message">{message}</p>
        {detail && <div className="pay-dialog__detail">{detail}</div>}
        <div className="pay-dialog__actions">
          <button type="button" className="pay-btn pay-btn--ghost" onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`pay-btn pay-btn--${tone === 'danger' ? 'danger' : 'primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
