import React from 'react';
import { Banknote, Camera, ChevronLeft, RotateCw, X, XCircle } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DlsHomeIndicator } from '@dls/components';
import { useApp } from '../context/AppContext';
import RescueCameraCapture, { CaptureGuide, ReserveOutcome } from '../components/RescueCameraCapture';
import { RescueShotId } from '../types';
import { PayDialog, QrMock, TxnStateChip, useNow, usePaymentsVersion } from '../components/PaymentParts';
import {
  AUTO_CHECK_MS,
  AUTO_CHECK_WINDOW_MS,
  KIND_LABEL,
  RESEND_COOLDOWN_MS,
  SuccessResult,
  TYPE_LABEL,
  addCashPhoto,
  canDriverCancel,
  cancelTxn,
  checkStatus,
  confirmCash,
  formatMoney,
  formatTime,
  formatDateTime,
  getCreatorUsername,
  getTxn,
  maskPhone,
  regenerateQr,
  removeCashPhoto,
  resendPush,
  simulateCustomerPaid,
  formatOrderHeading,
} from '../data/payments';

const mmss = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** Ảnh bằng chứng tiền mặt đi qua màn camera cứu hộ, dùng mã riêng */
const CASH_SHOT_ID = 'CASH';
const CASH_PHOTO_MAX = 5;

/** Còn dưới 2 phút thì đổi màu cảnh báo */
const QR_URGENT_MS = 2 * 60 * 1000;

const PaymentTxnPage: React.FC = () => {
  const { orderId, txnId } = useParams<{ orderId: string; txnId: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  usePaymentsVersion();
  const now = useNow();
  const { getOrder, currentDriverId } = useApp();
  const order = getOrder(orderId ?? '');
  const txn = getTxn(txnId ?? '');
  const fromComplete = params.get('from') === 'complete';
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cashOpen, setCashOpen] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [cameraOpen, setCameraOpen] = React.useState(false);
  // Ảnh đã chụp nhưng đang đóng dấu, chưa vào danh sách
  const reservedRef = React.useRef(0);

  const collectPath = `/payments/${orderId}${fromComplete ? '?from=complete' : ''}`;

  // Tự hỏi trạng thái mỗi 5 giây trong 10 phút đầu (QR, Đẩy App)
  const autoCheck = txn?.state === 'PENDING' && txn.kind !== 'CASH';
  React.useEffect(() => {
    if (!autoCheck || !txn) return;
    const timer = window.setInterval(() => {
      if (Date.now() - txn.createdAt < AUTO_CHECK_WINDOW_MS) checkStatus(txn.id);
    }, AUTO_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [autoCheck, txn?.id, txn?.createdAt]);

  if (!order || !txn) {
    return (
      <div className="dm-screen">
        <div className="rescue-sheet order-detail-sheet">
          <header className="grab-page-header">
            <div className="drv-vehicle-header__main">
              <button type="button" className="drv-vehicle-back" onClick={() => navigate(collectPath, { replace: true })} aria-label="Quay lại">
                <ChevronLeft size={24} strokeWidth={2} />
              </button>
              <h1 className="pay-title">Giao dịch</h1>
            </div>
          </header>
          <div className="order-detail-sheet__scroll order-detail-sheet__scroll--tail">
            <div className="pay-empty">Không tìm thấy giao dịch. Giao dịch có thể đã bị xóa khi tải lại ứng dụng.</div>
            <button type="button" className="pay-btn pay-btn--outline" onClick={() => navigate(collectPath, { replace: true })}>
              Về màn Thanh toán
            </button>
          </div>
        </div>
        <DlsHomeIndicator />
      </div>
    );
  }

  const pending = txn.state === 'PENDING';
  const mineCancelable = canDriverCancel(txn, currentDriverId);
  const isMine = txn.createdByType === 'DRIVER' && txn.createdById === currentDriverId;
  const qrExpired = txn.kind === 'QRCODE' && (txn.qrExpireAt ?? 0) <= now;
  const resendLeft = txn.pushedAt ? txn.pushedAt + RESEND_COOLDOWN_MS - now : 0;
  const photos = txn.photos ?? [];

  const afterSuccess = (result: SuccessResult | null) => {
    if (!result) return;
    navigate(`/payments/${order.id}/txn/${txn.id}/success${fromComplete ? '?from=complete' : ''}`, { replace: true });
  };

  // Bản demo chưa nối cổng thanh toán: kiểm tra xong coi như khách đã trả
  const handleCheck = () => {
    if (checking) return;
    setChecking(true);
    checkStatus(txn.id);
    window.setTimeout(() => {
      setChecking(false);
      afterSuccess(simulateCustomerPaid(order, txn.id));
    }, 900);
  };

  const handleCancel = () => {
    const amount = txn.amount;
    cancelTxn(txn.id);
    setCancelOpen(false);
    navigate(collectPath, { replace: true, state: { amount, notice: 'Đã hủy giao dịch. Chọn cách thu khác.' } });
  };

  // Dùng chung màn camera với ảnh cứu hộ: đóng dấu thời gian, vị trí, tài xế lên ảnh
  const cashGuide = (taken: number): CaptureGuide => ({
    code: CASH_SHOT_ID,
    title: 'Ảnh thu tiền mặt',
    hint: `Chụp rõ số tiền đã nhận hoặc biên nhận. Tối đa ${CASH_PHOTO_MAX} ảnh.`,
    overlay: 'receipt',
    progress: `${Math.min(taken + 1, CASH_PHOTO_MAX)}/${CASH_PHOTO_MAX}`,
  });

  const handleReserve = (): ReserveOutcome => {
    const taken = (getTxn(txn.id)?.photos?.length ?? 0) + reservedRef.current;
    if (taken >= CASH_PHOTO_MAX) return null;
    reservedRef.current += 1;
    const next = taken + 1;
    if (next >= CASH_PHOTO_MAX) return { close: true, guide: null };
    return { close: false, guide: cashGuide(next) };
  };

  const handleCommit = (_shotId: RescueShotId, dataUrl: string) => {
    reservedRef.current = Math.max(0, reservedRef.current - 1);
    addCashPhoto(txn.id, dataUrl);
  };

  const handleDrop = () => {
    reservedRef.current = Math.max(0, reservedRef.current - 1);
  };

  const lastChecked = txn.lastCheckedAt ? (
    <p className="pay-hint">Kiểm tra lần cuối {formatTime(txn.lastCheckedAt)} — Chưa thanh toán</p>
  ) : null;

  return (
    <div className="dm-screen">
      <div className="rescue-sheet order-detail-sheet">
        <header className="grab-page-header">
          <div className="drv-vehicle-header__main">
            <button type="button" className="drv-vehicle-back" onClick={() => navigate(collectPath, { replace: true })} aria-label="Quay lại">
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <div>
              <h1 className="pay-title">{KIND_LABEL[txn.kind]} · {TYPE_LABEL[txn.paymentType]}</h1>
              <p className="drv-detail-kicker">{formatOrderHeading(order)}</p>
            </div>
          </div>
        </header>

        <div className="order-detail-sheet__scroll">
          <div className="pay-hero">
            <TxnStateChip state={txn.state} />
            <p className="pay-big">{formatMoney(txn.amount)}</p>
            <p className="pay-hint">
              {formatDateTime(txn.createdAt)} - {getCreatorUsername(txn)}
            </p>
          </div>

          {txn.state === 'CANCELLED' && (
            <p className="pay-notice pay-notice--muted">{txn.cancelNote ?? 'Giao dịch đã hủy'} lúc {formatTime(txn.doneAt ?? txn.createdAt)}.</p>
          )}
          {txn.state === 'SUCCESS' && (
            <p className="pay-notice">
              {txn.kind === 'CASH' ? 'Đã ghi nhận thu tiền mặt' : 'Khách đã thanh toán'} lúc {formatTime(txn.doneAt ?? txn.createdAt)}.
            </p>
          )}

          {txn.kind === 'QRCODE' && txn.qrCode && pending && (
            <div className="pay-qr-box">
              <QrMock value={txn.qrCode} dim={pending && qrExpired} />
              {pending && !qrExpired && (
                <div
                  className={`pay-countdown${(txn.qrExpireAt ?? 0) - now <= QR_URGENT_MS ? ' pay-countdown--urgent' : ''}`}
                  role="timer"
                  aria-live="off"
                >
                  <span className="pay-countdown__label">Mã hết hạn sau</span>
                  <span className="pay-countdown__time">{mmss((txn.qrExpireAt ?? 0) - now)}</span>
                </div>
              )}
              {pending && (
                <p className="pay-hint pay-center">
                  {qrExpired ? 'Mã đã hết hạn. Tạo lại mã để khách quét.' : 'Đưa màn hình cho khách quét. Màn hình tự cập nhật khi khách trả xong.'}
                </p>
              )}
              {pending && lastChecked}
            </div>
          )}

          {txn.kind === 'PUSH_ORDER' && (
            <div className="order-detail-cost">
              <p className="order-detail-cost__title">{pending ? 'Đã đẩy thanh toán cho khách hàng' : 'Ứng dụng VETC'}</p>
              <div className="order-detail-cost__row"><span>Khách hàng nhận</span><span>{maskPhone(order.customerPhone)}</span></div>
              <div className="order-detail-cost__row"><span>Thời điểm đẩy</span><span>{txn.pushedAt ? formatTime(txn.pushedAt) : '—'}</span></div>
              {txn.paymentMethod && (
                <div className="order-detail-cost__row"><span>Khách trả bằng</span><span>{txn.paymentMethod === 'EWALLET' ? 'Ví' : 'Thẻ'}</span></div>
              )}
              {pending && isMine && (
                <div className="pay-resend">
                  <div className="pay-resend__text">
                    <b>Khách chưa nhận được thông báo?</b>
                  </div>
                  <button
                    type="button"
                    className="pay-btn pay-btn--outline pay-btn--sm"
                    disabled={resendLeft > 0}
                    onClick={() => resendPush(txn.id)}
                  >
                    <RotateCw size={14} strokeWidth={2.25} />
                    {resendLeft > 0 ? `${Math.ceil(resendLeft / 1000)}s` : 'Đẩy lại'}
                  </button>
                </div>
              )}
              {pending && <div className="pay-pad">{lastChecked}</div>}
            </div>
          )}

          {txn.kind === 'CASH' && (
            <div className="order-detail-cost">
              <p className="order-detail-cost__title">
                {pending ? 'Xác nhận thu tiền mặt từ khách hàng' : 'Ảnh bằng chứng thanh toán'}
              </p>
              {pending && <p className="pay-label pay-pad">Ảnh bằng chứng thanh toán <span className="pay-req">*</span> ({photos.length}/{CASH_PHOTO_MAX})</p>}
              <div className="pay-photos">
                {photos.map((url, i) => (
                  <div key={url} className="pay-photo">
                    <img src={url} alt={`Ảnh bằng chứng ${i + 1}`} />
                    {pending && isMine && (
                      <button type="button" aria-label="Xóa ảnh" onClick={() => removeCashPhoto(txn.id, i)}>
                        <X size={14} strokeWidth={2.5} />
                      </button>
                    )}
                  </div>
                ))}
                {pending && isMine && photos.length < CASH_PHOTO_MAX && (
                  <button type="button" className="pay-photo pay-photo--add" onClick={() => setCameraOpen(true)}>
                    <Camera size={20} strokeWidth={1.75} />
                    <span>Chụp ảnh</span>
                  </button>
                )}
                {!pending && photos.length === 0 && <p className="pay-hint pay-pad">Không có ảnh.</p>}
              </div>
              {pending && (
                <p className="pay-summary__note">Bấm xác nhận nghĩa là bạn đã cầm đủ {formatMoney(txn.amount)}. Giao dịch thành công ngay, không chờ tổng đài duyệt.</p>
              )}
            </div>
          )}

          {pending && !isMine && (
            <p className="pay-hint">Giao dịch do {txn.createdByType === 'OSA' ? 'tổng đài' : txn.createdByName} tạo. Bạn chỉ xem được.</p>
          )}

        </div>

        {pending && isMine && (
          <div className="order-detail-sheet__footer">
            <div className="pay-actions">
              {mineCancelable && (
                <button type="button" className="pay-btn pay-btn--danger-outline" onClick={() => setCancelOpen(true)}>
                  Hủy giao dịch
                </button>
              )}
              {txn.kind === 'QRCODE' && (qrExpired ? (
                <button type="button" className="pay-btn pay-btn--primary" onClick={() => regenerateQr(txn.id)}>
                  Tạo lại mã
                </button>
              ) : (
                <button type="button" className="pay-btn pay-btn--primary" onClick={handleCheck} disabled={checking}>
                  {checking ? 'Đang kiểm tra…' : 'Kiểm tra trạng thái'}
                </button>
              ))}
              {txn.kind === 'PUSH_ORDER' && (
                <button type="button" className="pay-btn pay-btn--primary" onClick={handleCheck} disabled={checking}>
                  {checking ? 'Đang kiểm tra…' : 'Kiểm tra trạng thái'}
                </button>
              )}
              {txn.kind === 'CASH' && (
                <button
                  type="button"
                  className="pay-btn pay-btn--primary"
                  disabled={photos.length === 0}
                  onClick={() => setCashOpen(true)}
                >
                  Đã thu tiền mặt
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {txn.kind === 'CASH' && pending && isMine && cameraOpen && (
        <RescueCameraCapture
          open={cameraOpen}
          order={order}
          guide={cashGuide(photos.length)}
          onClose={() => setCameraOpen(false)}
          onReserve={handleReserve}
          onCommit={handleCommit}
          onDrop={handleDrop}
        />
      )}
      <PayDialog
        open={cancelOpen}
        tone="danger"
        icon={<XCircle size={26} strokeWidth={2} />}
        title="Hủy giao dịch đang chờ?"
        message="Khách sẽ không thanh toán được giao dịch này nữa. Các giao dịch khác trên đơn vẫn giữ nguyên."
        detail={<><span>{KIND_LABEL[txn.kind]}</span><b>{formatMoney(txn.amount)}</b></>}
        confirmLabel="Hủy giao dịch"
        cancelLabel="Giữ lại"
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
      <PayDialog
        open={cashOpen}
        icon={<Banknote size={26} strokeWidth={2} />}
        title="Xác nhận đã thu tiền mặt?"
        message="Giao dịch sẽ thành công ngay và khách nhận thông báo đã thanh toán."
        detail={<><span>Số tiền đã nhận</span><b>{formatMoney(txn.amount)}</b></>}
        confirmLabel="Đã thu"
        cancelLabel="Chưa thu"
        onConfirm={() => {
          setCashOpen(false);
          afterSuccess(confirmCash(order, txn.id, currentDriverId));
        }}
        onCancel={() => setCashOpen(false)}
      />
      <DlsHomeIndicator />
    </div>
  );
};

export default PaymentTxnPage;
