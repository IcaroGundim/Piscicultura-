'use client';
import { AlertTriangle, HardDrive } from 'lucide-react';
import { useStore } from '@/lib/store';
import { selectPersistedProjectState } from '@/lib/projectState';

function downloadDraft() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(selectPersistedProjectState(useStore.getState()))], {
      type: 'application/json',
    })
  );
  a.download = 'manati-rascunho-' + Date.now() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function SaveStatus() {
  const status = useStore((s) => s.saveStatus);
  const local = useStore((s) => !s.updatedAt);
  const retry = useStore((s) => s.retrySave);
  if (status === 'error' || status === 'conflict')
    return (
      <div
        role="alert"
        className="flex items-center flex-wrap justify-center gap-2 text-xs font-medium text-amber-900 bg-amber-50 w-full px-3 py-2"
      >
        <AlertTriangle size={15} />
        {status === 'conflict'
          ? 'Outra sessão alterou o projeto. Baixe seu rascunho antes de recarregar.'
          : 'Alterações não salvas. Mantenha esta aba aberta.'}
        {status === 'error' && (
          <button className="underline" onClick={retry}>
            Tentar novamente
          </button>
        )}
        <button className="underline" onClick={downloadDraft}>
          Baixar rascunho
        </button>
      </div>
    );
  return local ? (
    <span role="status" className="flex items-center gap-1 text-xs text-teal-50 pb-1.5">
      <HardDrive size={13} /> Modo local · dados apenas neste navegador
    </span>
  ) : null;
}
