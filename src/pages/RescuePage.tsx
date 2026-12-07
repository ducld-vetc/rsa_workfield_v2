import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Camera,
  Flag,
  Headset,
  MapPin,
  Moon,
  Navigation,
  Phone,
  Banknote,
  Siren,
} from 'lucide-react';
import RatingSheet from '../components/RatingSheet';
import { AcceptOdoSheet, CompleteRescueSheet, CompleteRescueInput } from '../components/RescueOdoSheet';
import RescueMap from '../components/RescueMap';
import AddressMapLink from '../components/AddressMapLink';
import { useExpandSheet } from '../hooks/useExpandSheet';
import MainShell from '../layouts/MainShell';
import { useApp } from '../context/AppContext';
import { DlsStatusBadge } from '@dls/components';
import { JOB_STAGE_LABELS, JobStage, RescueOrder } from '../types';
import { consumePendingPayment, getPaymentSummary, isCollectibleOrder, markPendingPayment, paymentsEntry } from '../data/payments';
import { getRescueEmptyCopy, getRescueTabActiveJob, isMissionOfferedToMe } from '../utils/orderHandler';
import {
  consumePendingRating,
  getStageAction,
  isProcessSetComplete,
  markPendingRating,
  rescueCameraPath,
} from '../utils/rescueStage';

const MOCK_CUSTOMER_PHONE = '1900123456';
const MOCK_CSKH_PHONE = '19001888';

function getStageChipLabel(stage: JobStage, hasTow: boolean): string {
  if (stage === 'dang-di-chuyen') return 'Đang tới điểm';
  if (stage === 'dang-keo' && hasTow) return 'Đang kéo xe về';
  if (stage === 'da-keo-toi') return 'Đã kéo tới điểm';
  return JOB_STAGE_LABELS[stage];
}

function getStageChipVariant(stage: JobStage): 'success' | 'info' | 'warning' | 'neutral' {
  if (stage === 'dang-keo' || stage === 'da-keo-toi') return 'info';
  if (stage === 'da-den-diem' || stage === 'da-nhan' || stage === 'dang-di-chuyen') return 'warning';
  if (stage === 'hoan-thanh') return 'neutral';
  return 'success';
}

function formatPlateDisplay(plate: string): string {
  return plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function getCustomerPhone(order: RescueOrder): string {
  return order.customerPhone ?? MOCK_CUSTOMER_PHONE;
}

type SecondaryAction = {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
};

function getSecondaryActions(
  stage: JobStage,
  order: RescueOrder,
  navigate: ReturnType<typeof useNavigate>,
): SecondaryAction[] {
  const camera = (set: 'A' | 'B' | 'C', label: string): SecondaryAction => ({
    label,
    icon: <Camera size={20} strokeWidth={1.75} />,
    onClick: () => navigate(rescueCameraPath(order.id, set)),
  });
  // Tài xế chỉ thu phần còn lại, không sửa phí. Thu được ở mọi giai đoạn.
  // Luôn hiện để xem thanh toán; chỉ thu được khi đơn thu tại hiện trường
  const collect: SecondaryAction[] = [{
    label: 'Thanh toán',
    icon: <Banknote size={20} strokeWidth={1.75} />,
    onClick: () => navigate(...paymentsEntry(order.id)),
  }];

  if (stage === 'da-den-diem') return [camera('A', 'Xem lại bộ ảnh A'), ...collect];
  if (stage === 'dang-keo') return [camera('B', 'Xem lại bộ ảnh B'), ...collect];
  return collect;
}

const RescuePage: React.FC = () => {
  const navigate = useNavigate();
  // Vuốt sheet lên: sheet cao dần, bản đồ thu lại, mở hẳn thì vào Chi tiết đơn
  const detailIdRef = React.useRef<string | null>(null);
  const openDetail = React.useCallback(() => {
    if (detailIdRef.current) navigate(`/orders/${detailIdRef.current}`);
  }, [navigate]);
  const sheet = useExpandSheet(openDetail);
  const {
    orders,
    updateOrder,
    driverRole,
    readyForRescue,
    setReadyForRescue,
    currentDriverId,
    poorConnection,
  } = useApp();
  const [ratingOpen, setRatingOpen] = React.useState(false);
  const [completeOpen, setCompleteOpen] = React.useState(false);
  const [startOdoOpen, setStartOdoOpen] = React.useState(false);
  const handleRating = () => setRatingOpen(false);

  React.useEffect(() => {
    // Mốc nhắc sau "Hoàn thành cứu hộ": còn tiền thì mở màn thu trước, đánh giá sau
    const payOrderId = consumePendingPayment();
    const payOrder = payOrderId ? orders.find((o) => o.id === payOrderId) : undefined;
    if (payOrder && (getPaymentSummary(payOrder)?.remaining ?? 0) > 0) {
      navigate(...paymentsEntry(payOrder.id, '?from=complete'));
      return;
    }
    if (consumePendingRating()) setRatingOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (driverRole === 'quote-only') {
    return <Navigate to="/quotes" replace />;
  }

  const activeJob = getRescueTabActiveJob(orders, driverRole, currentDriverId);
  const pendingCount = orders.filter((order) => isMissionOfferedToMe(order, currentDriverId)).length;

  if (!activeJob) {
    const emptyCopy = getRescueEmptyCopy(driverRole, readyForRescue, pendingCount);
    const isNotReady = emptyCopy.state === 'not-ready';

    const handleEmptyCta = () => {
      if (emptyCopy.action === 'go-online') {
        setReadyForRescue(true);
        return;
      }
      navigate('/manage');
    };

    return (
      <MainShell>
        <div className={`rescue-empty rescue-empty--${emptyCopy.state}`}>
          <div className="rescue-empty__map">
            <RescueMap />
            {!isNotReady && (
              <div
                className={`rescue-empty__ready-pill${poorConnection ? ' rescue-empty__ready-pill--poor' : ''}`}
                role="status"
              >
                <span className="rescue-empty__ready-pill-dot" aria-hidden />
                {poorConnection ? 'Kết nối yếu' : 'Sẵn sàng nhận đơn'}
              </div>
            )}
          </div>

          <div className="rescue-empty__sheet">
            <div
              className={`rescue-empty__icon-wrap rescue-empty__icon-wrap--${emptyCopy.state}`}
            >
              {isNotReady ? (
                <Moon size={28} strokeWidth={1.75} />
              ) : (
                <Siren size={28} strokeWidth={1.75} />
              )}
            </div>
            <h2>{emptyCopy.title}</h2>
            <p>{emptyCopy.description}</p>

            <button
              type="button"
              className={
                isNotReady
                  ? 'grab-online-btn rescue-empty__go-online'
                  : 'grab-btn-accept rescue-empty__cta'
              }
              onClick={handleEmptyCta}
            >
              {emptyCopy.cta}
            </button>
          </div>
        </div>
        <RatingSheet open={ratingOpen} onClose={handleRating} onSubmit={handleRating} />
      </MainShell>
    );
  }

  const stage = activeJob.jobStage ?? 'da-nhan';
  const hasTow = Boolean(activeJob.towDestination);
  const processPhotosDone = isProcessSetComplete(activeJob);
  const action = getStageAction(stage, hasTow, processPhotosDone);
  const secondaryActions = getSecondaryActions(stage, activeJob, navigate);
  const customerPhone = getCustomerPhone(activeJob);

  const advanceStage = () => {
    if (action.needsStartOdo) {
      setStartOdoOpen(true);
      return;
    }
    if (action.captureOnly && action.photoSet) {
      navigate(rescueCameraPath(activeJob.id, action.photoSet, true));
      return;
    }
    if (action.needsCompleteSheet) {
      setCompleteOpen(true);
      return;
    }
    if (!action.next) return;
    updateOrder(activeJob.id, { jobStage: action.next });
    if (action.photoSet) navigate(rescueCameraPath(activeJob.id, action.photoSet, true));
  };

  const confirmStartMove = (odoKm: string) => {
    updateOrder(activeJob.id, { startOdoKm: odoKm, jobStage: 'dang-di-chuyen' });
    setStartOdoOpen(false);
  };

  const confirmComplete = (input: CompleteRescueInput) => {
    updateOrder(activeJob.id, {
      jobStage: 'hoan-thanh',
      status: 'hoan-thanh',
      endOdoKm: input.endOdoKm,
      returnToWorkshop: input.returnToWorkshop,
      workshopName: input.workshopName,
    });
    setCompleteOpen(false);
    markPendingRating();
    if (isCollectibleOrder(activeJob)) markPendingPayment(activeJob.id);
    navigate(rescueCameraPath(activeJob.id, 'C', true));
  };

  const etaLabel =
    activeJob.etaMinutes != null && activeJob.distanceKm != null
      ? `${activeJob.etaMinutes} phút · ${activeJob.distanceKm} km`
      : activeJob.etaTime
        ? `ETA ${activeJob.etaTime}`
        : null;

  detailIdRef.current = activeJob.id;

  return (
    <MainShell>
      <div className="rescue-live" ref={sheet.containerRef}>
        <div className="rescue-live__map">
          <div className="rescue-live__map-inner" ref={sheet.mapRef}>
            <RescueMap order={activeJob} />
          </div>
          {poorConnection && (
            <p className="rescue-live__connection" role="status">
              Kết nối yếu
            </p>
          )}

          <a
            className="rescue-live__cskh-btn"
            href={`tel:${MOCK_CSKH_PHONE}`}
            aria-label="Gọi CSKH"
          >
            <Headset size={18} strokeWidth={2} />
          </a>

          <div className="rescue-map-tools rescue-map-tools--bottom">
            {etaLabel && (
              <div className="rescue-live__route-pill">
                <Navigation size={14} />
                {etaLabel}
              </div>
            )}
            <button
              type="button"
              className="rescue-live__nav-fab"
              onClick={() => navigate(`/jobs/${activeJob.id}/map`)}
            >
              <Navigation size={18} />
              Chỉ đường
            </button>
          </div>
        </div>

        <div className="rescue-sheet rescue-sheet--swipeable" ref={sheet.sheetRef} {...sheet.sheetHandlers}>
          <button
            type="button"
            className="rescue-sheet__grabber"
            onClick={sheet.expand}
            aria-label="Vuốt lên để xem chi tiết đơn"
          >
            <span aria-hidden />
          </button>
          <div className="rescue-sheet__head">
            <div className="rescue-sheet__identity">
              <DlsStatusBadge label="Đang cứu hộ" variant="success" showDot={false} />
              <h2 className="rescue-sheet__plate">{formatPlateDisplay(activeJob.plate)}</h2>
              <p className="rescue-sheet__vehicle">
                {activeJob.brand} {activeJob.model}
                {activeJob.condition ? ` · ${activeJob.condition}` : ''}
              </p>
            </div>
            <div className="rescue-sheet__head-aside">
              <DlsStatusBadge
                label={getStageChipLabel(stage, hasTow)}
                variant={getStageChipVariant(stage)}
                showDot={false}
              />
              <a
                className="rescue-sheet__call-btn"
                href={`tel:${customerPhone}`}
                aria-label="Gọi khách hàng"
              >
                <Phone size={20} strokeWidth={2} />
              </a>
            </div>
          </div>

          <ul className="rescue-sheet__stops">
            <li className="rescue-sheet__stop">
              <span className="rescue-sheet__stop-icon rescue-sheet__stop-icon--pickup" aria-hidden>
                <MapPin size={15} strokeWidth={2.25} />
              </span>
              <div className="rescue-sheet__stop-body">
                <span className="rescue-sheet__stop-label">Điểm cứu hộ</span>
                <AddressMapLink
                  address={activeJob.address}
                  coords={activeJob.pickupCoords}
                />
              </div>
            </li>
            {activeJob.towDestination && (
              <li className="rescue-sheet__stop">
                <span className="rescue-sheet__stop-icon rescue-sheet__stop-icon--tow" aria-hidden>
                  <Flag size={14} strokeWidth={2.25} />
                </span>
                <div className="rescue-sheet__stop-body">
                  <span className="rescue-sheet__stop-label">Điểm kéo xe về</span>
                  <AddressMapLink
                    address={activeJob.towDestination}
                    coords={activeJob.towCoords}
                  />
                </div>
              </li>
            )}
          </ul>

          <div className="rescue-sheet__actions-row">
            {secondaryActions.map((item) => (
              <button
                key={item.label}
                type="button"
                className="rescue-sheet__action-btn rescue-sheet__action-btn--icon"
                onClick={item.onClick}
                aria-label={item.label}
              >
                {item.icon}
              </button>
            ))}
            {stage !== 'hoan-thanh' && (
              <button
                type="button"
                className="grab-btn-accept rescue-sheet__action-btn--primary"
                onClick={advanceStage}
              >
                {action.label}
              </button>
            )}
          </div>
        </div>
      </div>

      <AcceptOdoSheet
        open={startOdoOpen}
        initialOdo={activeJob.startOdoKm}
        onClose={() => setStartOdoOpen(false)}
        onConfirm={confirmStartMove}
      />
      <CompleteRescueSheet
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        onConfirm={confirmComplete}
      />
      <RatingSheet open={ratingOpen} onClose={handleRating} onSubmit={handleRating} />
    </MainShell>
  );
};

export default RescuePage;
