import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DlsHomeIndicator } from '@dls/components';
import ProfileDocSheet from '../components/ProfileDocSheet';
import ProfileFieldSheet, { ContactField, ContactKey } from '../components/ProfileFieldSheet';
import StaffOtpSheet from '../components/StaffOtpSheet';
import { useApp } from '../context/AppContext';
import {
  cleanProfile,
  docDueAlert,
  EditableProfile,
  editableOf,
  PROFILE_DOC_TYPES,
  ProfileDoc,
  ProfileDocType,
  validateProfile,
} from '../data/driverProfile';
import MainShell from '../layouts/MainShell';
import { DRIVER_ROLE_LABELS } from '../types';
import { clearStaffOtpSession } from '../utils/staffOtp';

const CONTACT_FIELDS: ContactField[] = [
  { key: 'fullname', label: 'Họ và tên', placeholder: 'Nhập họ và tên', required: true },
  {
    key: 'phone',
    label: 'Số điện thoại',
    placeholder: 'Nhập số điện thoại',
    required: true,
    inputMode: 'tel',
    hint: 'Đổi số cần xác thực OTP gửi tới số mới.',
    submitLabel: 'Gửi mã OTP',
  },
  { key: 'cccd', label: 'CCCD', placeholder: '12 chữ số', inputMode: 'numeric' },
  { key: 'email', label: 'Email', placeholder: 'Nhập email', inputMode: 'email' },
  { key: 'address', label: 'Địa chỉ', placeholder: 'Số nhà, đường, phường, quận' },
];

const emptyDoc = (type: ProfileDocType): ProfileDoc => ({
  type,
  number: '',
  issuedAt: '',
  expiryAt: '',
  fileName: '',
});

const ProfileForm: React.FC = () => {
  const navigate = useNavigate();
  const { driverProfile, updateDriverProfile, isDriverPhoneTaken, driverRole } = useApp();
  const [editingField, setEditingField] = React.useState<ContactField | null>(null);
  const [editingDoc, setEditingDoc] = React.useState<ProfileDoc | null>(null);
  /** Số mới đang chờ OTP, chưa ghi vào hồ sơ */
  const [pendingPhone, setPendingPhone] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ text: string } | null>(null);

  const profile = editableOf(driverProfile);
  const licenseMissing =
    (driverRole === 'quote-rescue' || driverRole === 'rescue-only') &&
    !profile.docs.some((doc) => doc.type === 'Bằng lái');

  React.useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const persist = (patch: Partial<EditableProfile>, label: string) => {
    updateDriverProfile({ ...profile, ...patch });
    setNotice({ text: `Đã lưu ${label}.` });
  };

  const withField = (key: ContactKey, value: string) => cleanProfile({ ...profile, [key]: value });

  const saveField = (field: ContactField, raw: string) => {
    const value = withField(field.key, raw)[field.key];
    setEditingField(null);
    if (value === profile[field.key]) return;
    if (field.key === 'phone') setPendingPhone(value);
    else persist({ [field.key]: value }, field.label);
  };

  const saveDoc = (doc: ProfileDoc) => {
    persist({ docs: [...profile.docs.filter((item) => item.type !== doc.type), doc] }, doc.type);
    setEditingDoc(null);
  };

  const closeOtp = () => {
    setPendingPhone(null);
    clearStaffOtpSession();
  };

  const workFacts: [string, string][] = [
    ['Tên đăng nhập', driverProfile.username],
    ['Vai trò', DRIVER_ROLE_LABELS[driverRole]],
    ['Đơn vị', driverProfile.orgName],
    ['Trạm cứu hộ', driverProfile.stationName],
    ['Loại hợp đồng', driverProfile.contractType],
    ['Ngày vào', driverProfile.joinedAt],
  ];

  return (
    <MainShell hideTab>
      <div className="drv-vehicle-page drv-profile-page">
        <header className="grab-page-header">
          <div className="drv-vehicle-header__main">
            <button
              type="button"
              className="drv-vehicle-back"
              onClick={() => navigate('/settings')}
              aria-label="Quay lại"
            >
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <h1>Thông tin cá nhân</h1>
          </div>
        </header>

        <div className="drv-vehicle-page__scroll drv-form-scroll drv-profile-scroll">
          <section className="drv-form-section">
            <h2>Thông tin liên hệ</h2>
            <div className="drv-profile-rows">
              {CONTACT_FIELDS.map((field) => (
                <button
                  key={field.key}
                  type="button"
                  className="drv-profile-row"
                  onClick={() => setEditingField(field)}
                  aria-label={`Sửa ${field.label}: ${profile[field.key] || 'chưa có'}`}
                >
                  <span className="drv-profile-row__label">{field.label}</span>
                  {profile[field.key] ? (
                    <span className="drv-profile-row__value">{profile[field.key]}</span>
                  ) : (
                    <span className="drv-profile-row__value drv-profile-row__add">Thêm</span>
                  )}
                  <ChevronRight size={18} aria-hidden />
                </button>
              ))}
            </div>
          </section>

          <section className="drv-form-section">
            <h2>Giấy tờ và chứng chỉ</h2>
            <div className="drv-profile-rows">
              {PROFILE_DOC_TYPES.map((type) => {
                const doc = profile.docs.find((item) => item.type === type);
                const status = doc
                  ? (docDueAlert(doc.expiryAt) ?? { level: 'info', text: 'Còn hạn' })
                  : { level: 'none', text: 'Chưa có' };
                return (
                  <button
                    key={type}
                    type="button"
                    className="drv-profile-row"
                    onClick={() => setEditingDoc(doc ?? emptyDoc(type))}
                    aria-label={`Sửa ${type}: ${status.text}`}
                  >
                    <span className="drv-profile-row__label">{type}</span>
                    <span className="drv-profile-row__value">
                      <span className={`drv-alert-chip drv-alert-chip--${status.level}`}>{status.text}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden />
                  </button>
                );
              })}
            </div>
            {licenseMissing && (
              <p className="drv-profile-warn">Bạn chưa khai báo bằng lái, vui lòng bổ sung.</p>
            )}
          </section>

          <section className="drv-form-section">
            <h2>Thông tin công việc</h2>
            <dl className="drv-profile-rows">
              {workFacts.map(([label, value]) => (
                <div key={label} className="drv-profile-row drv-profile-row--static">
                  <dt className="drv-profile-row__label">{label}</dt>
                  <dd className="drv-profile-row__value">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <p className="drv-profile-hint">Cần thay đổi phần này, vui lòng liên hệ quản lý trạm.</p>
          </section>
        </div>

        {notice && (
          <p className="drv-profile-toast" role="status">
            <Check size={18} strokeWidth={2.5} aria-hidden />
            {notice.text}
          </p>
        )}
      </div>

      {editingField && (
        <ProfileFieldSheet
          field={editingField}
          value={profile[editingField.key]}
          validate={(value) =>
            validateProfile(withField(editingField.key, value), isDriverPhoneTaken)[editingField.key]
          }
          onClose={() => setEditingField(null)}
          onSave={(value) => saveField(editingField, value)}
        />
      )}

      {editingDoc && (
        <ProfileDocSheet
          doc={editingDoc}
          onClose={() => setEditingDoc(null)}
          onSave={saveDoc}
        />
      )}

      <StaffOtpSheet
        open={pendingPhone !== null}
        phone={pendingPhone ?? ''}
        purpose="change-phone"
        title="Xác thực số điện thoại mới"
        onClose={closeOtp}
        onVerified={() => {
          if (pendingPhone) persist({ phone: pendingPhone }, 'Số điện thoại');
          closeOtp();
        }}
      />

      <DlsHomeIndicator />
    </MainShell>
  );
};

/** Đổi tài khoản thì nạp lại form theo hồ sơ mới */
const ProfilePage: React.FC = () => {
  const { currentDriverId } = useApp();
  return <ProfileForm key={currentDriverId} />;
};

export default ProfilePage;
