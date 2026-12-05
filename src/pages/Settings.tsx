import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Database,
  Download,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { getAxiomReadiness } from '../lib/axiom';
import { CURRENCIES, MONTH_NAMES } from '../lib/labels';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import { downloadFile } from '../lib/utils';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  InfoCallout,
  Input,
  LinkButton,
  PageHeader,
  Select,
} from '../components/ui';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Settings(): ReactNode {
  const state = useAppState();
  const store = useStore();
  const backupInput = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(state.workspace.name);
  const [currency, setCurrency] = useState(state.workspace.currency);
  const [locale, setLocale] = useState(state.workspace.locale);
  const [fiscalMonth, setFiscalMonth] = useState(String(state.workspace.fiscalYearStartMonth));
  const [resetOpen, setResetOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);

  useEffect(() => {
    setName(state.workspace.name);
    setCurrency(state.workspace.currency);
    setLocale(state.workspace.locale);
    setFiscalMonth(String(state.workspace.fiscalYearStartMonth));
  }, [state.workspace]);

  const usage = useMemo(() => store.storageUsage(), [store]);
  const axiom = getAxiomReadiness();

  const dirty =
    name.trim() !== state.workspace.name ||
    currency !== state.workspace.currency ||
    locale !== state.workspace.locale ||
    Number(fiscalMonth) !== state.workspace.fiscalYearStartMonth;

  const exportBackup = () => {
    downloadFile(
      `veltrix-backup-${new Date().toISOString().slice(0, 10)}.json`,
      store.exportBackup(),
      'application/json;charset=utf-8',
    );
    toast({ title: 'Backup exported', description: 'Workspace data and datasets included.', tone: 'success' });
  };

  const importBackupFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const result = store.importBackup(text);
      if (result.ok) {
        toast({ title: 'Backup restored', description: 'Workspace replaced from the backup file.', tone: 'success' });
      } else {
        toast({ title: 'Backup rejected', description: result.error, tone: 'error' });
      }
    } catch {
      toast({ title: 'Backup rejected', description: 'The file could not be read.', tone: 'error' });
    } finally {
      if (backupInput.current) backupInput.current.value = '';
    }
  };

  const counts = [
    `${state.projects.length} projects`,
    `${state.tasks.length} tasks`,
    `${state.transactions.length} transactions`,
    `${state.decisions.length} decisions`,
    `${state.datasets.length} datasets`,
  ].join(' · ');

  return (
    <div>
      <PageHeader
        eyebrow="Workspace management"
        title="Settings"
        description="Your workspace, your data. Everything is stored locally in this browser."
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Workspace profile"
            description="Names, currency and fiscal calendar drive every module."
          />
          <div className="mt-4 grid grid-cols-1 gap-3.5">
            <Field label="Workspace name">
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Reporting currency" hint="Used across finance, reports and dashboards.">
                <Select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                  {CURRENCIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Number locale">
                <Select value={locale} onChange={(event) => setLocale(event.target.value)}>
                  {['en-US', 'en-GB', 'de-DE', 'fr-FR', 'es-ES', 'en-AU', 'en-SG', 'en-IN'].map(
                    (item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ),
                  )}
                </Select>
              </Field>
              <Field label="Fiscal year starts" hint="Drives quarters in reports.">
                <Select value={fiscalMonth} onChange={(event) => setFiscalMonth(event.target.value)}>
                  {MONTH_NAMES.map((month, index) => (
                    <option key={month} value={index + 1}>
                      {month}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex justify-end">
              <Button
                variant="primary"
                disabled={!dirty || !name.trim()}
                onClick={() => {
                  store.updateWorkspace({
                    name,
                    currency,
                    locale,
                    fiscalYearStartMonth: Number(fiscalMonth),
                  });
                  toast({ title: 'Workspace updated', tone: 'success' });
                }}
              >
                Save profile
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Data & storage"
            description="Local-first persistence with an explicit budget."
          />
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-line-soft bg-ink-900/50 px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <HardDrive className="h-4 w-4 text-volt-300" />
                <div>
                  <p className="text-[11px] font-medium text-mist-200">
                    {formatBytes(usage)} stored locally
                  </p>
                  <p className="text-[10px] text-mist-500">{counts}</p>
                </div>
              </div>
              <span className="rounded-full border border-mint-500/25 bg-mint-500/10 px-2 py-0.5 text-[10px] font-medium text-mint-300">
                Local only
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="secondary" onClick={exportBackup}>
                <Download className="h-4 w-4" />
                Export backup
              </Button>
              <Button variant="secondary" onClick={() => backupInput.current?.click()}>
                <Upload className="h-4 w-4" />
                Import backup
              </Button>
            </div>
            <input
              ref={backupInput}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => void importBackupFile(event.target.files?.[0])}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="ghost" onClick={() => setRestoreOpen(true)}>
                <RotateCcw className="h-4 w-4" />
                Restore demo data
              </Button>
              <Button variant="danger" onClick={() => setResetOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Reset workspace
              </Button>
            </div>
            <InfoCallout tone="sky" title="Safe by design">
              Backup import validates the file, then replaces the workspace atomically. Nothing is
              uploaded to a server, and nothing is written outside this browser.
            </InfoCallout>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="AXIOM assistant"
            description="A local assistant answers from this workspace — no server required."
            actions={<Sparkles className="h-4 w-4 text-volt-300" />}
          />
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-mint-500/25 bg-mint-500/[0.06] px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-mint-300" />
                <div>
                  <p className="text-[11px] font-medium text-mint-200">{axiom.providerLabel}</p>
                  <p className="text-[10px] text-mist-500">Local engine active · no server</p>
                </div>
              </div>
              <span className="h-2 w-2 rounded-full bg-mint-400" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {axiom.capabilities.map((capability) => (
                <span
                  key={capability}
                  className="rounded-full border border-line bg-ink-800/70 px-2 py-0.5 text-[10px] text-mist-400"
                >
                  {capability}
                </span>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-mist-400">{axiom.note}</p>
            <LinkButton to="/axiom" variant="secondary" className="w-full">
              <Sparkles className="h-3.5 w-3.5" />
              Open AXIOM assistant
            </LinkButton>
          </div>
        </Card>

        <Card>
          <CardHeader title="About VELTRIX" description="Product baseline." />
          <div className="mt-4 space-y-3 text-[11px] leading-relaxed text-mist-400">
            <div className="flex items-center justify-between border-b border-line-soft pb-2.5">
              <span className="text-mist-500">Version</span>
              <span className="text-mist-200">1.0.0 · local-first</span>
            </div>
            <div className="flex items-center justify-between border-b border-line-soft pb-2.5">
              <span className="text-mist-500">Modules</span>
              <span className="text-mist-200">Projects · Finance · Decisions · Data · Reports</span>
            </div>
            <div className="flex items-center justify-between border-b border-line-soft pb-2.5">
              <span className="text-mist-500">Tagline</span>
              <span className="text-mist-200">Manage Better. Decide Smarter.</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-mist-500">AXIOM</span>
              <span className="max-w-[300px] text-right text-mist-200">
                Local assistant included; no hosted AI or API keys in this build.
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-line-soft bg-ink-900/50 px-3 py-2.5 text-[10px] text-mist-500">
              <Database className="h-3.5 w-3.5 shrink-0 text-mist-400" />
              No analytics or tracking. Your workspace data stays in this browser.
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        title="Restore demo data?"
        message="This clears the current workspace and replaces it with the seeded demo portfolio. Export a backup first if you want to keep your current data."
        confirmLabel="Restore demo data"
        danger={false}
        onConfirm={() => store.restoreDemoData()}
      />
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset the workspace?"
        message="Every project, task, transaction, decision and dataset will be deleted from this browser. This cannot be undone."
        confirmLabel="Reset everything"
        onConfirm={() => store.resetWorkspace()}
      />
    </div>
  );
}
