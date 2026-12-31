import {
  Avatar,
  Badge,
  Card,
  Table,
  TableBody,
  TableCell,
  TableCellLayout,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
} from '@fluentui/react-components';
import type { OperationRecord } from '../types/models';
import { useLanguage, type TranslationKey } from '../i18n';

export type RecordField =
  | 'title'
  | 'category'
  | 'location'
  | 'status'
  | 'date'
  | 'amount'
  | 'details'
  | 'assignedTo'
  | 'id';

export interface RecordColumn {
  key: RecordField;
  label: TranslationKey;
}

interface OperationTableProps {
  rows: OperationRecord[];
  columns: RecordColumn[];
  ariaLabel: string;
}

function recordValue(row: OperationRecord, key: RecordField, language: 'ar' | 'en'): string {
  if (key === 'title') return language === 'ar' ? row.title : row.titleEn;
  if (key === 'category') return language === 'ar' ? row.category : row.categoryEn;
  if (key === 'location') return language === 'ar' ? row.location : row.locationEn;
  if (key === 'status') return language === 'ar' ? row.status : row.statusEn;
  if (key === 'amount') return row.amount === 0 ? '—' : `${row.amount.toLocaleString('en-US')} ${language === 'ar' ? 'د.أ' : 'JOD'}`;
  return row[key];
}

function badgeColor(status: string): 'success' | 'warning' | 'danger' | 'informative' {
  const normalized = status.toLowerCase();
  if (normalized.includes('عاجل') || normalized.includes('urgent') || normalized.includes('فحص') || normalized.includes('maintenance')) return 'danger';
  if (normalized.includes('مؤكد') || normalized.includes('جاهز') || normalized.includes('مكتمل') || normalized.includes('متزامن') || normalized.includes('حاضر') || normalized.includes('posted') || normalized.includes('ready') || normalized.includes('complete') || normalized.includes('synced')) return 'success';
  if (normalized.includes('بانتظار') || normalized.includes('قيد') || normalized.includes('مفتوح') || normalized.includes('pending') || normalized.includes('progress') || normalized.includes('open')) return 'warning';
  return 'informative';
}

export function OperationTable({ rows, columns, ariaLabel }: OperationTableProps) {
  const { language, t } = useLanguage();
  return (
    <Card className="table-card" appearance="outline">
      <div className="table-scroll">
        <Table aria-label={ariaLabel} size="small">
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHeaderCell key={column.key}>{t(column.label)}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map((column, index) => (
                  <TableCell key={`${row.id}-${column.key}`}>
                    {column.key === 'status' ? (
                      <Badge appearance="tint" color={badgeColor(recordValue(row, column.key, language))}>
                        {recordValue(row, column.key, language)}
                      </Badge>
                    ) : index === 0 ? (
                      <TableCellLayout
                        media={<Avatar image={{ src: row.image }} name={recordValue(row, 'title', language)} size={32} />}
                      >
                        <Text weight="semibold">{recordValue(row, column.key, language)}</Text>
                      </TableCellLayout>
                    ) : (
                      recordValue(row, column.key, language)
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
