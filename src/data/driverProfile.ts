/** Hồ sơ tài xế. Trường và luật kiểm tra theo Chi tiết nhân viên trên CMS Provider. */

export const PROFILE_DOC_TYPES = ['Bằng lái', 'Chứng chỉ vận hành cẩu'] as const;
export type ProfileDocType = (typeof PROFILE_DOC_TYPES)[number];

export const LICENSE_CLASSES = [
  'B1', 'B2', 'B', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE', 'FB2', 'FC',
];

/** Số ngày trước hạn thì bắt đầu cảnh báo */
const DOC_WARN_DAYS = 30;

/** Mỗi loại giấy tờ chỉ có một bản hiệu lực */
export interface ProfileDoc {
  type: ProfileDocType;
  number: string;
  /** Hạng, chỉ dùng cho bằng lái */
  docClass?: string;
  issuedAt: string;
  expiryAt: string;
  fileName: string;
  fileUrl?: string;
  /** File tải lên là ảnh, xem trước được */
  isImage?: boolean;
}

/** Phần tài xế tự sửa được */
export interface EditableProfile {
  fullname: string;
  phone: string;
  cccd: string;
  email: string;
  address: string;
  docs: ProfileDoc[];
}

export interface DriverProfile extends EditableProfile {
  driverId: string;
  code: string;
  username: string;
  orgName: string;
  stationName: string;
  contractType: string;
  joinedAt: string;
}

export const MOCK_DRIVER_PROFILES: DriverProfile[] = [
  {
    driverId: 'd1',
    code: 'NV0201',
    username: 'hung.nguyen',
    fullname: 'Nguyễn Văn Hùng',
    phone: '0912345678',
    cccd: '001085012345',
    email: 'hung.nguyen@example.com',
    address: '12 Tam Trinh, Hoàng Mai, Hà Nội',
    orgName: 'Chi nhánh Hà Nội',
    stationName: 'Trạm Hoàng Mai',
    contractType: 'Toàn thời gian',
    joinedAt: '01/06/2021',
    docs: [
      {
        type: 'Bằng lái',
        number: '010100000006',
        docClass: 'C',
        issuedAt: '01/06/2024',
        expiryAt: '01/06/2029',
        fileName: 'bang-lai-nv0201.pdf',
      },
      {
        type: 'Chứng chỉ vận hành cẩu',
        number: 'CC-0006',
        issuedAt: '10/01/2022',
        expiryAt: '10/01/2027',
        fileName: 'chung-chi-cau-nv0201.pdf',
      },
    ],
  },
  {
    driverId: 'd2',
    code: 'NV0202',
    username: 'tuan.tran',
    fullname: 'Trần Minh Tuấn',
    phone: '0987654321',
    cccd: '001090054321',
    email: '',
    address: '',
    orgName: 'Chi nhánh Hà Nội',
    stationName: 'Trạm Hoàng Mai',
    contractType: 'Bán thời gian',
    joinedAt: '15/03/2023',
    docs: [],
  },
  {
    driverId: 'd3',
    code: 'NV0203',
    username: 'mai.le',
    fullname: 'Lê Thị Mai',
    phone: '0909123456',
    cccd: '001192067890',
    email: 'mai.le@example.com',
    address: '45 Quang Trung, Hà Đông, Hà Nội',
    orgName: 'Chi nhánh Hà Nội',
    stationName: 'Trạm Hà Đông',
    contractType: 'Toàn thời gian',
    joinedAt: '20/09/2022',
    docs: [
      {
        type: 'Bằng lái',
        number: '010100000009',
        docClass: 'B2',
        issuedAt: '05/11/2016',
        expiryAt: '05/11/2026',
        fileName: 'bang-lai-nv0203.pdf',
      },
    ],
  },
];

export const editableOf = (profile: DriverProfile): EditableProfile => ({
  fullname: profile.fullname,
  phone: profile.phone,
  cccd: profile.cccd,
  email: profile.email,
  address: profile.address,
  docs: profile.docs,
});

export const initialsOf = (fullname: string): string => {
  const words = fullname.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = words.length > 1 ? words[0][0] : '';
  return `${first}${words[words.length - 1][0]}`.toUpperCase();
};

export const normalizeProfilePhone = (raw: string): string =>
  raw.replace(/[\s.\-()]/g, '').replace(/^\+84/, '0');

/** Đưa về đúng dạng sẽ lưu, để so sánh và lưu cùng một giá trị */
export const cleanProfile = (form: EditableProfile): EditableProfile => ({
  fullname: form.fullname.trim().replace(/\s+/g, ' '),
  phone: normalizeProfilePhone(form.phone),
  cccd: form.cccd.trim(),
  email: form.email.trim(),
  address: form.address.trim(),
  docs: form.docs,
});

/** Tự chèn dấu / khi gõ ngày: 01062029 → 01/06/2029 */
export const formatDateInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
};

export const parseDate = (value: string): Date | null => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  const valid =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return valid ? date : null;
};

export const docDueAlert = (
  expiryAt: string,
  now = new Date(),
): { level: 'hard' | 'warn'; text: string } | null => {
  const expiry = parseDate(expiryAt);
  if (!expiry) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((expiry.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return { level: 'hard', text: `Quá hạn ${Math.abs(days)} ngày` };
  if (days <= DOC_WARN_DAYS) return { level: 'warn', text: `Còn ${days} ngày` };
  return null;
};

export type ProfileErrors = Partial<Record<Exclude<keyof EditableProfile, 'docs'>, string>>;

export const validateProfile = (
  form: EditableProfile,
  phoneTaken: (phone: string) => boolean,
): ProfileErrors => {
  const errors: ProfileErrors = {};
  if (form.fullname.length < 2 || form.fullname.length > 100) {
    errors.fullname = 'Họ tên từ 2 đến 100 ký tự';
  }
  if (!/^0\d{9}$/.test(form.phone)) {
    errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
  } else if (phoneTaken(form.phone)) {
    errors.phone = 'Số điện thoại đã được nhân sự khác sử dụng';
  }
  if (form.cccd && !/^\d{12}$/.test(form.cccd)) errors.cccd = 'CCCD gồm 12 chữ số';
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = 'Email không đúng định dạng';
  }
  return errors;
};

export type DocErrors = Partial<Record<'number' | 'docClass' | 'issuedAt' | 'expiryAt', string>>;

export const validateDoc = (doc: ProfileDoc): DocErrors => {
  const errors: DocErrors = {};
  if (!doc.number.trim()) errors.number = 'Nhập số giấy tờ';
  if (doc.type === 'Bằng lái' && !doc.docClass) errors.docClass = 'Chọn hạng bằng lái';
  const issued = parseDate(doc.issuedAt);
  const expiry = parseDate(doc.expiryAt);
  if (doc.issuedAt && !issued) errors.issuedAt = 'Ngày không hợp lệ';
  if (!expiry) errors.expiryAt = doc.expiryAt ? 'Ngày không hợp lệ' : 'Nhập ngày hết hạn';
  else if (issued && expiry <= issued) errors.expiryAt = 'Phải sau ngày cấp';
  return errors;
};
