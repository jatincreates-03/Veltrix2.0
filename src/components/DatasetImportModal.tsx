import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Database, UploadCloud, X } from 'lucide-react';
import {
  buildDatasetFromTable,
  parseTabularFile,
  type ParsedTable,
} from '../lib/import';
import { cellText } from '../lib/datasets';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import { Badge, Button, Field, Input, InfoCallout, Modal, Select } from './ui';

export function DatasetImportModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (datasetId: string) => void;
}): ReactNode {
  const state = useAppState();
  const store = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedTable | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');

  const built = useMemo(() => (parsed ? buildDatasetFromTable(parsed) : null), [parsed]);

  const reset = () => {
    setBusy(false);
    setError('');
    setFileName('');
    setParsed(null);
    setName('');
    setDescription('');
    setProjectId('');
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const table = await parseTabularFile(file);
      setParsed(table);
      setFileName(file.name);
      setName(
        file.name
          .replace(/\.(csv|tsv|xlsx|xls)$/i, '')
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (char) => char.toUpperCase()),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be read.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const save = () => {
    if (!parsed || !built) return;
    if (!name.trim()) {
      setError('Give the dataset a name.');
      return;
    }
    try {
      const dataset = store.addDataset({
        name,
        description,
        source: 'import',
        fileName,
        fileType: parsed.fileType,
        projectId: projectId || null,
        columns: built.columns,
        rows: built.rows,
      });
      toast({
        title: 'Dataset imported',
        description: `${dataset.name} · ${dataset.rowCount} rows available for analysis.`,
        tone: 'success',
      });
      onCreated?.(dataset.id);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The dataset could not be stored.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import dataset"
      description="Turn a spreadsheet into live, queryable data for charts, summaries and reports."
      size="xl"
      footer={
        parsed ? (
          <>
            <Button variant="ghost" onClick={() => setParsed(null)}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Change file
            </Button>
            <Button variant="primary" onClick={save} disabled={!built}>
              Save dataset
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        )
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.tsv,.xlsx,.xls"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {error ? (
        <div className="mb-4">
          <InfoCallout tone="coral" title="Import problem">
            {error}
          </InfoCallout>
        </div>
      ) : null}

      {!parsed || !built ? (
        <div className="space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-ink-900/60 px-6 py-10 text-center transition hover:border-volt-500/50 hover:bg-ink-850 disabled:opacity-60"
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-ink-800 text-sky-300">
              <UploadCloud className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium text-mist-100">
              {busy ? 'Reading file…' : 'Choose a CSV, TSV or Excel file'}
            </span>
            <span className="mt-1 text-xs text-mist-400">
              Up to 3,000 rows and 40 columns. Types are detected from the data.
            </span>
          </button>
          <InfoCallout tone="sky" title="Data stays local">
            Rows are stored in this browser only. Import never uploads anything to a server.
          </InfoCallout>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-ink-900/60 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-ink-800 text-sky-300">
                <Database className="h-4 w-4" />
              </span>
              <div>
                <p className="max-w-[380px] truncate text-xs font-medium text-mist-100">
                  {fileName}
                </p>
                <p className="text-[10px] text-mist-500">
                  {parsed.fileType} · {parsed.rows.length} rows · {built.columns.length} columns
                  {parsed.sheetName ? ` · sheet “${parsed.sheetName}”` : ''}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setParsed(null)}>
              <X className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dataset name">
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Link to project" hint="Optional — anchors the data to delivery.">
              <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                <option value="">No project link</option>
                {state.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.code} · {project.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <Input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What does this data represent?"
              />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <h3 className="mr-2 text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
                Detected columns
              </h3>
              {built.columns.map((column) => (
                <Badge key={column.key} tone={column.type === 'number' ? 'mint' : column.type === 'date' ? 'sky' : 'neutral'}>
                  {column.label} · {column.type}
                </Badge>
              ))}
            </div>
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-ink-900 text-[10px] uppercase tracking-wider text-mist-500">
                    <tr>
                      {built.columns.map((column) => (
                        <th key={column.key} className="whitespace-nowrap px-3 py-2 font-semibold">
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {built.rows.slice(0, 8).map((row, index) => (
                      <tr key={index} className="border-t border-line-soft text-mist-300">
                        {built.columns.map((column) => (
                          <td
                            key={column.key}
                            className={`max-w-[180px] truncate px-3 py-2 ${
                              column.type === 'number' ? 'num' : ''
                            }`}
                          >
                            {cellText(row[column.key] ?? null)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {parsed.rows.length > 8 ? (
              <p className="mt-2 text-[11px] text-mist-500">
                Showing 8 of {parsed.rows.length} rows. All rows are saved.
              </p>
            ) : null}
          </div>

          {parsed.truncated ? (
            <InfoCallout tone="amber" title="Row limit applied">
              Only the first 3,000 rows will be stored.
            </InfoCallout>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
