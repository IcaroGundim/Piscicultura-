'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Tank, BercarioLote, RecriaLote, EngordaLote, TankPhase } from '@/lib/types';
import { PHASE_LABELS } from '@/lib/types';
import { useStore } from '@/lib/store';
import { saldoDoTanque } from '@/lib/movimentacoes';

import PhaseChangeMenu from './PhaseChangeMenu';
import {
  X,
  Check,
  Pencil,
  Droplets,
  Package,
  Clock,
  Plus,
  Fish,
  ArrowRightLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MetricFieldsList } from './MetricFieldsList';
import { ChevronDown, SlidersHorizontal, Wheat } from 'lucide-react';
import {
  PHASE_FIELDS,
  getLoteValue,
  getDisplayedMetricValue,
  type EditableMetricField,
  type FieldDef,
  type QuickEditState,
} from '@/lib/tankFields';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

interface TankDetailPanelProps {
  tank: Tank;
  bercarioLote?: BercarioLote;
  recriaLote?: RecriaLote;
  engordaLote?: EngordaLote;
  onClose: () => void;
}

export default function TankDetailPanel({
  tank,
  bercarioLote,
  recriaLote,
  engordaLote,
  onClose,
}: TankDetailPanelProps) {
  const now = new Date();
  const [isPhaseTooltipOpen, setIsPhaseTooltipOpen] = useState(false);
  const phaseSubfaseDraft = tank.subfase ?? '';
  const [quickEdit, setQuickEdit] = useState<QuickEditState | null>(null);
  const [isAreaEditing, setIsAreaEditing] = useState(false);
  const [areaDraft, setAreaDraft] = useState(tank.area_m2.toString());
  const [inclusaoQtd, setInclusaoQtd] = useState('');
  const [inclusaoMes, setInclusaoMes] = useState(now.getMonth() + 1);
  const [inclusaoAno, setInclusaoAno] = useState(now.getFullYear());
  const [requestedOrigin, setOrigemTankId] = useState<number | null>(null);
  const [isEditingSaldo, setIsEditingSaldo] = useState(false);
  const [saldoDraft, setSaldoDraft] = useState('');
  const skipSaldoBlurCommitRef = useRef(false);
  const skipBlurCommitRef = useRef(false);
  const skipAreaBlurCommitRef = useRef(false);
  const firstPhaseButtonRef = useRef<HTMLButtonElement | null>(null);

  const updateTankPhase = useStore((s) => s.updateTankPhase);
  const updateTankArea = useStore((s) => s.updateTankArea);
  const updateBercarioLote = useStore((s) => s.updateBercarioLote);
  const updateRecriaLote = useStore((s) => s.updateRecriaLote);
  const updateEngordaLote = useStore((s) => s.updateEngordaLote);
  const addMovimentacao = useStore((s) => s.addMovimentacao);
  const transferirPeixes = useStore((s) => s.transferirPeixes);
  const addBercarioLote = useStore((s) => s.addBercarioLote);
  const addRecriaLote = useStore((s) => s.addRecriaLote);
  const addEngordaLote = useStore((s) => s.addEngordaLote);
  const allTanks = useStore((s) => s.activeTanks);
  const movimentacoes = useStore((s) => s.activeMovimentacoes);

  const saldoAtual = useMemo(() => saldoDoTanque(tank.id, movimentacoes), [tank.id, movimentacoes]);

  /** Fase de origem típica no fluxo: berçário → recria → engorda. */
  const origemPhase: Exclude<TankPhase, 'vazio'> | null =
    tank.phase === 'recria' ? 'bercario' : tank.phase === 'engorda' ? 'recria' : null;
  const isTransferPhase = origemPhase != null;

  const tanquesOrigem = useMemo(() => {
    if (!origemPhase) return [];
    return allTanks.filter((t) => t.phase === origemPhase && t.id !== tank.id);
  }, [allTanks, origemPhase, tank.id]);

  const origemTankId =
    tanquesOrigem.find((t) => t.id === requestedOrigin)?.id ?? tanquesOrigem[0]?.id ?? null;
  const pesoOrigem = useStore(
    (s) =>
      (tank.phase === 'engorda' ? s.activeRecriaLotes : s.activeBercarioLotes).find(
        (l) => l.tankId === origemTankId
      )?.peso_transferencia_kg ?? 0
  );
  const premissas = useStore((s) => s.activePremissas);
  const saldoOrigem = useMemo(
    () => (origemTankId != null ? saldoDoTanque(origemTankId, movimentacoes) : null),
    [origemTankId, movimentacoes]
  );

  const lote = useMemo(() => {
    if (tank.phase === 'bercario') return bercarioLote;
    if (tank.phase === 'recria') return recriaLote;
    if (tank.phase === 'engorda') return engordaLote;
    return undefined;
  }, [tank.phase, bercarioLote, recriaLote, engordaLote]);

  const fields = useMemo(() => {
    if (tank.phase === 'vazio') return [];
    return PHASE_FIELDS[tank.phase] ?? [];
  }, [tank.phase]);

  // Saldo unitário fica no formulário de inclusão; omitir da lista de métricas.
  const capacityFields = useMemo(
    () => fields.filter((f) => f.section === 'capacity' && !f.hidden && f.key !== 'qtd_peixes'),
    [fields]
  );
  const feedingFields = useMemo(
    () => fields.filter((f) => f.section === 'feeding' && !f.hidden),
    [fields]
  );

  const handleInitializeLote = () => {
    if (tank.phase === 'bercario' && !bercarioLote) {
      addBercarioLote({
        tankId: tank.id,
        nome: '',
        qtd_peixes: 0,
        peso_entrada_kg: 0,
        peso_ganhar_kg: 0,
        racao_periodo_kg: 0,
        peso_total_kg: 0,
        densidade_kg_m2: 0,
        peso_transferencia_kg: 0.1,
        racao_dia_sc: 0,
        racao_mes_sc: 0,
        racao_total_sc: 0,
      });
    } else if (tank.phase === 'recria' && !recriaLote) {
      addRecriaLote({
        tankId: tank.id,
        qtd_peixes: 0,
        peso_entrada_kg: 0,
        peso_ganhar_kg: 0,
        racao_periodo_kg: 0,
        peso_total_kg: 0,
        densidade_kg_m2: 0,
        peso_transferencia_kg: 0.7,
        racao_dia_sc: 0,
        racao_mes_sc: 0,
        racao_total_sc: 0,
        periodo_meses: premissas.periodo_recria || 5,
      });
    } else if (tank.phase === 'engorda' && !engordaLote) {
      addEngordaLote({
        tankId: tank.id,
        modulo: '',
        qtd_peixes: 0,
        peso_entrada_kg: 0,
        peso_ganhar_kg: 0,
        racao_periodo_kg: 0,
        conversao_alimentar: premissas.conversao_alimentar || 2,
        peso_final_kg_peixe: premissas.peso_final_engorda || 2.5,
        peso_total_kg: 0,
        densidade_kg_m2: 0,
        racao_dia_sc: 0,
        racao_mes_sc: 0,
        racao_total_sc: 0,
        periodo_meses: premissas.periodo_engorda || 5,
      });
    }
  };

  const openQuickEdit = ({
    fieldKey,
    label,
    value,
    unit,
    step = '0.001',
    integer = false,
    scale = 1,
  }: {
    fieldKey: EditableMetricField;
    label: string;
    value: number;
    unit?: string;
    step?: string;
    integer?: boolean;
    scale?: number;
  }) => {
    skipBlurCommitRef.current = false;
    setQuickEdit({
      fieldKey,
      label,
      unit,
      step,
      integer,
      scale,
      inputValue: (value * scale).toString(),
    });
  };

  const updateQuickEditInputValue = (value: string) => {
    setQuickEdit((prev) => (prev ? { ...prev, inputValue: value } : prev));
  };

  const handleEditField = (field: FieldDef, value: number) => {
    openQuickEdit({
      fieldKey: field.key,
      label: field.label,
      value,
      unit: field.unit,
      step: field.step,
      integer: field.integer,
      scale: field.scale,
    });
  };

  const handleQuickEditSave = () => {
    if (!quickEdit) return true;
    const parsed = Number(quickEdit.inputValue.replace(',', '.'));
    if (
      !quickEdit.inputValue.trim() ||
      !Number.isFinite(parsed) ||
      parsed < 0 ||
      (quickEdit.fieldKey === 'periodo_meses' && parsed < 1)
    ) {
      setQuickEdit(null);
      return false;
    }
    const normalizedValue = quickEdit.integer ? Math.round(parsed) : parsed;
    const storedValue = normalizedValue / (quickEdit.scale ?? 1);

    if (tank.phase === 'bercario') {
      const patch: Partial<BercarioLote> = { [quickEdit.fieldKey]: storedValue };

      if (quickEdit.fieldKey === 'peso_entrada_kg') {
        const qtdPeixes = getLoteValue(lote, 'qtd_peixes');
        patch.peso_entrada_kg = storedValue * qtdPeixes;
      }

      updateBercarioLote(tank.id, patch);
    } else if (tank.phase === 'recria') {
      const patch: Partial<RecriaLote> = { [quickEdit.fieldKey]: storedValue };
      updateRecriaLote(tank.id, patch);
    } else if (tank.phase === 'engorda') {
      const patch: Partial<EngordaLote> = { [quickEdit.fieldKey]: storedValue };
      updateEngordaLote(tank.id, patch);
    }

    setQuickEdit(null);
    return true;
  };

  const handleInlineKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      skipBlurCommitRef.current = true;
      setQuickEdit(null);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      handleQuickEditSave();
      return;
    }
  };

  const handleInlineBlur = () => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }
    handleQuickEditSave();
  };

  useEffect(() => {
    if (!isPhaseTooltipOpen) return;
    const id = requestAnimationFrame(() => {
      firstPhaseButtonRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [isPhaseTooltipOpen]);

  const openAreaEdit = () => {
    handleQuickEditSave();
    skipAreaBlurCommitRef.current = false;
    setIsAreaEditing(true);
    setAreaDraft(tank.area_m2.toString());
  };

  const handleAreaSave = () => {
    const parsed = Number(areaDraft.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      updateTankArea(tank.id, parsed);
    } else {
      setAreaDraft(tank.area_m2.toString());
    }
    setIsAreaEditing(false);
  };

  const handleAreaKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      skipAreaBlurCommitRef.current = true;
      setAreaDraft(tank.area_m2.toString());
      setIsAreaEditing(false);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      handleAreaSave();
    }
  };

  const handleAreaBlur = () => {
    if (skipAreaBlurCommitRef.current) {
      skipAreaBlurCommitRef.current = false;
      return;
    }
    handleAreaSave();
  };

  const applyPhaseChange = (nextPhase: TankPhase) => {
    if (nextPhase === 'vazio' && hasLoteActive) {
      const ok = window.confirm(
        'Mudar para Vazio encerrará o lote e registrará a saída de todo o saldo restante. Deseja continuar?'
      );
      if (!ok) return;
    }
    if (nextPhase !== 'vazio' && nextPhase !== tank.phase && hasLoteActive) {
      const ok = window.confirm(
        `Mudar a fase para ${PHASE_LABELS[nextPhase]} migrará o lote atual. Deseja continuar?`
      );
      if (!ok) return;
    }
    handleQuickEditSave();
    updateTankPhase(tank.id, nextPhase, phaseSubfaseDraft.trim() || undefined);
    setIsPhaseTooltipOpen(false);
  };

  const hasLoteActive =
    (tank.phase === 'bercario' && bercarioLote) ||
    (tank.phase === 'recria' && recriaLote) ||
    (tank.phase === 'engorda' && engordaLote);

  const movimentoLabel =
    tank.phase === 'bercario'
      ? 'Incluir alevinos'
      : tank.phase === 'recria'
        ? 'Transferir do berçário'
        : tank.phase === 'engorda'
          ? 'Transferir da recria'
          : 'Movimentar';
  const inclusaoQtdNum = Math.max(0, Math.floor(Number(inclusaoQtd.replace(/\D/g, '')) || 0));
  const dataValida =
    inclusaoMes >= 1 && inclusaoMes <= 12 && inclusaoAno >= 1900 && inclusaoAno <= 3000;
  const podePovoar = !isTransferPhase && inclusaoQtdNum > 0 && dataValida;
  const podeTransferir =
    isTransferPhase &&
    origemTankId != null &&
    inclusaoQtdNum > 0 &&
    dataValida &&
    saldoOrigem != null &&
    pesoOrigem > 0 &&
    saldoOrigem > 0 &&
    inclusaoQtdNum <= saldoOrigem;
  const podeSubmeter = isTransferPhase ? podeTransferir : podePovoar;

  const handleMovimentarPeixes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!podeSubmeter || tank.phase === 'vazio') return;
    handleQuickEditSave();

    if (isTransferPhase && origemTankId != null) {
      transferirPeixes({
        origemTankId,
        destinoTankId: tank.id,
        quantidade: inclusaoQtdNum,
        faseDestino: tank.phase,
        ano: inclusaoAno,
        mes: inclusaoMes,
      });
    } else {
      addMovimentacao({
        tankId: tank.id,
        tipo: 'povoamento',
        direcao: 'entrada',
        quantidade: inclusaoQtdNum,
        ano: inclusaoAno,
        mes: inclusaoMes,
        faseTanque: tank.phase,
      });
    }
    setInclusaoQtd('');
  };

  // Correção de saldo: edição direta do total. A diferença vira uma
  // movimentação de `ajuste` (entrada se subiu, saída se baixou), registrando
  // o antes → depois na descrição para o histórico.
  const openSaldoEdit = () => {
    setSaldoDraft(String(saldoAtual));
    skipSaldoBlurCommitRef.current = false;
    setIsEditingSaldo(true);
  };

  const commitSaldoEdit = () => {
    if (!saldoDraft.trim()) {
      setIsEditingSaldo(false);
      return;
    }
    const novo = Math.max(0, Math.floor(Number(saldoDraft.replace(/\D/g, '')) || 0));
    if (!Number.isSafeInteger(novo)) {
      setIsEditingSaldo(false);
      return;
    }
    const delta = novo - saldoAtual;
    if (delta !== 0 && tank.phase !== 'vazio') {
      handleQuickEditSave();
      const ano = now.getFullYear();
      const mes = now.getMonth() + 1;
      const descricao = `Correção de saldo: ${saldoAtual.toLocaleString('pt-BR')} → ${novo.toLocaleString('pt-BR')}`;

      // O banco registra o histórico e o ajuste na mesma transação.
      addMovimentacao({
        tankId: tank.id,
        tipo: 'ajuste',
        direcao: delta > 0 ? 'entrada' : 'saida',
        quantidade: Math.abs(delta),
        ano,
        mes,
        faseTanque: tank.phase,
        descricao,
      });
    }
    setIsEditingSaldo(false);
  };

  const cancelSaldoEdit = () => {
    setIsEditingSaldo(false);
    setSaldoDraft('');
  };

  const handleSaldoKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      skipSaldoBlurCommitRef.current = true;
      commitSaldoEdit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      skipSaldoBlurCommitRef.current = true;
      cancelSaldoEdit();
    }
  };

  const handleSaldoBlur = () => {
    if (skipSaldoBlurCommitRef.current) {
      skipSaldoBlurCommitRef.current = false;
      return;
    }
    commitSaldoEdit();
  };

  const renderPeriodoEdit = () => {
    if (tank.phase === 'bercario' || !lote) return null;
    const meses = getLoteValue(lote, 'periodo_meses');
    if (quickEdit?.fieldKey === 'periodo_meses') {
      return (
        <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm ring-2 ring-brand/25">
          <Clock className="h-3.5 w-3.5 text-primary" />
          <input
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            type="number"
            step="1"
            value={quickEdit.inputValue}
            onChange={(e) => updateQuickEditInputValue(e.target.value)}
            onBlur={handleInlineBlur}
            onKeyDown={handleInlineKeyDown}
            aria-label="Período em meses"
            className="w-10 bg-transparent text-xs font-semibold tabular-nums text-foreground outline-none"
          />
          <span className="text-primary">meses</span>
        </div>
      );
    }
    return (
      <button
        type="button"
        className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm transition-colors hover:bg-accent"
        title="Clique para editar período"
        onClick={() =>
          openQuickEdit({
            fieldKey: 'periodo_meses',
            label: 'Período (meses)',
            value: meses,
            unit: 'meses',
            step: '1',
            integer: true,
          })
        }
      >
        <Clock className="h-3.5 w-3.5 text-primary" />
        {meses} {meses === 1 ? 'mês' : 'meses'}{' '}
        <Pencil size={12} className="text-muted-foreground" />
      </button>
    );
  };

  return (
    <div className="@container flex flex-col">
      {/* Header */}
      <div className="flex items-start gap-2 p-4 sm:px-7 sm:py-5">
        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Tanque{' '}
              <span className="text-primary font-bold text-[28px] sm:text-[32px]">
                {String(tank.id).padStart(2, '0')}
              </span>
            </h2>
            <Popover open={isPhaseTooltipOpen} onOpenChange={setIsPhaseTooltipOpen}>
              <PopoverTrigger
                render={<button type="button" className="inline-flex cursor-pointer" />}
              >
                <span className="flex items-center gap-2 rounded-full border py-1.5 px-3 text-sm font-medium hover:bg-muted">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: 'var(--phase-' + tank.phase + ')' }}
                  />
                  {PHASE_LABELS[tank.phase]}
                  <ChevronDown size={14} />
                </span>
              </PopoverTrigger>
              <PopoverContent
                className="w-48 max-w-[calc(100vw-2rem)] p-2"
                side="bottom"
                align="start"
                sideOffset={6}
              >
                <PhaseChangeMenu
                  currentPhase={tank.phase}
                  onSelect={applyPhaseChange}
                  firstItemRef={firstPhaseButtonRef}
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground sm:text-sm">
            {isAreaEditing ? (
              <span className="flex min-w-0 items-center gap-1.5 rounded-md bg-muted px-2 py-1 ring-1 ring-brand-foreground/25">
                <Droplets className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                <input
                  autoFocus
                  onFocus={(e) => e.currentTarget.select()}
                  type="number"
                  min="1"
                  step="1"
                  value={areaDraft}
                  onChange={(event) => setAreaDraft(event.target.value)}
                  onBlur={handleAreaBlur}
                  onKeyDown={handleAreaKeyDown}
                  aria-label="Área do tanque em metros quadrados"
                  className="w-24 bg-transparent text-xs font-medium text-foreground outline-none sm:text-sm"
                />
                <span>m²</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={openAreaEdit}
                className="flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-muted hover:text-foreground"
                title="Clique para editar a área do tanque"
              >
                <Droplets className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                {tank.area_m2.toLocaleString('pt-BR')} m² (
                {tank.area_ha.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} ha)
                <Pencil className="h-3 w-3 shrink-0 opacity-60" />
              </button>
            )}
            {renderPeriodoEdit()}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              handleQuickEditSave();
              if (isAreaEditing) handleAreaSave();
              setIsPhaseTooltipOpen(false);
              onClose();
            }}
            className="border w-10 h-10 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors sm:h-8 sm:w-8"
            aria-label="Fechar detalhes do tanque"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="px-4 pb-5 sm:px-7 sm:pb-6">
        {!hasLoteActive && tank.phase !== 'vazio' ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/15">
              <Package className="h-6 w-6 text-primary" />
            </div>
            <h3 className="mb-1.5 text-base font-semibold text-foreground">Sem lote cadastrado</h3>
            <p className="mb-6 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Fase{' '}
              <strong className="font-semibold text-foreground">{PHASE_LABELS[tank.phase]}</strong>{' '}
              definida, mas ainda sem lote para gerar as projeções.
            </p>
            <Button
              onClick={handleInitializeLote}
              className="rounded-full px-6 text-sm font-medium shadow-sm shadow-primary/25 transition-transform hover:scale-[1.03]"
            >
              <Pencil className="h-4 w-4" />
              Inicializar Lote
            </Button>
          </div>
        ) : tank.phase === 'vazio' ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted ring-1 ring-border">
              <Droplets className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mb-1.5 text-base font-semibold text-foreground">Tanque vazio</h3>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Altere a fase no topo para designar um novo lote e calcular as projeções de
              crescimento.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 @min-[680px]:grid-cols-4 gap-y-4 rounded-xl bg-[#edf7f6] py-4 sm:py-5 mb-6">
              <div className="px-3 sm:px-6">
                <p className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#356266] mb-1">
                  <Fish size={16} />
                  Saldo de peixes
                </p>
                {isEditingSaldo ? (
                  <div className="flex items-center gap-1 rounded-lg border border-white bg-white px-2 py-1 shadow-sm ring-2 ring-brand/30">
                    <input
                      autoFocus
                      onFocus={(e) => e.currentTarget.select()}
                      type="text"
                      inputMode="numeric"
                      value={saldoDraft}
                      onChange={(e) => setSaldoDraft(e.target.value.replace(/\D/g, ''))}
                      onKeyDown={handleSaldoKeyDown}
                      onBlur={handleSaldoBlur}
                      aria-label="Editar saldo total"
                      className="min-w-0 w-full max-w-20 bg-transparent text-sm font-bold tabular-nums text-brand outline-none"
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitSaldoEdit}
                      aria-label="Confirmar novo saldo"
                      className="rounded p-0.5 text-emerald-600 transition-colors hover:bg-emerald-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={cancelSaldoEdit}
                      aria-label="Cancelar edição"
                      className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl font-semibold tabular-nums">
                      {saldoAtual.toLocaleString('pt-BR')}
                    </span>

                    <button
                      type="button"
                      onClick={openSaldoEdit}
                      aria-label="Corrigir saldo"
                      title="Corrigir saldo"
                      className="ml-0.5 rounded p-0.5 text-brand/60 transition-colors hover:bg-brand/10 hover:text-brand"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              {capacityFields
                .filter((f) => f.computed)
                .map(({ icon: Icon, ...field }) => (
                  <div
                    key={field.key}
                    className="px-3 sm:px-6 even:border-l @min-[680px]:border-l border-[#cde4e2]"
                  >
                    <p className="flex items-center gap-2 text-xs sm:text-sm text-[#356266] font-medium mb-1">
                      <Icon size={16} />
                      {field.key === 'peso_total_kg'
                        ? 'Biomassa total'
                        : field.key === 'peso_ganhar_kg'
                          ? 'Peso a ganhar'
                          : field.label}
                    </p>
                    <p className="text-xl sm:text-2xl font-semibold tabular-nums">
                      {getDisplayedMetricValue(tank.phase, lote, {
                        ...field,
                        icon: Icon,
                      }).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}{' '}
                      <span className="text-sm font-normal text-muted-foreground">
                        {field.unit}
                      </span>
                    </p>
                  </div>
                ))}
            </div>
            <div className="grid gap-6 @min-[700px]:grid-cols-2 @min-[1100px]:grid-cols-[1.2fr_1fr_1fr]">
              <form
                onSubmit={handleMovimentarPeixes}
                className="@container min-w-0 @min-[700px]:col-span-2 @min-[1100px]:col-span-1"
              >
                <h3 className="flex items-center gap-2.5 font-semibold text-base mb-3">
                  <ArrowRightLeft className="text-primary" size={18} />
                  {movimentoLabel}
                </h3>
                <div className="space-y-3">
                  {isTransferPhase && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="block">
                        <span className="text-xs font-medium text-muted-foreground">
                          Tanque de origem
                        </span>
                        {tanquesOrigem.length === 0 ? (
                          <p className="mt-1 rounded-md border border-dashed border-border px-2 py-2 text-xs text-muted-foreground">
                            Nenhum tanque em {origemPhase ? PHASE_LABELS[origemPhase] : 'origem'}{' '}
                            disponível.
                          </p>
                        ) : (
                          <Select
                            value={origemTankId != null ? String(origemTankId) : ''}
                            onValueChange={(v) => setOrigemTankId(Number(v))}
                          >
                            <SelectTrigger
                              aria-label="Tanque de origem"
                              className="mt-1 data-[size=default]:h-10 w-full rounded-lg focus-visible:border-brand focus-visible:ring-brand/20"
                            >
                              <SelectValue>
                                <span className="truncate text-sm">
                                  {origemTankId != null
                                    ? `Tanque ${origemTankId.toString().padStart(2, '0')}`
                                    : 'Selecione'}
                                </span>
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {tanquesOrigem.map((t) => {
                                const s = saldoDoTanque(t.id, movimentacoes);
                                return (
                                  <SelectItem key={t.id} value={String(t.id)}>
                                    Tanque {t.id.toString().padStart(2, '0')} ·{' '}
                                    {s.toLocaleString('pt-BR')} un
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                      {saldoOrigem != null && (
                        <div className="flex flex-col justify-center rounded-lg bg-muted/70 px-3 py-1">
                          <span className="text-xs text-muted-foreground">Saldo na origem</span>
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            {saldoOrigem.toLocaleString('pt-BR')} un
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 @min-[365px]:grid-cols-[1fr_1.25fr_0.9fr] gap-2.5">
                    <label className="col-span-2 block @min-[365px]:col-span-1">
                      <span className="text-xs font-medium text-muted-foreground">
                        Quantidade (un)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={inclusaoQtd}
                        onChange={(e) => setInclusaoQtd(e.target.value.replace(/\D/g, ''))}
                        className="mt-1 h-10 w-full rounded-lg border border-input bg-card px-2 py-1.5 text-sm tabular-nums outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                      />
                      {isTransferPhase && saldoOrigem != null && inclusaoQtdNum > saldoOrigem && (
                        <span className="mt-1 block text-[10px] text-red-600">
                          Acima do saldo da origem
                        </span>
                      )}
                    </label>
                    <div className="block">
                      <span className="text-xs font-medium text-muted-foreground">Mês</span>
                      <Select
                        value={String(inclusaoMes)}
                        onValueChange={(v) => setInclusaoMes(Number(v))}
                      >
                        <SelectTrigger
                          aria-label="Mês"
                          className="mt-1 data-[size=default]:h-10 w-full rounded-lg focus-visible:border-brand focus-visible:ring-brand/20"
                        >
                          <SelectValue>
                            <span className="truncate text-sm">
                              {MONTH_LABELS[inclusaoMes - 1]}
                            </span>
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {MONTH_LABELS.map((label, i) => (
                            <SelectItem key={label} value={String(i + 1)}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="block">
                      <span className="text-xs font-medium text-muted-foreground">Ano</span>
                      <input
                        type="number"
                        min={1900}
                        max={3000}
                        step={1}
                        value={inclusaoAno}
                        onChange={(e) =>
                          setInclusaoAno(Math.floor(Number(e.target.value) || now.getFullYear()))
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-input bg-card px-2 py-1.5 text-sm tabular-nums outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                      />
                    </label>
                    {isTransferPhase && origemTankId !== null && pesoOrigem <= 0 && (
                      <p role="alert" className="col-span-full text-xs text-amber-800">
                        Defina o peso de transferência no tanque de origem.
                      </p>
                    )}
                    <div className="col-span-full flex items-end mt-1">
                      <Button
                        type="submit"
                        disabled={!podeSubmeter}
                        className="h-10 w-full rounded-lg bg-brand text-sm font-semibold text-brand-foreground shadow-sm hover:bg-brand/90 disabled:opacity-50"
                      >
                        {isTransferPhase ? (
                          <>
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            Transferir
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Incluir
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  {tank.phase === 'engorda' && (
                    <p className="text-xs leading-snug text-muted-foreground">
                      O saldo da engorda reduz com a{' '}
                      <span className="font-medium text-foreground/80">venda de peixe</span> em
                      Custos (abate vinculado ao tanque).
                    </p>
                  )}
                </div>
              </form>
              <section className="@min-[1100px]:border-l @min-[1100px]:pl-6 min-w-0">
                <h3 className="flex items-center gap-2.5 font-semibold text-base mb-2">
                  <SlidersHorizontal className="text-primary" size={18} />
                  Parâmetros do lote
                </h3>
                <MetricFieldsList
                  fields={capacityFields.filter((f) => !f.computed)}
                  phase={tank.phase}
                  lote={lote}
                  quickEdit={quickEdit}
                  onEditField={handleEditField}
                  onEditChange={updateQuickEditInputValue}
                  onEditBlur={handleInlineBlur}
                  onEditKeyDown={handleInlineKeyDown}
                />
              </section>
              <section className="@min-[700px]:border-l @min-[700px]:pl-6 min-w-0">
                <h3 className="flex items-center gap-2.5 font-semibold text-base mb-2">
                  <Wheat className="text-primary" size={18} />
                  Consumo de ração
                </h3>
                <MetricFieldsList
                  fields={feedingFields}
                  phase={tank.phase}
                  lote={lote}
                  quickEdit={quickEdit}
                  onEditField={handleEditField}
                  onEditChange={updateQuickEditInputValue}
                  onEditBlur={handleInlineBlur}
                  onEditKeyDown={handleInlineKeyDown}
                />
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
