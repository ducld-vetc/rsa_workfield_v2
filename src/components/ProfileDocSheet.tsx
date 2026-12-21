import React from 'react';
import { FileText, Paperclip } from 'lucide-react';
import {
  DlsBrandButton,
  DlsHomeIndicator,
  DlsLabel,
  DlsSelectField,
  DlsSheetHeader,
  DlsTextField,
} from '@dls/components';
import { ConfirmDialog } from './DetailRow';
import {
  DocErrors,
  formatDateInput,
  LICENSE_CLASSES,
  ProfileDoc,
  validateDoc,
} from '../data/driverProfile';

interface ProfileDocSheetProps {
  /** Giấy tờ đang mở. Loại chưa khai báo thì truyền bản trống. */
  doc: ProfileDoc;
  onClose: () => void;
  onSave: (doc: ProfileDoc) => void;
}

const ProfileDocSheet: React.FC<ProfileDocSheetProps> = ({ doc, onClose, onSave }) => {
  const [form, setForm] = React.useState<ProfileDoc>(doc);
  const [errors, setErrors] = React.useState<DocErrors>({});
  const [fileError, setFileError] = React.useState('');
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const isLicense = form.type === 'Bằng lái';

  const patch = (next: Partial<ProfileDoc>) => {
    setForm((prev) => ({ ...prev, ...next }));
    setErrors({});
  };

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    if (!isImage && file.type !== 'application/pdf') {
      setFileError('Chỉ nhận ảnh hoặc file PDF');
      return;
    }
    setFileError('');
    patch({ fileName: file.name, fileUrl: URL.createObjectURL(file), isImage });
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(doc);

  const requestClose = () => {
    if (dirty) setLeaveOpen(true);
    else onClose();
  };

  const save = () => {
    const nextErrors = validateDoc(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onSave({ ...form, number: form.number.trim() });
  };

  return (
    <>
      <div className="dls-sheet-overlay" role="dialog" aria-modal aria-label={form.type} onClick={requestClose}>
        <div className="dls-sheet" onClick={(event) => event.stopPropagation()}>
          <DlsSheetHeader title={form.type} onClose={requestClose} />
          <div className="dls-sheet-body dls-sheet-body--form">
            <DlsTextField
              label={isLicense ? 'Số bằng lái' : 'Số chứng chỉ'}
              value={form.number}
              onChange={(number) => patch({ number })}
              placeholder={isLicense ? 'Nhập số bằng lái' : 'Nhập số chứng chỉ'}
              required
              error={errors.number}
            />
            {isLicense && (
              <div>
                <DlsSelectField
                  label="Hạng"
                  value={form.docClass ?? ''}
                  options={LICENSE_CLASSES}
                  onChange={(docClass) => patch({ docClass })}
                  sheetTitle="Chọn hạng bằng lái"
                  placeholder="Chọn hạng"
                  required
                />
                {errors.docClass && (
                  <p className="dls-field-error" role="alert">{errors.docClass}</p>
                )}
              </div>
            )}
            <div className="drv-form-grid drv-profile-dates">
              <DlsTextField
                label="Ngày cấp"
                value={form.issuedAt}
                onChange={(value) => patch({ issuedAt: formatDateInput(value) })}
                placeholder="dd/mm/yyyy"
                inputMode="numeric"
                error={errors.issuedAt}
              />
              <DlsTextField
                label="Hết hạn"
                value={form.expiryAt}
                onChange={(value) => patch({ expiryAt: formatDateInput(value) })}
                placeholder="dd/mm/yyyy"
                inputMode="numeric"
                required
                error={errors.expiryAt}
              />
            </div>
            <div className="dls-field">
              <DlsLabel>Ảnh hoặc file đính kèm</DlsLabel>
              {form.isImage && form.fileUrl && (
                <img className="drv-profile-file__preview" src={form.fileUrl} alt={form.type} />
              )}
              <button type="button" className="drv-profile-file" onClick={() => fileRef.current?.click()}>
                {form.fileName ? <FileText size={18} aria-hidden /> : <Paperclip size={18} aria-hidden />}
                <span className="drv-profile-file__name">{form.fileName || 'Chọn ảnh hoặc PDF'}</span>
                {form.fileName && <span className="drv-profile-file__action">Thay file</span>}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                hidden
                onChange={(event) => {
                  pickFile(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              {fileError && <p className="dls-field-error" role="alert">{fileError}</p>}
            </div>
          </div>
          <div className="dls-sheet-footer dls-sheet-footer--single">
            <DlsBrandButton onClick={save} disabled={!dirty}>Lưu</DlsBrandButton>
          </div>
          <DlsHomeIndicator />
        </div>
      </div>
      <ConfirmDialog
        open={leaveOpen}
        title="Chưa lưu thay đổi"
        message="Thông tin bạn vừa nhập sẽ mất nếu đóng lại."
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Nhập tiếp"
        danger
        onConfirm={onClose}
        onCancel={() => setLeaveOpen(false)}
      />
    </>
  );
};

export default ProfileDocSheet;
