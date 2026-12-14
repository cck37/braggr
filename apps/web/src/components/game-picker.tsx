import { games } from "@braggr/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** Grid of game checkboxes. */
export function GamePicker({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (id: string, on: boolean) =>
    onChange(on ? [...value, id] : value.filter((v) => v !== id));

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {games.map((g) => {
        const checked = value.includes(g.id);
        return (
          <label
            key={g.id}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded border-2 px-3 py-2 text-sm transition-colors",
              checked ? "bg-accent text-accent-foreground" : "bg-card",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <Checkbox
              checked={checked}
              disabled={disabled}
              onCheckedChange={(on) => toggle(g.id, on)}
            />
            {g.name}
          </label>
        );
      })}
    </div>
  );
}

export function gameName(id: string) {
  return games.find((g) => g.id === id)?.name ?? id;
}
