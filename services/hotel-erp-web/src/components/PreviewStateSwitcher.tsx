import { Button, Card, Dropdown, Option, Text } from '@fluentui/react-components';
import { BeakerRegular } from '@fluentui/react-icons';
import { useState } from 'react';
import {
  getPreviewState,
  setPreviewState,
  type PreviewDataState,
} from '../api/previewState';
import { useLanguage } from '../i18n';

const states: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];

function isPreviewState(value: string | undefined): value is PreviewDataState {
  return value !== undefined && states.includes(value as PreviewDataState);
}

export function PreviewStateSwitcher() {
  const { t } = useLanguage();
  const [state, setState] = useState(getPreviewState);
  if (!import.meta.env.DEV) return null;
  const stateLabels: Record<PreviewDataState, string> = {
    data: t('stateData'),
    loading: t('stateLoading'),
    empty: t('stateEmpty'),
    error: t('stateError'),
  };
  return (
    <Card className="preview-switcher" appearance="filled">
      <BeakerRegular aria-hidden="true" />
      <Text weight="semibold">{t('changeState')}</Text>
      <Dropdown
        aria-label={t('changeState')}
        value={stateLabels[state]}
        selectedOptions={[state]}
        onOptionSelect={(_, data) => {
          if (isPreviewState(data.optionValue)) {
            setState(data.optionValue);
            setPreviewState(data.optionValue);
          }
        }}
      >
        {states.map((option) => <Option key={option} value={option}>{stateLabels[option]}</Option>)}
      </Dropdown>
      <Button appearance="subtle" size="small" onClick={() => {
        setState('data');
        setPreviewState('data');
      }}>{t('stateData')}</Button>
    </Card>
  );
}
