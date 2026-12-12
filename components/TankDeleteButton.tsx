'use client';

import { useStore } from '@/lib/store';
import { Trash2 } from 'lucide-react';

interface TankDeleteButtonProps {
  tankId: number;
}

export default function TankDeleteButton({ tankId }: TankDeleteButtonProps) {
  const removeTank = useStore((s) => s.removeTank);

  const handleConfirm = () => {
    const confirmed = window.confirm(
      `Remover Tanque #${String(tankId).padStart(2, '0')}? Todos os dados de lote serão perdidos.`
    );
    if (confirmed) {
      removeTank(tankId);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleConfirm();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center gap-2 w-full rounded-lg px-2.5 py-2 text-sm text-red-700 hover:bg-red-50"
      title={`Remover Tanque #${String(tankId).padStart(2, '0')}`}
      aria-label={`Remover Tanque #${String(tankId).padStart(2, '0')}`}
    >
      <Trash2 className="h-3.5 w-3.5" />
      Remover tanque
    </button>
  );
}
