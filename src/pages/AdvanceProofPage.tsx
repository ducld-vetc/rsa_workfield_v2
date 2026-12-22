import React from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import RescueCameraCapture from '../components/RescueCameraCapture';
import {
  canReplaceProof,
  confirmDriverAdvance,
  getDriverAdvance,
  getDriverAdvanceVersion,
  replaceDriverAdvanceProof,
  subscribeDriverAdvances,
} from '../data/driverAdvances';
import { RescueOrder } from '../types';

const AdvanceProofPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  useSyncExternalStore(subscribeDriverAdvances, getDriverAdvanceVersion);
  const item = getDriverAdvance(id ?? '');

  if (!item || (item.status !== 'pending' && !canReplaceProof(item))) {
    return <Navigate to="/advances" replace />;
  }

  const order = {
    id: item.id,
    plate: item.plate,
    address: item.orderId,
    brand: '',
    model: '',
    timestamp: item.createdAt,
    services: '',
    status: 'dang-cuu-ho',
    monthGroup: '',
  } as unknown as RescueOrder;

  const back = () => navigate(`/advances/${item.id}`, { replace: true });

  return (
    <RescueCameraCapture
      open
      order={order}
      guide={{
        code: 'A1',
        title: 'Ủy nhiệm chi',
        hint: 'Chụp ủy nhiệm chi hoặc chọn ảnh từ thư viện',
        overlay: 'receipt',
        progress: '1/1',
      }}
      onClose={back}
      onReserve={() => ({ close: true, guide: null })}
      onDrop={() => undefined}
      onCommit={(_shotId, dataUrl) => {
        const save = item.status === 'pending' ? confirmDriverAdvance : replaceDriverAdvanceProof;
        save(item.id, 'Ủy nhiệm chi', dataUrl);
        back();
      }}
    />
  );
};

export default AdvanceProofPage;
