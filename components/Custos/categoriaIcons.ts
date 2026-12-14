import {
  Wheat,
  Wrench,
  Fish,
  Fuel,
  Users,
  Boxes,
  Package,
  ShoppingBag,
  type LucideIcon,
} from 'lucide-react';
import type { CategoriaLancamento } from '@/lib/types';

export const categoriaIcons = {
  racao: Wheat,
  ferramentas: Wrench,
  sal_grosso: Fish,
  cal: Fuel,
  mao_obra: Users,
  outras: Boxes,
  venda_peixe: Fish,
  venda_processados: Package,
  outras_receitas: ShoppingBag,
} satisfies Record<CategoriaLancamento, LucideIcon>;
