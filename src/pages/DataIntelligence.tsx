import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Database,
  Download,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  aggregateSeries,
  cellText,
  numericSummary,
  numericValues,
  previewRows,
  type AggregateKind,
} from '../lib/datasets';
import { formatCompactNumber, formatNumber } from '../lib/format';
import { toCSV, downloadFile } from '../lib/utils';
import { formatTimestamp } from '../lib/date';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui';
import { BarChart, LineChart } from '../components/charts';
import { DatasetImportModal } from '../components/DatasetImportModal';
import type { Dataset } from '../lib/types';

export default function DataIntelligence(): ReactNode {
  const state = useAppState();
  const store = useStore();
  const [params, setParams] = useSearchParams();
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Dataset | null>(null);
  const [rename, setRename] = useState('');

  const selected =
    state.datasets.find((dataset) => dataset.id === params.get('dataset')) ??
    state.datasets[0] ??
    null;

  const rows = useMemo(
    () => (selected ? store.getDatasetRows(selected.id) : []),
    [selected, store],
  );

  const numericColumns = useMemo(
    () => selected?.columns.filter((column) => column.type === 'number') ?? [],
    [selected],
  );

  const [statColumn, setStatColumn] = useState('');
  const [xColumn, setXColumn] = useState('');
  const [yColumn, setYColumn] = useState('');
  const [agg, setAgg] = useState<AggregateKind>('sum');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  const activeStatColumn =
    numericColumns.find((column) => column.key === statColumn) ?? numericColumns[0] ?? null;
  const activeXColumn = selected?.columns.find((column) => column.key === xColumn) ?? selected?.columns[0] ?? null;
  const activeYColumn =
    numericColumns.find((column) => column.key === yColumn) ?? numericColumns[0] ?? null;

  const stats = useMemo(
    () => (activeStatColumn ? numericSummary(numericValues(rows, activeStatColumn.key)) : null),
    [rows, activeStatColumn],
  );

  const series = useMemo(() => {
    if (!activeXColumn || !activeYColumn) return [];
    return aggregateSeries(rows, activeXColumn.key, activeYColumn.key, agg);
  }, [rows, activeXColumn, activeYColumn, agg]);

  const setSelectedParam = (datasetId: string) => {
    const next = new URLSearchParams(params);
    next.set('dataset', datasetId);
    setParams(next, { replace: true });
    setRename('');
    setStatColumn('');
    setXColumn('');
    setYColumn('');
  };

  const exportCSV = () => {
    if (!selected) return;
    const csv = toCSV(
      selected.columns.map((column) => column.label),
      rows.map((row) => selected.columns.map((column) => {
        const cell = row[column.key];
        return typeof cell === 'boolean' ? (cell ? 'Yes' : 'No') : (cell as string | number | null);
      })),
    );
    downloadFile(`veltrix-${selected.name.replace(/\W+/g, '-').toLowerCase()}.csv`, csv, 'text/csv;charset=utf-8');
    store.logActivity('data', `Dataset "${selected.name}" exported as CSV`, selected.id);
    toast({ title: 'Dataset exported', description: `${rows.length} rows written to CSV.`, tone: 'success' });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Data intelligence"
        title="Data Intelligence"
        description="A local analytical layer over your spreadsheets — typed columns, summaries and charts without a server."
        actions={
          <Button variant="primary" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import dataset
          </Button>
        }
      />

      {state.datasets.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Database className="h-5 w-5" />}
            title="No datasets connected"
            description="Import a CSV or Excel workbook to turn it into live, chartable data."
            action={
              <Button variant="primary" onClick={() => setImportOpen(true)}>
                <Plus className="h-4 w-4" />
                Import your first dataset
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[290px_1fr]">
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1 text-[11px] text-mist-500">
              <span>{state.datasets.length} datasets</span>
              <span>{state.datasets.reduce((total, dataset) => total + dataset.rowCount, 0)} rows</span>
            </div>
            {state.datasets.map((dataset) => {
              const active = dataset.id === selected?.id;
              return (
                <button
                  key={dataset.id}
                  type="button"
                  onClick={() => setSelectedParam(dataset.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-sky-500/40 bg-sky-500/[0.06]'
                      : 'border-line bg-ink-900/40 hover:border-line-strong hover:bg-ink-850'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-mist-100">
                      {dataset.name}
                    </p>
                    <Badge tone="neutral">{dataset.fileType}</Badge>
                  </div>
                  <p className="mt-1.5 text-[10px] text-mist-500">
                    {dataset.rowCount} rows · {dataset.columns.length} columns
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-mist-600">
                    {dataset.fileName ?? 'Generated dataset'}
                  </p>
                </button>
              );
            })}
            <div className="rounded-xl border border-line-soft bg-ink-900/40 p-3 text-[10px] leading-relaxed text-mist-500">
              <Sparkles className="mb-1.5 h-3 w-3 text-volt-400" />
              Data stays on this device. Imports never leave the browser.
            </div>
          </div>

          {selected ? (
            <div className="space-y-4">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="sky" dot>
                        {selected.fileType}
                      </Badge>
                      <Badge tone="neutral">{selected.rowCount} rows</Badge>
                      <Badge tone="neutral">{selected.columns.length} columns</Badge>
                      <span className="text-[10px] text-mist-500">
                        Imported {formatTimestamp(selected.createdAt)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        value={rename === '' ? selected.name : rename}
                        onChange={(event) => setRename(event.target.value)}
                        className="h-9 max-w-sm text-sm font-semibold"
                        aria-label="Dataset name"
                      />
                      {rename.trim() && rename.trim() !== selected.name ? (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            store.updateDataset(selected.id, { name: rename });
                            setRename('');
                          }}
                        >
                          Save
                        </Button>
                      ) : (
                        <Pencil className="h-3.5 w-3.5 text-mist-600" />
                      )}
                    </div>
                    {selected.description ? (
                      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-mist-400">
                        {selected.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="ghost" onClick={exportCSV}>
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </Button>
                    <IconButton
                      label="Delete dataset"
                      onClick={() => setDeleteTarget(selected)}
                      className="hover:text-coral-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Field label="Linked project" className="w-full sm:w-72">
                    <Select
                      value={selected.projectId ?? ''}
                      onChange={(event) =>
                        store.updateDataset(selected.id, { projectId: event.target.value || null })
                      }
                    >
                      <option value="">No project link</option>
                      {state.projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.code} · {project.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {selected.projectId ? (
                    <Link
                      to={`/projects/${selected.projectId}`}
                      className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
                    >
                      <Link2 className="h-3 w-3" />
                      Open linked project
                    </Link>
                  ) : null}
                </div>
              </Card>

              {numericColumns.length > 0 && stats ? (
                <Card>
                  <CardHeader
                    title="Numeric summary"
                    description="Computed from the stored rows for the selected numeric column."
                    actions={
                      <Select
                        value={activeStatColumn?.key ?? ''}
                        onChange={(event) => setStatColumn(event.target.value)}
                        className="w-auto"
                        aria-label="Summary column"
                      >
                        {numericColumns.map((column) => (
                          <option key={column.key} value={column.key}>
                            {column.label}
                          </option>
                        ))}
                      </Select>
                    }
                  />
                  <div className="mt-4 grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 sm:grid-cols-3">
                    <StatCard label="Count" value={formatNumber(stats.count)} />
                    <StatCard label="Sum" value={formatNumber(stats.sum, 2)} />
                    <StatCard label="Mean" value={formatNumber(stats.mean, 2)} />
                    <StatCard label="Median" value={formatNumber(stats.median, 2)} />
                    <StatCard label="Min" value={formatNumber(stats.min, 2)} />
                    <StatCard label="Max" value={formatNumber(stats.max, 2)} />
                  </div>
                </Card>
              ) : null}

              <Card>
                <CardHeader
                  title="Chart builder"
                  description="Group any column against a numeric column."
                />
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Group by">
                    <Select
                      value={activeXColumn?.key ?? ''}
                      onChange={(event) => setXColumn(event.target.value)}
                    >
                      {selected.columns.map((column) => (
                        <option key={column.key} value={column.key}>
                          {column.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Measure">
                    <Select
                      value={activeYColumn?.key ?? ''}
                      onChange={(event) => setYColumn(event.target.value)}
                      disabled={numericColumns.length === 0}
                    >
                      {numericColumns.length === 0 ? (
                        <option value="">No numeric columns</option>
                      ) : (
                        numericColumns.map((column) => (
                          <option key={column.key} value={column.key}>
                            {column.label}
                          </option>
                        ))
                      )}
                    </Select>
                  </Field>
                  <Field label="Aggregation">
                    <Select
                      value={agg}
                      onChange={(event) => setAgg(event.target.value as AggregateKind)}
                    >
                      <option value="sum">Sum</option>
                      <option value="avg">Average</option>
                      <option value="count">Count</option>
                      <option value="min">Minimum</option>
                      <option value="max">Maximum</option>
                    </Select>
                  </Field>
                  <Field label="Chart">
                    <Select
                      value={chartType}
                      onChange={(event) => setChartType(event.target.value as 'bar' | 'line')}
                    >
                      <option value="bar">Bars</option>
                      <option value="line">Trend line</option>
                    </Select>
                  </Field>
                </div>
                <div className="mt-4">
                  {series.length === 0 ? (
                    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-line text-xs text-mist-500">
                      Choose a group and measure column to build the chart.
                    </div>
                  ) : chartType === 'bar' ? (
                    <BarChart
                      labels={series.map((point) => point.label)}
                      series={[
                        {
                          label: `${agg === 'avg' ? 'Avg' : agg === 'count' ? 'Count' : agg === 'min' ? 'Min' : agg === 'max' ? 'Max' : 'Sum'} ${activeYColumn?.label ?? ''}`,
                          values: series.map((point) => point.value),
                          color: '#63c7ff',
                        },
                      ]}
                      height={236}
                      formatValue={(value) =>
                        formatCompactNumber(value, state.workspace.locale)
                      }
                    />
                  ) : (
                    <LineChart
                      labels={series.map((point) => point.label)}
                      series={[
                        {
                          label: activeYColumn?.label ?? 'Measure',
                          values: series.map((point) => point.value),
                          color: '#63c7ff',
                        },
                      ]}
                      height={236}
                      formatValue={(value) =>
                        formatCompactNumber(value, state.workspace.locale)
                      }
                    />
                  )}
                  {series.length >= 5 ? (
                    <p className="mt-1 text-[10px] text-mist-500 sm:hidden">
                      Swipe the chart to see every group.
                    </p>
                  ) : null}
                </div>
              </Card>

              <Card padded={false}>
                <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <CardHeader
                    title="Row preview"
                    description={`First ${Math.min(50, rows.length)} of ${rows.length} stored rows.`}
                  />
                  <Badge tone="neutral">
                    {selected.columns.filter((column) => column.type === 'number').length} numeric ·{' '}
                    {selected.columns.filter((column) => column.type === 'date').length} date
                  </Badge>
                </div>
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-ink-900 text-[10px] uppercase tracking-wider text-mist-500">
                      <tr>
                        {selected.columns.map((column) => (
                          <th key={column.key} className="whitespace-nowrap px-3 py-2 font-semibold">
                            {column.label}
                            <span className="ml-1 text-[8px] normal-case text-mist-600">
                              {column.type}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows(rows, 50).map((row, index) => (
                        <tr key={index} className="border-t border-line-soft text-mist-300">
                          {selected.columns.map((column) => (
                            <td key={column.key} className="max-w-[220px] truncate px-3 py-2">
                              {column.type === 'number' && typeof row[column.key] === 'number'
                                ? formatNumber(row[column.key] as number, 2)
                                : cellText(row[column.key] ?? null)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      )}

      <DatasetImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onCreated={(datasetId) => setSelectedParam(datasetId)}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete dataset?"
        message={
          deleteTarget
            ? `"${deleteTarget.name}" and its ${deleteTarget.rowCount} stored rows will be removed.`
            : ''
        }
        confirmLabel="Delete dataset"
        onConfirm={() => {
          if (deleteTarget) store.deleteDataset(deleteTarget.id);
        }}
      />
    </div>
  );
}
