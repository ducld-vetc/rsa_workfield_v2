/**
 * Thanh toán đơn cứu hộ trên app tài xế — mock store.
 * Nghiệp vụ: Confluence RSAC "a. Thanh toán đơn cứu hộ (Toàn phần)" + quyết định 07/12/2026:
 * - Tài xế chỉ thu FINAL (phần còn lại). Cọc chỉ phát sinh và thu trên CMS.
 * - Tài xế không sửa phí. Xác nhận tiền mặt là SUCCESS ngay, không chờ OSA.
 * - Giao dịch tạo từ app có payment_source = DRIVER_APP.
 * - Đổi tài xế: hủy giao dịch PENDING của tài xế cũ, giữ SUCCESS.
 * - Thu được trước khi hoàn thành cứu hộ.
 */
import { RescueOrder } from '../types';
import { MOCK_QUOTE_DRIVERS } from './mockQuoteResources';

export type PaymentType = 'DEPOSIT' | 'FINAL';
/** Cách thu tài xế chọn trên app */
export type PaymentKind = 'PUSH_ORDER' | 'QRCODE' | 'CASH';
export type PaymentTxnState = 'PENDING' | 'SUCCESS' | 'CANCELLED' | 'FAILED';
export type PaymentSource = 'CMS' | 'PUSH_ORDER' | 'DRIVER_APP';
/** payment_transaction.payment_method — Đẩy App để trống tới khi callback */
export type PaymentMethod = 'QRCODE' | 'CASH' | 'EWALLET' | 'CREDIT_CARD';
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export interface PaymentTxn {
  id: string;
  orderId: string;
  paymentType: PaymentType;
  kind: PaymentKind;
  amount: number;
  state: PaymentTxnState;
  paymentSource: PaymentSource;
  paymentMethod?: PaymentMethod;
  createdAt: number;
  createdByType: 'OSA' | 'DRIVER';
  createdById?: string;
  createdByName: string;
  qrCode?: string;
  qrExpireAt?: number;
  pushedAt?: number;
  lastCheckedAt?: number;
  photos?: string[];
  doneAt?: number;
  confirmedById?: string;
  cancelNote?: string;
}

export interface PaymentSummary {
  /** billable_total_amount */
  billable: number;
  depositPaid: number;
  /** Tổng amount SUCCESS trên đơn */
  paid: number;
  /** Tổng amount PENDING của FINAL */
  pending: number;
  /** Còn lại trên chi tiết đơn = billable − đã thanh toán */
  remaining: number;
  /** Số còn phải thu trên modal = còn lại − đang chờ */
  assignable: number;
  refund: number;
  status: PaymentStatus;
}

export const QR_TTL_MS = 15 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const AUTO_CHECK_MS = 5 * 1000;
export const AUTO_CHECK_WINDOW_MS = 10 * 60 * 1000;

export const KIND_LABEL: Record<PaymentKind, string> = {
  PUSH_ORDER: 'Ứng dụng VETC',
  QRCODE: 'QR',
  CASH: 'Tiền mặt',
};

export const TYPE_LABEL: Record<PaymentType, string> = {
  DEPOSIT: 'Cọc',
  FINAL: 'Còn lại',
};

export const STATE_LABEL: Record<PaymentTxnState, string> = {
  PENDING: 'Đang chờ',
  SUCCESS: 'Thành công',
  CANCELLED: 'Đã hủy',
  FAILED: 'Thất bại',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: 'Chưa thanh toán',
  PARTIALLY_PAID: 'Thanh toán một phần',
  PAID: 'Đã thanh toán',
};

let txns: PaymentTxn[] = [];
const seeded = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let seq = 0;

const emit = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

export const subscribePayments = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getPaymentsVersion = () => version;

const nextId = () => {
  seq += 1;
  return `pt-${Date.now().toString(36)}-${seq}`;
};

const randomQr = () =>
  `00020101021238570010A000000727${Math.random().toString(36).slice(2, 14).toUpperCase()}5303704`;

/** Cọc đã thu trên CMS — sinh một lần cho mỗi đơn có depositPaid. */
function ensureSeed(order: RescueOrder) {
  if (seeded.has(order.id)) return;
  seeded.add(order.id);
  if ((order.depositPaid ?? 0) <= 0) return;
  const at = Date.now() - 95 * 60 * 1000;
  txns = [
    ...txns,
    {
      id: `pt-seed-${order.id}`,
      orderId: order.id,
      paymentType: 'DEPOSIT',
      kind: 'QRCODE',
      amount: order.depositPaid ?? 0,
      state: 'SUCCESS',
      paymentSource: 'CMS',
      paymentMethod: 'QRCODE',
      createdAt: at,
      createdByType: 'OSA',
      createdByName: 'Tổng đài',
      doneAt: at + 4 * 60 * 1000,
    },
  ];
}

export function getBillable(order: RescueOrder): number | null {
  if (order.estimatedTotal == null) return null;
  return order.estimatedTotal + (order.extraCost ?? 0) + (order.vat ?? 0);
}

/** Đơn lẻ khách cá nhân mới thu tại hiện trường */
/** Đơn cứu hộ có phí phải thu là thu được tại hiện trường */
export function isCollectibleOrder(order: RescueOrder): boolean {
  return getBillable(order) != null;
}

/** Mã đơn và biển số, cùng cách hiển thị với các màn khác của app */
export function formatOrderHeading(order: RescueOrder): string {
  const clean = (v: string) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `${clean(order.orderCode ?? order.id)} · ${clean(order.plate)}`;
}

export function getOrderTxns(order: RescueOrder): PaymentTxn[] {
  ensureSeed(order);
  return txns
    .filter((t) => t.orderId === order.id)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Lịch sử trên app: chỉ giao dịch do tài xế tạo */
export function getDriverTxns(order: RescueOrder): PaymentTxn[] {
  return getOrderTxns(order).filter((t) => t.createdByType === 'DRIVER');
}

export function getTxn(id: string): PaymentTxn | undefined {
  return txns.find((t) => t.id === id);
}

const sum = (list: PaymentTxn[]) => list.reduce((acc, t) => acc + t.amount, 0);

export function getPaymentSummary(order: RescueOrder): PaymentSummary | null {
  const billable = getBillable(order);
  if (billable == null) return null;
  const list = getOrderTxns(order);
  const success = list.filter((t) => t.state === 'SUCCESS');
  const paid = sum(success);
  const depositPaid = sum(success.filter((t) => t.paymentType === 'DEPOSIT'));
  const pending = sum(list.filter((t) => t.state === 'PENDING' && t.paymentType === 'FINAL'));
  const remaining = Math.max(0, billable - paid);
  const assignable = Math.max(0, remaining - pending);
  const refund = Math.max(0, paid - billable);
  const status: PaymentStatus =
    paid >= billable ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
  return { billable, depositPaid, paid, pending, remaining, assignable, refund, status };
}

/**
 * Lý do không chọn được một cách thu; null là chọn được.
 * Một đơn được tạo nhiều giao dịch cùng phương thức, chỉ cần tổng không vượt số còn phải thu.
 */
export function kindBlockReason(order: RescueOrder, kind: PaymentKind): string | null {
  if (kind !== 'CASH' && (!order.customerPhone || !order.plate)) {
    return 'Đơn thiếu SĐT hoặc biển số. Liên hệ tổng đài';
  }
  return null;
}

export type CreateResult =
  | { ok: true; txn: PaymentTxn }
  | { ok: false; error: string };

export function validateAmount(amount: number, assignable: number): string | null {
  if (!amount || amount <= 0) return 'Nhập số tiền thanh toán lớn hơn 0';
  if (amount > assignable) return 'Số tiền không được lớn hơn số còn phải thu';
  return null;
}

export function createDriverTxn(
  order: RescueOrder,
  kind: PaymentKind,
  amount: number,
  driver: { id: string; name: string },
): CreateResult {
  const summary = getPaymentSummary(order);
  if (!summary) return { ok: false, error: 'Đơn chưa có phí phải thu' };
  const amountError = validateAmount(amount, summary.assignable);
  if (amountError) return { ok: false, error: amountError };
  const block = kindBlockReason(order, kind);
  if (block) return { ok: false, error: block };

  const now = Date.now();
  const txn: PaymentTxn = {
    id: nextId(),
    orderId: order.id,
    paymentType: 'FINAL',
    kind,
    amount,
    state: 'PENDING',
    paymentSource: 'DRIVER_APP',
    paymentMethod: kind === 'PUSH_ORDER' ? undefined : kind,
    createdAt: now,
    createdByType: 'DRIVER',
    createdById: driver.id,
    createdByName: driver.name,
    qrCode: kind === 'QRCODE' ? randomQr() : undefined,
    qrExpireAt: kind === 'QRCODE' ? now + QR_TTL_MS : undefined,
    pushedAt: kind === 'PUSH_ORDER' ? now : undefined,
    photos: kind === 'CASH' ? [] : undefined,
  };
  txns = [...txns, txn];
  emit();
  return { ok: true, txn };
}

const patchTxn = (id: string, patch: Partial<PaymentTxn>) => {
  txns = txns.map((t) => (t.id === id ? { ...t, ...patch } : t));
  emit();
};

export function canDriverCancel(txn: PaymentTxn, driverId: string): boolean {
  return txn.state === 'PENDING' && txn.createdByType === 'DRIVER' && txn.createdById === driverId;
}

export function cancelTxn(id: string, note?: string) {
  const txn = getTxn(id);
  if (!txn || txn.state !== 'PENDING') return;
  patchTxn(id, { state: 'CANCELLED', doneAt: Date.now(), cancelNote: note });
}

/** Phân công lại: hủy PENDING do tài xế khác tạo. SUCCESS giữ nguyên. */
export function cancelPendingOfOtherDrivers(orderId: string, newDriverId: string): number {
  const now = Date.now();
  let count = 0;
  txns = txns.map((t) => {
    if (
      t.orderId === orderId &&
      t.state === 'PENDING' &&
      t.createdByType === 'DRIVER' &&
      t.createdById !== newDriverId
    ) {
      count += 1;
      return { ...t, state: 'CANCELLED', doneAt: now, cancelNote: 'Đã hủy do đổi tài xế' };
    }
    return t;
  });
  if (count > 0) emit();
  return count;
}

export interface SuccessResult {
  /** Nghĩa vụ phần còn lại vừa đủ — điều kiện gửi tin mục 11 */
  completed: boolean;
  remaining: number;
}

function markSuccess(order: RescueOrder, id: string, patch: Partial<PaymentTxn>): SuccessResult {
  patchTxn(id, { state: 'SUCCESS', doneAt: Date.now(), ...patch });
  const summary = getPaymentSummary(order);
  const remaining = summary?.remaining ?? 0;
  return { completed: remaining === 0, remaining };
}

export function addCashPhoto(id: string, url: string) {
  const txn = getTxn(id);
  if (!txn) return;
  patchTxn(id, { photos: [...(txn.photos ?? []), url].slice(0, 5) });
}

export function removeCashPhoto(id: string, index: number) {
  const txn = getTxn(id);
  if (!txn) return;
  patchTxn(id, { photos: (txn.photos ?? []).filter((_, i) => i !== index) });
}

export function confirmCash(order: RescueOrder, id: string, driverId: string): SuccessResult | null {
  const txn = getTxn(id);
  if (!txn || txn.state !== 'PENDING' || txn.kind !== 'CASH') return null;
  if ((txn.photos?.length ?? 0) === 0) return null;
  return markSuccess(order, id, { confirmedById: driverId });
}

/** Mô phỏng callback Ecom: khách quét QR hoặc trả trên App */
export function simulateCustomerPaid(order: RescueOrder, id: string): SuccessResult | null {
  const txn = getTxn(id);
  if (!txn || txn.state !== 'PENDING' || txn.kind === 'CASH') return null;
  return markSuccess(order, id, {
    paymentMethod: txn.kind === 'QRCODE' ? 'QRCODE' : 'EWALLET',
  });
}

export function checkStatus(id: string) {
  patchTxn(id, { lastCheckedAt: Date.now() });
}

export function resendPush(id: string) {
  patchTxn(id, { pushedAt: Date.now() });
}

/** QR hết hạn: tạo lại mã trên cùng mã đơn Ecom, không sinh dòng mới (rule 7) */
export function regenerateQr(id: string) {
  patchTxn(id, { qrCode: randomQr(), qrExpireAt: Date.now() + QR_TTL_MS });
}

export function formatMoney(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

/** hh:mm dd/mm/yyyy */
export function formatDateTime(at: number): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Username người tạo giao dịch */
export function getCreatorUsername(txn: PaymentTxn): string {
  if (txn.createdByType === 'OSA') return 'tongdai';
  return MOCK_QUOTE_DRIVERS.find((d) => d.id === txn.createdById)?.username ?? txn.createdByName;
}

export function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function maskPhone(phone?: string): string {
  if (!phone) return '—';
  return phone.length > 6 ? `${phone.slice(0, 3)}***${phone.slice(-4)}` : phone;
}

const ORIGIN_KEY = 'rsa-driver-payment-origin';

/** Mở cụm màn Thanh toán, ghi nhớ màn gốc để nút trở lại về đúng chỗ */
export function paymentsEntry(orderId: string, query = ''): [string, { state: { paymentOrigin: string } }] {
  const origin = `${window.location.pathname}${window.location.search}`;
  // Mở Thanh toán đẩy thêm đúng 1 mục lịch sử; trong cụm /payments chỉ replace
  const historyLength = window.history.length + 1;
  sessionStorage.setItem(ORIGIN_KEY, JSON.stringify({ orderId, origin, historyLength }));
  return [`/payments/${orderId}${query}`, { state: { paymentOrigin: origin } }];
}

/**
 * Cách quay về màn đã mở Thanh toán của đơn này.
 * - 'back': mục lịch sử ngay trước đúng là màn gốc → lùi 1 bước.
 * - path: lịch sử đã lệch (reload, mở bằng link) → thay bằng màn gốc.
 * - null: không có màn gốc.
 */
export function getPaymentReturn(orderId: string): 'back' | string | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(ORIGIN_KEY) ?? 'null') as
      | { orderId: string; origin: string; historyLength?: number }
      | null;
    if (!raw || raw.orderId !== orderId) return null;
    return raw.historyLength === window.history.length ? 'back' : raw.origin;
  } catch {
    return null;
  }
}

export function clearPaymentOrigin() {
  sessionStorage.removeItem(ORIGIN_KEY);
}

const PENDING_PAYMENT_KEY = 'rsa-driver-pending-payment';

/** Mốc nhắc sau "Hoàn thành cứu hộ" */
export function markPendingPayment(orderId: string) {
  sessionStorage.setItem(PENDING_PAYMENT_KEY, orderId);
}

export function consumePendingPayment(): string | null {
  const id = sessionStorage.getItem(PENDING_PAYMENT_KEY);
  if (id) sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  return id;
}
