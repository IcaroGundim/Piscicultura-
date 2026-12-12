'use client';
import { TabTrack, PendingLink, routes } from '@/components/ui/navigation-motion';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Waves,
  ChartNoAxesColumn,
  FileText,
  FileSpreadsheet,
  Download,
  ChevronDown,
  MapPin,
  Settings,
  Wallet,
} from 'lucide-react';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { LOCATION_LABELS } from '@/lib/types';
import type { LocationKey } from '@/lib/types';
import SaveStatus from './SaveStatus';

const PhaseColorConfig = dynamic(() => import('./PhaseColorConfig'), {
  ssr: false,
});

const navItems = [
  { href: routes[0], label: 'Tanques', icon: Waves },
  { href: routes[1], label: 'Dados', icon: ChartNoAxesColumn },
  { href: routes[2], label: 'Custos', icon: Wallet },
];

export default function TopNav() {
  const pathname = usePathname();
  const activeLocation = useStore((s) => s.activeLocation);
  const setLocation = useStore((s) => s.setLocation);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const handleGenerateReport = async () => {
    setGenerating(true);
    try {
      const { generateReport } = await import('@/lib/generateReport');
      const state = useStore.getState();
      generateReport({
        tanks: state.activeTanks,
        bercarioLotes: state.activeBercarioLotes,
        recriaLotes: state.activeRecriaLotes,
        engordaLotes: state.activeEngordaLotes,
        premissas: state.activePremissas,
        custos: state.activeCustos,
        movimentacoes: state.activeMovimentacoes,
        locationName: LOCATION_LABELS[state.activeLocation as LocationKey],
      });
    } catch (err) {
      console.error('Erro ao gerar relatório:', err);
      alert('Erro ao gerar relatório. Tente novamente.');
    } finally {
      setGenerating(false);
    }
  };

  const handleExportSpreadsheet = async () => {
    setExporting(true);
    try {
      const { generateSpreadsheet } = await import('@/lib/generateSpreadsheet');
      const state = useStore.getState();
      await generateSpreadsheet({
        tanks: state.activeTanks,
        bercarioLotes: state.activeBercarioLotes,
        recriaLotes: state.activeRecriaLotes,
        engordaLotes: state.activeEngordaLotes,
        premissas: state.activePremissas,
        locationName: LOCATION_LABELS[state.activeLocation as LocationKey],
      });
    } catch (err) {
      console.error('Erro ao exportar planilha:', err);
      alert('Erro ao exportar planilha. Tente novamente.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-linear-to-r from-[#075c5b] via-[#076e68] to-[#086563] text-white shadow-sm [&_:focus-visible]:outline-white">
        <div className="mx-auto max-w-[1600px] flex flex-wrap items-center gap-2 px-4 lg:px-10 min-h-16 md:h-[72px] max-md:pt-3">
          <Link
            href="/"
            className="flex gap-2 items-center text-[23px] font-bold tracking-tight md:mr-6 lg:mr-12"
          >
            <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden>
              <circle cx="20" cy="20" r="20" fill="white" />
              <path
                d="M4 19Q15 6 28 17L35 12Q32 19 35 26L27 21Q20 16 13 20Q8 22 4 19"
                fill="#076e68"
              />
              <circle cx="13" cy="16.5" r="1.4" fill="white" />
              <path d="M5 23C15 29 18 14 31 25Q24 23 18 27Q10 31 5 23" fill="#33b5a4" />
            </svg>
            Manati
          </Link>
          <TabTrack
            label="Navegação principal"
            tone="nav"
            className="flex max-md:order-last max-md:w-full gap-1 max-md:pb-2"
          >
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                className={cn(
                  'flex max-md:flex-1 justify-center items-center gap-2 px-3 lg:px-4 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  pathname === href ? 'bg-white text-[#08635e]' : 'text-white hover:bg-white/10'
                )}
              >
                <Icon size={17} />
                {label}
                <PendingLink />
              </Link>
            ))}
          </TabTrack>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <Popover>
              <PopoverTrigger
                className="inline-flex items-center gap-1.5 sm:gap-2 py-2 text-sm font-medium hover:text-teal-100"
                aria-label={'Selecionar local: ' + LOCATION_LABELS[activeLocation]}
              >
                <MapPin size={17} className="text-teal-100" />
                {LOCATION_LABELS[activeLocation]}
                <ChevronDown size={15} />
              </PopoverTrigger>
              <PopoverContent className="w-40 p-1.5" align="center">
                {(Object.keys(LOCATION_LABELS) as LocationKey[]).map((key) => (
                  <PopoverClose
                    key={key}
                    onClick={() => setLocation(key)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md p-2.5 hover:bg-muted',
                      activeLocation === key && 'bg-accent text-primary'
                    )}
                  >
                    <MapPin size={16} />
                    {LOCATION_LABELS[key]}
                  </PopoverClose>
                ))}
              </PopoverContent>
            </Popover>
            <span className="hidden sm:block h-5 w-px bg-white/30" />
            <button
              title="Configurar cores das fases"
              aria-label="Configurar cores das fases"
              className="p-2 rounded-lg hover:bg-white/10 text-white"
              onClick={() => setConfigOpen(true)}
            >
              <Settings size={19} />
            </button>
            <Popover>
              <PopoverTrigger
                aria-label="Exportar"
                className="flex items-center gap-2 rounded-lg border border-white/35 bg-white/10 p-2.5 sm:px-4 text-sm font-medium hover:bg-white/20 shadow-xs"
              >
                <Download size={16} />
                <span className="hidden lg:inline">Exportar</span>
                <ChevronDown className="hidden lg:inline" size={14} />
              </PopoverTrigger>
              <PopoverContent className="w-52 p-1.5">
                <button
                  id="btn-export-spreadsheet"
                  onClick={handleExportSpreadsheet}
                  disabled={exporting}
                  className="flex gap-2 items-center w-full rounded-md p-2.5 hover:bg-muted"
                >
                  <FileSpreadsheet size={16} />
                  {exporting ? 'Exportando…' : 'Planilha Excel'}
                </button>
                <button
                  id="btn-generate-report"
                  onClick={handleGenerateReport}
                  disabled={generating}
                  className="flex gap-2 items-center w-full rounded-md p-2.5 hover:bg-muted"
                >
                  <FileText size={16} />
                  {generating ? 'Gerando…' : 'Relatório PDF'}
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="flex justify-center">
          <SaveStatus />
        </div>
      </header>
      <PhaseColorConfig open={configOpen} onOpenChange={setConfigOpen} />
    </>
  );
}
