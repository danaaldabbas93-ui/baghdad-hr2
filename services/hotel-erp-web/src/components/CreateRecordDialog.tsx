import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  Textarea,
} from '@fluentui/react-components';
import { AddRegular } from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import type { CreateOperationInput, OperationRecord } from '../types/models';
import { useLanguage } from '../i18n';

interface CreateRecordDialogProps {
  open: boolean;
  title: string;
  submitLabel: string;
  onClose: () => void;
  onCreate: (input: CreateOperationInput) => Promise<OperationRecord>;
  onCreated: () => void;
}

export function CreateRecordDialog({
  open,
  title,
  submitLabel,
  onClose,
  onCreate,
  onCreated,
}: CreateRecordDialogProps) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    const input: CreateOperationInput = {
      title: String(formData.get('title') ?? '').trim(),
      category: String(formData.get('category') ?? '').trim(),
      location: String(formData.get('location') ?? '').trim(),
      date: String(formData.get('date') ?? '').trim(),
      amount: Number(formData.get('amount') ?? 0),
      assignedTo: String(formData.get('assignedTo') ?? '').trim(),
      details: String(formData.get('details') ?? '').trim(),
    };
    if (!input.title || !input.category || !input.location) {
      setError(t('requiredField'));
      return;
    }
    setBusy(true);
    try {
      await onCreate(input);
      onCreated();
      onClose();
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : t('errorTitle'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(_, data) => { if (!data.open) onClose(); }}>
      <DialogSurface>
        <form onSubmit={handleSubmit}>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
            <DialogContent className="dialog-fields">
              {error && <p className="form-error" role="alert">{error}</p>}
              <Field
                label={t('titleLabel')}
                required
                validationState="warning"
                validationMessage={t('formHint')}
              >
                <Input name="title" required placeholder={t('titlePlaceholder')} />
              </Field>
              <div className="form-grid">
                <Field label={t('categoryLabel')} required>
                  <Input name="category" required />
                </Field>
                <Field label={t('locationLabel')} required>
                  <Input name="location" required />
                </Field>
                <Field label={t('dateLabel')}>
                  <Input name="date" type="date" />
                </Field>
                <Field label={t('amountLabel')}>
                  <Input name="amount" type="number" min="0" step="0.01" defaultValue="0" />
                </Field>
              </div>
              <Field label={t('assignedLabel')}>
                <Input name="assignedTo" />
              </Field>
              <Field label={t('detailsLabel')}>
                <Textarea name="details" resize="vertical" />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={onClose}>{t('cancel')}</Button>
              <Button appearance="primary" type="submit" icon={<AddRegular />} disabled={busy}>
                {busy ? t('loading') : submitLabel}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
