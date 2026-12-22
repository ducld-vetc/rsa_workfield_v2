// Đồng nhất với CMS Admin (rsa-design/data/advanceRequestStore.ts):
// CMS chỉ nhập Người tạm ứng, Tên chủ tài khoản, Số tiền, Ghi chú, QR chuyển khoản, CCCD 2 mặt.
export type DriverAdvanceStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface DriverAdvance {
  id: string;
  orderId: string;
  plate: string;
  requestedAmount: number;
  actualAmount: number | null;
  status: DriverAdvanceStatus;
  note: string;
  rejectReason: string;
  accountHolder: string;
  qrUrl: string;
  cccdFrontUrl: string;
  cccdBackUrl: string;
  proofLabel: string;
  proofUrl: string;
  requestedBy: string;
  createdAt: string;
  updatedAt: string;
  /** Lần chỉnh sửa gần nhất trên CMS; status = trạng thái của yêu cầu lúc được sửa */
  edited?: { at: string; previousAmount: number; status: 'pending' | 'confirmed' };
  /** Đề nghị thanh toán của đơn đã duyệt (Chờ thanh toán / Đã thanh toán) → không đổi được ủy nhiệm chi */
  paymentApproved?: boolean;
}

export const DRIVER_STATUS_LABEL: Record<DriverAdvanceStatus, string> = {
  pending: 'Chờ xử lý',
  confirmed: 'Đã tạm ứng',
  rejected: 'Từ chối',
  cancelled: 'Đã hủy',
};

export const ADVANCE_REJECT_REASONS = [
  'Không đủ số dư để ứng',
  'Sai thông tin thụ hưởng',
  'Yêu cầu trùng hoặc đã ứng',
  'Không thuộc phạm vi được ứng',
  'Lý do khác',
];

export const advanceTransferContent = (orderId: string) => `${orderId} TAM UNG`;

const QR_IMAGE = 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&h=600&fit=crop';
const CCCD_FRONT = 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=800&h=600&fit=crop';
const CCCD_BACK = 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&h=600&fit=crop';

const nowLabel = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const listeners = new Set<() => void>();
let advances: DriverAdvance[] = [
  {
    id: 'adv-pending',
    orderId: 'RS12602020002',
    plate: '30F-42275',
    requestedAmount: 200000,
    actualAmount: null,
    status: 'pending',
    note: 'Hoàn phần khách đã cọc dư',
    rejectReason: '',
    accountHolder: 'NGUYEN VAN LOC',
    qrUrl: QR_IMAGE,
    cccdFrontUrl: CCCD_FRONT,
    cccdBackUrl: CCCD_BACK,
    proofLabel: '',
    proofUrl: '',
    requestedBy: 'Nguyễn Thị Lan · OSA',
    createdAt: '23/11/2026 09:15',
    updatedAt: '23/11/2026 09:15',
  },
  {
    id: 'adv-ncc',
    orderId: 'RS12607020001',
    plate: '30A-12345',
    requestedAmount: 400000,
    actualAmount: null,
    status: 'pending',
    note: 'Trạm yêu cầu thu trước khi xuất hóa đơn',
    rejectReason: '',
    accountHolder: 'TRAM CUU HO LONG BIEN',
    qrUrl: QR_IMAGE,
    cccdFrontUrl: '',
    cccdBackUrl: '',
    proofLabel: '',
    proofUrl: '',
    requestedBy: 'Trần Văn Hùng · OSA',
    createdAt: '23/11/2026 10:05',
    updatedAt: '23/11/2026 10:20',
    edited: { at: '23/11/2026 10:20', previousAmount: 4000000, status: 'pending' },
  },
  {
    id: 'adv-done',
    orderId: 'RS12607020003',
    plate: '29B-88888',
    requestedAmount: 400000,
    actualAmount: 400000,
    status: 'confirmed',
    note: 'Ứng chi phí kéo xe tại hiện trường',
    rejectReason: '',
    accountHolder: 'TRAM CUU HO CAU GIAY',
    qrUrl: QR_IMAGE,
    cccdFrontUrl: CCCD_FRONT,
    cccdBackUrl: '',
    proofLabel: 'UNC_tam_ung.jpg',
    proofUrl: QR_IMAGE,
    requestedBy: 'Nguyễn Thị Lan · OSA',
    createdAt: '22/11/2026 16:40',
    updatedAt: '22/11/2026 17:30',
    edited: { at: '22/11/2026 17:30', previousAmount: 40000, status: 'confirmed' },
  },
  {
    id: 'adv-approved',
    orderId: 'RS12607020005',
    plate: '30G-13579',
    requestedAmount: 400000,
    actualAmount: 400000,
    status: 'confirmed',
    note: 'Ứng chi phí kéo xe tại hiện trường',
    rejectReason: '',
    accountHolder: 'TRAM CUU HO CAU GIAY',
    qrUrl: QR_IMAGE,
    cccdFrontUrl: CCCD_FRONT,
    cccdBackUrl: '',
    proofLabel: 'UNC_tam_ung.jpg',
    proofUrl: QR_IMAGE,
    requestedBy: 'Nguyễn Thị Lan · OSA',
    createdAt: '21/11/2026 09:15',
    updatedAt: '21/11/2026 09:40',
    paymentApproved: true,
  },
  {
    id: 'adv-cancel',
    orderId: 'RS12607020004',
    plate: '51H-24680',
    requestedAmount: 150000,
    actualAmount: null,
    status: 'cancelled',
    note: '',
    rejectReason: '',
    accountHolder: 'PHAM VAN TOAN',
    qrUrl: QR_IMAGE,
    cccdFrontUrl: '',
    cccdBackUrl: '',
    proofLabel: '',
    proofUrl: '',
    requestedBy: 'Trần Văn Hùng · OSA',
    createdAt: '22/11/2026 14:10',
    updatedAt: '22/11/2026 14:30',
  },
];
let version = 0;

const emit = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

export const subscribeDriverAdvances = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getDriverAdvanceVersion = () => version;

// App không hiển thị yêu cầu Đã hủy trong danh sách (giống bảng Danh sách tạm ứng trên CMS)
export const listDriverAdvances = () => advances.filter((item) => item.status !== 'cancelled');

export const getDriverAdvance = (id: string) => advances.find((item) => item.id === id);

export const confirmDriverAdvance = (id: string, proofLabel: string, proofUrl: string) => {
  advances = advances.map((item) =>
    item.id === id && item.status === 'pending'
      ? { ...item, status: 'confirmed', actualAmount: item.requestedAmount, proofLabel, proofUrl, updatedAt: nowLabel() }
      : item
  );
  emit();
};

export const canReplaceProof = (item: DriverAdvance) => item.status === 'confirmed' && !item.paymentApproved;

export const replaceDriverAdvanceProof = (id: string, proofLabel: string, proofUrl: string) => {
  advances = advances.map((item) =>
    item.id === id && canReplaceProof(item)
      ? { ...item, proofLabel, proofUrl, updatedAt: nowLabel() }
      : item
  );
  emit();
};

export const rejectDriverAdvance = (id: string, rejectReason: string) => {
  advances = advances.map((item) =>
    item.id === id && item.status === 'pending'
      ? { ...item, status: 'rejected', rejectReason, updatedAt: nowLabel() }
      : item
  );
  emit();
};
