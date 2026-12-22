import React, { useState } from 'react';
import { Check, ChevronLeft, Copy } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import { DlsHomeIndicator } from '@dls/components';
import ReasonSheet from '../components/ReasonSheet';
import {
  ADVANCE_REJECT_REASONS,
  DRIVER_STATUS_LABEL,
  advanceTransferContent,
  canReplaceProof,
  getDriverAdvance,
  getDriverAdvanceVersion,
  rejectDriverAdvance,
  subscribeDriverAdvances,
} from '../data/driverAdvances';

const formatMoney = (value: number) => `${value.toLocaleString('vi-VN')} đ`;

const TapRow: React.FC<{
  label: string;
  value: string;
  copyValue?: string;
  remain?: boolean;
  copyIcon?: boolean;
  emphasis?: boolean;
}> = ({ label, value, copyValue, remain, copyIcon, emphasis }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`${remain ? 'order-detail-cost__remain' : 'order-detail-cost__row'} drv-advance-tap`}
      onClick={() => {
        navigator.clipboard.writeText(copyValue ?? value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      }}
    >
      <span>{label}</span>
      <span className="drv-advance-value">
        <span className={emphasis ? 'drv-advance-emph' : undefined}>{value}</span>
        {copyIcon && (
          <span className="drv-advance-copy-icon" aria-hidden>
            {copied ? <Check size={14} strokeWidth={2.5} /> : <Copy size={14} strokeWidth={2} />}
          </span>
        )}
      </span>
    </button>
  );
};

const AdvanceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  useSyncExternalStore(subscribeDriverAdvances, getDriverAdvanceVersion);
  const item = getDriverAdvance(id ?? '');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [preview, setPreview] = useState<{ label: string; url: string } | null>(null);

  if (!item) {
    return (
      <div className="dm-screen">
        <div className="rescue-sheet order-detail-sheet">
          <header className="grab-page-header">
            <div className="drv-vehicle-header__main">
              <button type="button" className="drv-vehicle-back" onClick={() => navigate('/advances')} aria-label="Quay lại">
                <ChevronLeft size={24} strokeWidth={2} />
              </button>
              <h1>Yêu cầu ứng tiền</h1>
            </div>
          </header>
          <div className="order-detail-sheet__scroll order-detail-sheet__scroll--tail">
            <p className="order-detail-condition__desc">Không tìm thấy yêu cầu.</p>
          </div>
        </div>
        <DlsHomeIndicator />
      </div>
    );
  }

  const pending = item.status === 'pending';
  const content = advanceTransferContent(item.orderId);
  const qrFile = item.qrUrl ? { label: 'QR chuyển khoản', url: item.qrUrl } : null;
  const cccdFiles = [
    item.cccdFrontUrl ? { label: 'CCCD mặt trước', url: item.cccdFrontUrl } : null,
    item.cccdBackUrl ? { label: 'CCCD mặt sau', url: item.cccdBackUrl } : null,
  ].filter((file): file is { label: string; url: string } => file !== null);

  const handleReject = (reason: string) => {
    rejectDriverAdvance(item.id, reason);
    setRejectOpen(false);
  };

  return (
    <div className="dm-screen">
      <div className="rescue-sheet order-detail-sheet">
        <header className="grab-page-header">
          <div className="drv-vehicle-header__main">
            <button type="button" className="drv-vehicle-back" onClick={() => navigate('/advances')} aria-label="Quay lại">
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <div>
              <div className="drv-vehicle-title">
                <h1>{item.orderId}</h1>
                <span className={`drv-vehicle-status drv-vehicle-status--${item.status}`}>
                  {DRIVER_STATUS_LABEL[item.status]}
                </span>
              </div>
              <p className="drv-detail-kicker">{item.plate} · {item.createdAt}</p>
            </div>
          </div>
        </header>
        <div className={`order-detail-sheet__scroll${pending ? '' : ' order-detail-sheet__scroll--tail'}`}>
          {item.edited && item.edited.status === item.status && (
            <div className="order-detail-condition">
              <p className="order-detail-condition__title">Yêu cầu đã được chỉnh sửa</p>
              <p className="order-detail-condition__desc">
                {item.edited.previousAmount !== item.requestedAmount &&
                  `${pending ? 'Số yêu cầu' : 'Số thực chi'}: ${formatMoney(item.edited.previousAmount)} → ${formatMoney(item.requestedAmount)}. `}
                Cập nhật lúc {item.edited.at}.{' '}
                {pending ? 'Kiểm tra lại trước khi chuyển khoản.' : 'Kiểm tra lại với ủy nhiệm chi.'}
              </p>
            </div>
          )}

          <div className="order-detail-cost">
            <p className="order-detail-cost__title">Yêu cầu</p>
            <div className="order-detail-cost__row">
              <span>Người yêu cầu</span>
              <span>{item.requestedBy}</span>
            </div>
            <div className="order-detail-cost__row">
              <span>Thời gian yêu cầu</span>
              <span>{item.createdAt}</span>
            </div>
            <div className="order-detail-cost__row">
              <span>Thời gian cập nhật</span>
              <span>{item.updatedAt}</span>
            </div>
          </div>

          <div className="order-detail-cost">
            <p className="order-detail-cost__title">Chuyển khoản</p>
            <TapRow copyIcon label="Tên chủ tài khoản" value={item.accountHolder} />
            <TapRow copyIcon emphasis label="Nội dung" value={content} />
            <TapRow
              remain
              copyIcon
              emphasis
              label="Số yêu cầu"
              value={formatMoney(item.requestedAmount)}
              copyValue={String(item.requestedAmount)}
            />
          </div>

          <div className="order-detail-cost">
            <p className="order-detail-cost__title">Ghi chú</p>
            <p className="drv-advance-note">{item.note || '—'}</p>
          </div>

          {(qrFile || cccdFiles.length > 0) && (
            <div className="order-detail-cost">
              {qrFile && (
                <>
                  <p className="order-detail-cost__title">QR chuyển khoản</p>
                  <div className="drv-advance-files drv-advance-files--one">
                    <button type="button" className="drv-advance-file" onClick={() => setPreview(qrFile)}>
                      <img src={qrFile.url} alt={qrFile.label} />
                    </button>
                  </div>
                </>
              )}
              {cccdFiles.length > 0 && (
                <>
                  <p className="order-detail-cost__title">CCCD</p>
                  <div className="drv-advance-files drv-advance-files--pair">
                    {cccdFiles.map((file) => (
                      <button key={file.label} type="button" className="drv-advance-file" onClick={() => setPreview(file)}>
                        <img src={file.url} alt={file.label} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {item.status === 'confirmed' && (
            <div className="order-detail-cost">
              <p className="order-detail-cost__title">Đã tạm ứng</p>
              <div className="order-detail-cost__row">
                <span>Số thực chi</span>
                <span className="drv-advance-emph">{formatMoney(item.actualAmount ?? item.requestedAmount)}</span>
              </div>
              <p className="order-detail-cost__title">Ủy nhiệm chi</p>
              {item.proofUrl ? (
                <div className="drv-advance-files drv-advance-files--one">
                  <button
                    type="button"
                    className="drv-advance-file"
                    onClick={() => setPreview({ label: item.proofLabel || 'Ủy nhiệm chi', url: item.proofUrl })}
                  >
                    <img src={item.proofUrl} alt={item.proofLabel || 'Ủy nhiệm chi'} />
                  </button>
                </div>
              ) : (
                <p className="order-detail-condition__desc">{item.proofLabel || 'Đã tải ủy nhiệm chi'}</p>
              )}
              {canReplaceProof(item) && (
                <button
                  type="button"
                  className="drv-advance-replace"
                  onClick={() => navigate(`/advances/${item.id}/proof`)}
                >
                  Đổi ảnh
                </button>
              )}
              {item.paymentApproved && (
                <p className="order-detail-condition__desc drv-advance-locked">
                  Đề nghị thanh toán đã duyệt, không thể đổi ủy nhiệm chi.
                </p>
              )}
            </div>
          )}

          {item.status === 'rejected' && (
            <div className="order-detail-condition">
              <p className="order-detail-condition__title">Lý do từ chối</p>
              <p className="order-detail-condition__desc">{item.rejectReason}</p>
            </div>
          )}

          {item.status === 'cancelled' && (
            <div className="order-detail-condition">
              <p className="order-detail-condition__title">Đã hủy</p>
              <p className="order-detail-condition__desc">Người tạo đã hủy yêu cầu trên CMS.</p>
            </div>
          )}
        </div>

        {pending && (
          <div className="order-detail-sheet__footer">
            <div className="rescue-sheet__actions-row">
              <button type="button" className="rescue-sheet__action-btn rescue-sheet__action-btn--ghost" onClick={() => setRejectOpen(true)}>
                Từ chối
              </button>
              <button
                type="button"
                className="grab-btn-accept rescue-sheet__action-btn--primary"
                onClick={() => navigate(`/advances/${item.id}/proof`)}
              >
                Hoàn thành
              </button>
            </div>
          </div>
        )}
      </div>
      <ReasonSheet
        open={rejectOpen}
        title="Lý do từ chối"
        reasons={[...ADVANCE_REJECT_REASONS]}
        onClose={() => setRejectOpen(false)}
        onConfirm={handleReject}
      />
      {preview && (
        <div className="rescue-camera-live" role="dialog" aria-modal onClick={() => setPreview(null)}>
          <img src={preview.url} alt={preview.label} className="drv-advance-preview" />
        </div>
      )}
      <DlsHomeIndicator />
    </div>
  );
};

export default AdvanceDetailPage;
