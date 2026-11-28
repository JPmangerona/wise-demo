import { TriangleAlert } from 'lucide-react';

type Props = { id: string; length: number; limit: number };

export function CharacterLimitHint({ id, length, limit }: Props) {
  return (
    <div id={id} className="mt-1">
      {length < limit && <p className="text-xs text-slate-600">{length}/{limit} caracteres</p>}
      <div role="status">
        {length >= limit && (
          <p className="flex items-center gap-2 rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            <TriangleAlert size={16} aria-hidden="true" className="shrink-0" />
            {length === limit
              ? `Limite de ${limit} caracteres atingido.`
              : `Limite de ${limit} caracteres excedido. Reduza o texto para salvar.`}
          </p>
        )}
      </div>
    </div>
  );
}
