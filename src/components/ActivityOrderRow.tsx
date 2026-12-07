import React from 'react';
import { Flag, MapPin, ArrowLeftRight } from 'lucide-react';
import { PaymentStatusChip, usePaymentsVersion } from './PaymentParts';
import { getPaymentSummary } from '../data/payments';
import { DlsStatusBadge } from '@dls/components';
import OrderHandlerLine from './OrderHandlerLine';
import AddressMapLink from './AddressMapLink';
import ProgressCountdownButton from './ProgressCountdownButton';
import { useApp } from '../context/AppContext';
import {
  getRescueServiceMode,
  isTowRescueOrder,
  RescueOrder,
  SERVICE_MODE_LABELS,
} from '../types';
import {
  getActivityStatusDisplay,
  getHandlerDisplay,
} from '../utils/orderHandler';
import { parseCountdownSeconds } from '../utils/countdown';

function formatPlateDisplay(plate: string): string {
  return plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function formatTimestamp(timestamp: string): string {
  return timestamp.replace(/:00, /, ' · ').replace(/, /, ' · ');
}

function getServicesSummary(order: RescueOrder): string {
  if (order.serviceLines?.length) {
    return order.serviceLines.map((line) => line.name).join(' · ');
  }
  return order.services.replace(/;/g, ' · ');
}

function getTowDistanceKm(order: RescueOrder): string | null {
  const towLine = order.serviceLines?.find((line) =>
    line.name.toLowerCase().includes('kéo xe'),
  );
  if (!towLine?.value) return null;
  const match = towLine.value.match(/[\d.,]+/);
  return match ? `${match[0]} km` : towLine.value;
}

interface ActivityOrderRowProps {
  order: RescueOrder;
  onClick: () => void;
  canAssign?: boolean;
  onAssign?: () => void;
  offeredToMe?: boolean;
  acceptDisabled?: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onExpire?: () => void;
}

const ActivityOrderRow: React.FC<ActivityOrderRowProps> = ({
  order,
  onClick,
  canAssign = false,
  onAssign,
  offeredToMe = false,
  acceptDisabled = false,
  onAccept,
  onReject,
  onExpire,
}) => {
  const { driverRole, currentDriverId } = useApp();
  const isTow = isTowRescueOrder(order);
  const serviceMode = getRescueServiceMode(order);
  const towDistance = getTowDistanceKm(order);
  const statusDisplay = getActivityStatusDisplay(order, driverRole, currentDriverId);
  const handlerDisplay = getHandlerDisplay(order, driverRole, currentDriverId);
  const countdownSeconds = parseCountdownSeconds(order.acceptCountdown);
  const showOfferActions = offeredToMe && (onAccept != null || onReject != null);
  usePaymentsVersion();
  // Chỉ đơn đã có phí phải thu mới có trạng thái thanh toán
  const paymentSummary = getPaymentSummary(order);

  return (
    <article className={`grab-activity-row-card${canAssign && onAssign ? ' grab-activity-row-card--assignable' : ''}`}>
      <div
        className="grab-activity-row"
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
      >
        <div className="grab-activity-row__main">
          <div className="grab-activity-row__top">
            <span className="grab-activity-row__plate">{formatPlateDisplay(order.plate)}</span>
            <DlsStatusBadge
              label={statusDisplay.label}
              variant={statusDisplay.variant}
            />
          </div>

          <div className="grab-activity-row__meta">
            <span
              className={`grab-activity-row__mode grab-activity-row__mode--${isTow ? 'tow' : 'onsite'}`}
            >
              {SERVICE_MODE_LABELS[serviceMode]}
            </span>
            <span className="grab-activity-row__services">{getServicesSummary(order)}</span>
            {paymentSummary && (
              <span className="grab-activity-row__payment">
                <PaymentStatusChip status={paymentSummary.status} />
              </span>
            )}
          </div>

          <ul className="rescue-sheet__stops grab-activity-row__stops">
            <li className="rescue-sheet__stop">
              <span className="rescue-sheet__stop-icon rescue-sheet__stop-icon--pickup" aria-hidden>
                <MapPin size={15} strokeWidth={2.25} />
              </span>
              <div className="rescue-sheet__stop-body">
                <div className="mission-task-card__stop-head">
                  <span className="rescue-sheet__stop-label">Điểm cứu hộ</span>
                  {order.distanceKm != null && (
                    <span className="mission-task-card__distance">{order.distanceKm} km</span>
                  )}
                </div>
                <AddressMapLink address={order.address} coords={order.pickupCoords} />
              </div>
            </li>
            {order.towDestination && (
              <li className="rescue-sheet__stop">
                <span className="rescue-sheet__stop-icon rescue-sheet__stop-icon--tow" aria-hidden>
                  <Flag size={14} strokeWidth={2.25} />
                </span>
                <div className="rescue-sheet__stop-body">
                  <div className="mission-task-card__stop-head">
                    <span className="rescue-sheet__stop-label">Điểm kéo xe về</span>
                    {towDistance && (
                      <span className="mission-task-card__distance mission-task-card__distance--tow">
                        {towDistance}
                      </span>
                    )}
                  </div>
                  <AddressMapLink
                    address={order.towDestination}
                    coords={order.towCoords}
                  />
                </div>
              </li>
            )}
          </ul>

          {(handlerDisplay.text || order.timestamp) && (
            <div className="grab-activity-row__footer">
              {handlerDisplay.text ? (
                <OrderHandlerLine display={handlerDisplay} />
              ) : (
                <p className="grab-activity-row__time">{formatTimestamp(order.timestamp)}</p>
              )}
            </div>
          )}

          {canAssign && onAssign && !showOfferActions && (
            <button
              type="button"
              className="quote-submit-btn grab-activity-row__assign-action"
              onClick={(e) => {
                e.stopPropagation();
                onAssign();
              }}
            >
              <span className="quote-submit-btn__text">Đổi tài xế</span>
            </button>
          )}
        </div>
      </div>
      {showOfferActions && (
        <div className="grab-activity-row__actions rescue-sheet__actions-row">
          {canAssign && onAssign && (
            <button
              type="button"
              className="rescue-sheet__action-btn rescue-sheet__action-btn--icon"
              onClick={onAssign}
              aria-label="Phân công tài xế khác"
              title="Phân công tài xế khác"
            >
              <ArrowLeftRight size={20} strokeWidth={1.75} />
            </button>
          )}
          <button
            type="button"
            className="rescue-sheet__action-btn rescue-sheet__action-btn--ghost"
            onClick={onReject}
          >
            Từ chối
          </button>
          <div className="mission-task-card__accept">
            <ProgressCountdownButton
              key={`${order.id}-${countdownSeconds}`}
              label="Nhận đơn"
              initialSeconds={countdownSeconds}
              disabled={acceptDisabled}
              onClick={() => onAccept?.()}
              onExpire={onExpire}
              expireDialog={{
                title: 'Hết thời gian nhận đơn',
                message: 'Đơn đã hết hạn nhận. Vui lòng chờ nhiệm vụ tiếp theo.',
                confirmLabel: 'Đã hiểu',
              }}
            />
          </div>
        </div>
      )}
    </article>
  );
};

export default ActivityOrderRow;
