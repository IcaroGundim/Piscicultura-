'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/lib/format';
import {
  CATEGORIA_LANCAMENTO_LABELS,
  PHASE_LABELS,
  type CategoriaLancamento,
  type Lancamento,
  type TipoLancamento,
} from '@/lib/types';
import { CATEGORIA_UNIDADES, CATEGORIAS_CUSTO, CATEGORIAS_RECEITA } from '@/lib/lancamentos';
import { useStore, type VendaVinculo } from '@/lib/store';
import { parseAmount as parseNum } from '@/lib/lancamentos';
import { saldoDoTanque } from '@/lib/movimentacoes';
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

/** Mantém apenas dígitos (quantidade inteira de peixes). */
function sanitizeInteger(value: string): string {
  return value.replace(/\D/g, '');
}

interface LancamentoDialogProps {
  open: boolean;
  onClose: () => void;
  initial?: Lancamento | null;
  mesPadrao: number;
  anoPadrao: number;
  filtro: CategoriaLancamento | 'todas';
  tipo?: TipoLancamento;
  onSave: (input: Omit<Lancamento, 'id'>, vinculo?: VendaVinculo) => void;
}

export default function LancamentoDialog(props: LancamentoDialogProps) {
  return props.open ? <LancamentoForm {...props} /> : null;
}
function LancamentoForm({
  open,
  onClose,
  initial,
  mesPadrao,
  anoPadrao,
  filtro,
  tipo = 'custo',
  onSave,
}: LancamentoDialogProps) {
  const effectiveTipo: TipoLancamento = initial?.tipo ?? tipo;
  const categoriasDisponiveis: CategoriaLancamento[] =
    effectiveTipo === 'receita' ? [...CATEGORIAS_RECEITA] : [...CATEGORIAS_CUSTO];
  const categoriaPadrao: CategoriaLancamento =
    filtro !== 'todas' ? filtro : effectiveTipo === 'receita' ? 'venda_peixe' : 'racao';

  const tanks = useStore((s) => s.activeTanks);
  const movimentacoes = useStore((s) => s.activeMovimentacoes);

  const linked = initial ? movimentacoes.find((m) => m.lancamentoId === initial.id) : undefined;
  const [mes, setMes] = useState(initial?.mes ?? (mesPadrao || new Date().getMonth() + 1));
  const [ano, setAno] = useState(initial?.ano ?? anoPadrao);
  const [categoria, setCategoria] = useState<CategoriaLancamento>(
    initial?.categoria ?? categoriaPadrao
  );
  const [quantidade, setQuantidade] = useState(
    initial ? String(initial.quantidade).replace('.', ',') : ''
  );
  const [precoUnitario, setPrecoUnitario] = useState(
    initial ? String(initial.precoUnitario).replace('.', ',') : ''
  );
  const [responsavel, setResponsavel] = useState(initial?.responsavelPagamento ?? '');
  const [descricao, setDescricao] = useState(initial?.descricao ?? '');
  const [tankOrigemId, setTankOrigemId] = useState<number | null>(null);
  const [qtdPeixes, setQtdPeixes] = useState('');
  const quantidadeNum = parseNum(quantidade);
  const precoUnitarioNum = parseNum(precoUnitario);
  const qtdPeixesNum = Math.max(0, Math.floor(parseNum(qtdPeixes)));
  const total = quantidadeNum * precoUnitarioNum;
  const unidade = CATEGORIA_UNIDADES[categoria];
  const isReceita = effectiveTipo === 'receita';
  // Vínculo com tanque só na criação de uma venda de peixe (não na edição).
  const podeVincularTanque = isReceita && categoria === 'venda_peixe' && !initial;

  // Saldo do tanque de origem em nº de peixes (livro de movimentações).
  const saldoOrigem = tankOrigemId != null ? saldoDoTanque(tankOrigemId, movimentacoes) : null;
  const invalido =
    podeVincularTanque &&
    tankOrigemId != null &&
    (qtdPeixesNum <= 0 || qtdPeixesNum > (saldoOrigem ?? 0));
  const exigeResponsavel = !isReceita && (!initial || !!initial.responsavelPagamento);
  const bloqueado =
    (exigeResponsavel && !responsavel.trim()) ||
    invalido ||
    quantidadeNum <= 0 ||
    precoUnitarioNum <= 0 ||
    !Number.isFinite(total);
  const titulo = initial
    ? isReceita
      ? 'Editar receita'
      : 'Editar lançamento'
    : isReceita
      ? 'Nova receita'
      : 'Novo lançamento';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (bloqueado) return;
    const desc = descricao.trim();
    const vinculo: VendaVinculo | undefined =
      podeVincularTanque && tankOrigemId != null && qtdPeixesNum > 0
        ? { tankId: tankOrigemId, qtdPeixes: qtdPeixesNum }
        : undefined;
    onSave(
      {
        mes,
        ano,
        tipo: effectiveTipo,
        categoria,
        quantidade: quantidadeNum,
        precoUnitario: precoUnitarioNum,
        ...(!isReceita && responsavel.trim() ? { responsavelPagamento: responsavel.trim() } : {}),
        descricao: desc || undefined,
      },
      vinculo
    );
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto bg-card p-5">
        <DialogTitle className="text-xl font-semibold tracking-tight">{titulo}</DialogTitle>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="block">
              <span className="text-xs font-semibold text-muted-foreground">Mês</span>
              <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                <SelectTrigger className="mt-1 h-10 w-full">
                  <SelectValue>
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        {String(mes).padStart(2, '0')}
                      </span>
                      <span className="truncate">{MONTH_LABELS[mes - 1]}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MONTH_LABELS.map((label, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span>{label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">Ano</span>
              <input
                type="number"
                min={1900}
                max={3000}
                step={1}
                value={ano}
                onChange={(e) => setAno(Math.floor(Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="block">
            <span className="text-xs font-semibold text-muted-foreground">Categoria</span>
            <Select
              disabled={!!linked}
              value={categoria}
              onValueChange={(v) => setCategoria(v as CategoriaLancamento)}
            >
              <SelectTrigger className="mt-1 h-10 w-full">
                <SelectValue>
                  <span className="truncate">{CATEGORIA_LANCAMENTO_LABELS[categoria]}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {categoriasDisponiveis.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    <span className="flex items-center gap-2">
                      <span>{CATEGORIA_LANCAMENTO_LABELS[cat]}</span>
                      <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">
                        {CATEGORIA_UNIDADES[cat]}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">
                Quantidade ({unidade})
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground">
                Preço unitário (R$)
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={precoUnitario}
                onChange={(e) => setPrecoUnitario(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm tabular-nums"
              />
            </label>
          </div>

          {linked && (
            <p className="p-3 bg-accent rounded-lg text-sm">
              Venda vinculada ao tanque {linked.tankId} ·{' '}
              {linked.quantidade.toLocaleString('pt-BR')} peixes. Para alterar a categoria ou o
              abate, exclua e refaça a venda.
            </p>
          )}
          {podeVincularTanque && (
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-brand">
                Abater peixes de um tanque
              </span>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div className="block">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Tanque de origem
                  </span>
                  <Select
                    value={tankOrigemId != null ? String(tankOrigemId) : 'nenhum'}
                    onValueChange={(v) => setTankOrigemId(v === 'nenhum' ? null : Number(v))}
                  >
                    <SelectTrigger className="mt-1 h-9 w-full">
                      <SelectValue>
                        <span className="truncate">
                          {tankOrigemId != null
                            ? `Tanque ${tankOrigemId.toString().padStart(2, '0')}`
                            : 'Nenhum'}
                        </span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nenhum">Nenhum</SelectItem>
                      {tanks
                        .filter((t) => t.phase !== 'vazio')
                        .map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            Tanque {t.id.toString().padStart(2, '0')} · {PHASE_LABELS[t.phase]}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <label className="block">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Qtd. peixes abatidos
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={qtdPeixes}
                    disabled={tankOrigemId == null}
                    onChange={(e) => setQtdPeixes(sanitizeInteger(e.target.value))}
                    className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm tabular-nums disabled:opacity-50"
                  />
                </label>
              </div>
              {saldoOrigem != null && (
                <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
                  Saldo atual: {saldoOrigem.toLocaleString('pt-BR')} peixes
                  {invalido ? (
                    <span role="alert" className="block text-red-700">
                      Informe uma quantidade positiva dentro do saldo disponível.
                    </span>
                  ) : (
                    qtdPeixesNum > 0 && (
                      <>
                        {' '}
                        → restará {Math.max(0, saldoOrigem - qtdPeixesNum).toLocaleString('pt-BR')}
                      </>
                    )
                  )}
                </p>
              )}
            </div>
          )}

          {!isReceita && (
            <label className="block">
              <span className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-muted-foreground">
                  Responsável pelo pagamento
                </span>
                <span className="text-[10px] text-muted-foreground/70">
                  {exigeResponsavel ? 'obrigatório' : 'opcional'}
                </span>
              </span>
              <input
                type="text"
                required={exigeResponsavel}
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                placeholder="Nome de quem pagou"
                maxLength={100}
                className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
              />
            </label>
          )}

          <label className="block">
            <span className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-muted-foreground">Descrição</span>
              <span className="text-[10px] text-muted-foreground/70">opcional</span>
            </span>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: lote 042, fornecedor X…"
              maxLength={120}
              className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            />
          </label>

          <div className="flex items-center justify-between rounded-md bg-accent px-3 py-2">
            <span className="text-xs font-medium text-brand">Total</span>
            <span className="text-base font-semibold tabular-nums text-foreground">
              {formatMoney(total)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={bloqueado}
              className={cn(
                'rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground',
                'hover:bg-brand/90 disabled:opacity-50'
              )}
            >
              Salvar
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
