'use client';

type SpaceChipProps = {
  name: string;
  color: string;
  onRemove?: () => void;
};

export function SpaceChip({ name, color, onRemove }: SpaceChipProps) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white"
      style={{ backgroundColor: color }}
    >
      {name}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Xóa khỏi ${name}`}
          className="ml-0.5 rounded-full hover:opacity-70"
        >
          ×
        </button>
      )}
    </span>
  );
}
