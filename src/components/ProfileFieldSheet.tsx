import React from 'react';
import {
  DlsBrandButton,
  DlsHomeIndicator,
  DlsSheetHeader,
  DlsTextField,
} from '@dls/components';
import { ConfirmDialog } from './DetailRow';
import type { EditableProfile } from '../data/driverProfile';

export type ContactKey = Exclude<keyof EditableProfile, 'docs'>;

export interface ContactField {
  key: ContactKey;
  label: string;
  placeholder: string;
  required?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  hint?: string;
  /** Chữ trên nút, mặc định là Lưu */
  submitLabel?: string;
}

interface ProfileFieldSheetProps {
  field: ContactField;
  value: string;
  /** Trả về lỗi để hiện dưới ô nhập, không có lỗi thì undefined */
  validate: (value: string) => string | undefined;
  onClose: () => void;
  onSave: (value: string) => void;
}

const ProfileFieldSheet: React.FC<ProfileFieldSheetProps> = ({
  field,
  value,
  validate,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = React.useState(value);
  const [error, setError] = React.useState<string | undefined>();
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    formRef.current?.querySelector('input')?.focus({ preventScroll: true });
  }, []);

  const dirty = draft !== value;

  const requestClose = () => {
    if (dirty) setLeaveOpen(true);
    else onClose();
  };

  const save = () => {
    if (!dirty) return;
    const nextError = validate(draft);
    setError(nextError);
    if (!nextError) onSave(draft);
  };

  return (
    <>
      <div className="dls-sheet-overlay" role="dialog" aria-modal aria-label={field.label} onClick={requestClose}>
        <div className="dls-sheet" onClick={(event) => event.stopPropagation()}>
          <DlsSheetHeader title={`Sửa ${field.label}`} onClose={requestClose} />
          <form
            ref={formRef}
            className="dls-sheet-body dls-sheet-body--form"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <div>
              <DlsTextField
                label={field.label}
                value={draft}
                onChange={(next) => {
                  setError(undefined);
                  setDraft(field.key === 'cccd' ? next.replace(/\D/g, '').slice(0, 12) : next);
                }}
                placeholder={field.placeholder}
                inputMode={field.inputMode}
                required={field.required}
                error={error}
              />
              {field.hint && !error && <p className="drv-profile-hint">{field.hint}</p>}
            </div>
          </form>
          <div className="dls-sheet-footer dls-sheet-footer--single">
            <DlsBrandButton onClick={save} disabled={!dirty}>
              {field.submitLabel ?? 'Lưu'}
            </DlsBrandButton>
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

export default ProfileFieldSheet;
