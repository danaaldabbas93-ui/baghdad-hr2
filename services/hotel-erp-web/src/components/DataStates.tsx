import {
  Button,
  Card,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Text,
  Title3,
} from '@fluentui/react-components';
import { AddRegular, SearchRegular, ArrowClockwiseRegular } from '@fluentui/react-icons';
import type { ReactNode } from 'react';
import { useLanguage, type TranslationKey } from '../i18n';

interface DataStatesProps {
  loading: boolean;
  error: string | null;
  empty: boolean;
  retry: () => void;
  onEmptyAction?: () => void;
  emptyActionLabel?: string;
  children: ReactNode;
}

export function DataStates({
  loading,
  error,
  empty,
  retry,
  onEmptyAction,
  emptyActionLabel,
  children,
}: DataStatesProps) {
  const { t } = useLanguage();
  if (loading) {
    return (
      <Card className="state-card" aria-label={t('loading')}>
        <div className="skeleton-stack" dir="rtl">
          <Skeleton>
            <SkeletonItem shape="rectangle" size={36} />
            <SkeletonItem shape="rectangle" />
            <SkeletonItem shape="rectangle" />
            <SkeletonItem shape="rectangle" />
          </Skeleton>
        </div>
      </Card>
    );
  }
  if (error) {
    return (
      <MessageBar className="state-card error-card" intent="error">
        <MessageBarBody>
          <MessageBarTitle>{t('errorTitle')}</MessageBarTitle>
          <Text>{error}</Text>
        </MessageBarBody>
        <MessageBarActions>
          <Button appearance="primary" icon={<ArrowClockwiseRegular />} onClick={retry}>
            {t('retry')}
          </Button>
        </MessageBarActions>
      </MessageBar>
    );
  }
  if (empty) {
    return (
      <Card className="state-card empty-card" appearance="outline">
        <SearchRegular className="empty-illustration" aria-hidden="true" />
        <Title3>{t('noDataTitle')}</Title3>
        <Text className="muted-text">{t('noDataBody')}</Text>
        {onEmptyAction && (
          <Button appearance="primary" icon={<AddRegular />} onClick={onEmptyAction}>
            {emptyActionLabel ?? t('createFirst')}
          </Button>
        )}
      </Card>
    );
  }
  return <>{children}</>;
}

export interface TableColumn {
  key: string;
  label: TranslationKey;
}
