'use client';

type TagChipProps = {
  name: string;
  onRemove?: () => void;
};

export function TagChip({ name, onRemove }: TagChipProps) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
      #{name}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Xóa tag ${name}`}
          className="ml-0.5 rounded-full hover:text-foreground"
        >
          ×
        </button>
      )}
    </span>
  );
}
