import { useAuth } from '@clerk/nextjs';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Check, Download, LoaderCircle } from 'lucide-react';
import { exportFile } from '../lib/api';

const formats = { pdf: 'PDF', docx: 'DOCX', txt: 'TXT' };
type Format = keyof typeof formats;
const FormatContext = createContext<{ format: Format; choose: (value: Format) => void } | null>(null);

export function DownloadSettings({ children }: { children: ReactNode }) {
  const [format, choose] = useState<Format>('pdf');
  return <FormatContext.Provider value={{format, choose}}>{children}</FormatContext.Provider>;
}

export function FormatSelector({ label = 'Download format' }: { label?: string }) {
  const { format, choose } = useContext(FormatContext)!;
  return <div role="group" className="formats" aria-label={label}>
    {(Object.keys(formats) as Format[]).map(key =>
      <button type="button" key={key} aria-pressed={format === key} onClick={() => choose(key)}>
        {format === key && <Check size={15} strokeWidth={2.6} aria-hidden/>}
        {formats[key]}
      </button>
    )}
  </div>;
}

export function DownloadControl({ name, text, label }: {name: string; text: string; label: string}) {
  const { getToken } = useAuth();
  const { format } = useContext(FormatContext)!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true);
    setError('');
    try {
      await exportFile(getToken, name, text, format);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return <div className="export-row">
    <FormatSelector label={label + ' format'}/>
    <button type="button" className="primary" disabled={busy} onClick={save}>
      {busy ? <LoaderCircle size={18} className="spin" aria-hidden/> : <Download size={18} aria-hidden/>}
      {busy ? 'Preparing file…' : label}
    </button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
