import React from 'react';
import { X } from 'lucide-react';
import { ContainerItemKind, WorldContainer } from '../game/types';
import { ItemIcon, ItemIconName } from './ItemIcon';

interface LootContainerModalProps {
  container: WorldContainer;
  onTakeItem: (itemId: string) => void;
  onTakeAll: () => void;
  onClose: () => void;
}

function iconForItem(kind: ContainerItemKind): ItemIconName {
  switch (kind) {
    case 'grose':
      return 'coin';
    case 'torches':
      return 'torch';
    case 'bandages':
      return 'bandage';
    case 'smokePellets':
      return 'smoke';
    case 'cellar_key':
    case 'lockpicks':
      return 'key';
    case 'antimony':
      return 'antimony';
    case 'forbidden_folio':
      return 'folio';
    case 'dust':
    default:
      return 'chronicle';
  }
}

export const LootContainerModal: React.FC<LootContainerModalProps> = ({
  container,
  onTakeItem,
  onTakeAll,
  onClose,
}) => {
  const realItems = container.items.filter((i) => i.kind !== 'dust');
  const hasRealLoot = realItems.length > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md border border-[#c5a059] bg-[#efe2c6] text-[#2a1f15] shadow-[0_14px_40px_rgba(0,0,0,0.88)]"
        role="dialog"
        aria-modal="true"
        aria-label={container.label}
        data-testid="loot-container-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#6e5232]/35 bg-[#e5d4b1] px-4 py-3">
          <div>
            <div className="text-[10px] font-semibold tracking-widest text-[#7a2a1d] uppercase">
              {container.kind === 'ash_pile'
                ? 'Hromádka popela'
                : container.kind === 'dropped_pack'
                  ? 'Zanechaný vak'
                  : 'Prohledání těla'}
            </div>
            <h3 className="font-display mt-0.5 text-base font-bold text-[#2f1d10]">
              {container.label}
            </h3>
            <p className="text-xs text-[#5d4732]">{container.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít schránku"
            className="flex h-7 w-7 cursor-pointer items-center justify-center border border-[#6e5232]/40 text-[#3b2415] hover:bg-[#d8c49c]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Item List */}
        <div className="max-h-72 overflow-y-auto px-4 py-3">
          {container.items.length === 0 ? (
            <div className="border border-dashed border-[#6e5232]/40 bg-[#e6d6b6]/60 px-3 py-5 text-center text-xs text-[#5e4730]">
              Jen chladný prach a prázdné kapsy. Nic dalšího tu nezůstalo.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {container.items.map((item) => {
                const isDust = item.kind === 'dust';
                return (
                  <li
                    key={item.id}
                    className={`flex items-center justify-between gap-3 border px-3 py-2 ${
                      isDust
                        ? 'border-[#6e5232]/25 bg-[#e6d7b8]/55 text-[#66513a]'
                        : 'border-[#6e5232]/45 bg-[#f7edd6] text-[#281c11]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#6e5232]/30 bg-[#e9dab9]">
                        <ItemIcon name={iconForItem(item.kind)} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">
                          {item.label}
                          {!isDust && item.amount > 1 ? ` (×${item.amount})` : ''}
                        </div>
                        {item.description && (
                          <div className="text-[11px] text-[#644e36]">{item.description}</div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTakeItem(item.id)}
                      className={`shrink-0 cursor-pointer border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        isDust
                          ? 'border-[#6e5232]/35 bg-[#e4d4b3] text-[#56422d] hover:bg-[#d8c49d]'
                          : 'border-[#6e241b] bg-[#6e241b] text-[#f7ecd7] hover:bg-[#822c21]'
                      }`}
                    >
                      {isDust ? 'Prohrábnout' : 'Vzít'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-2 border-t border-[#6e5232]/35 bg-[#e5d4b1] px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-[#6e5232]/45 bg-[#efe2c6] px-3 py-1.5 text-xs font-semibold text-[#3b2415] hover:bg-[#dfd0ae]"
          >
            Zavřít [Esc]
          </button>
          {hasRealLoot && (
            <button
              type="button"
              onClick={onTakeAll}
              className="font-display cursor-pointer border border-[#6e241b] bg-[#6e241b] px-4 py-1.5 text-xs font-semibold tracking-wider text-[#f7ecd7] uppercase hover:bg-[#822c21]"
            >
              [E] Vzít vše ({realItems.length})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
