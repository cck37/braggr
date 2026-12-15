import {
  buildManualResult,
  clockToSeconds,
  formatScore,
  type GameDef,
  games,
  gamesById,
  type ParsedResult,
  parseShareText,
  type SubmitResultInput,
} from "@braggr/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardPaste, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ResultCard } from "@/components/result-card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, unwrap } from "@/lib/api";
import { todayLocal } from "@/lib/dates";
import { groupsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Mode = "paste" | "manual";

/** The groups a result for this game will show up in. */
function useTargetGroups(gameId: string | undefined) {
  const { data: groups = [] } = useQuery(groupsQuery);
  return gameId ? groups.filter((g) => g.gameIds.includes(gameId)) : [];
}

function Preview({ result }: { result: ParsedResult }) {
  const targets = useTargetGroups(result.gameId);
  const game = gamesById.get(result.gameId)!;
  return (
    <div className="flex flex-col gap-2">
      <ResultCard result={{ ...result, display: formatScore(result) }} />
      {targets.length ? (
        <p className="text-sm text-muted-foreground">
          Posts to{" "}
          <span className="font-medium text-foreground">
            {targets.map((g) => g.name).join(", ")}
          </span>
        </p>
      ) : (
        <p className="text-sm text-destructive">
          None of your groups track {game.name}, so no one will see this yet.
          Add it in a group's settings.
        </p>
      )}
    </div>
  );
}

function PasteForm({
  text,
  setText,
}: {
  text: string;
  setText: (t: string) => void;
}) {
  const canReadClipboard = typeof navigator.clipboard?.readText === "function";
  return (
    <Field>
      <div className="flex items-center justify-between">
        <FieldLabel htmlFor="share-text">Share text</FieldLabel>
        {canReadClipboard && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={async () => {
              try {
                setText(await navigator.clipboard.readText());
              } catch {
                toast.error(
                  "Couldn't read the clipboard. Paste with Ctrl+V or long-press instead.",
                );
              }
            }}
          >
            <ClipboardPaste /> Paste from clipboard
          </Button>
        )}
      </div>
      <Textarea
        id="share-text"
        autoFocus
        rows={6}
        placeholder={
          "Paste your score here like: \nWordle 2002 5/6\n\n⬛⬛🟩⬛🟩\n\nOr:\n\nKrillion #152 🦐\n\n270\n\n🦑🦑🐟⬛🐟🦑🐟…"
        }
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <FieldDescription>
        Tap Share in the game, then paste here.
      </FieldDescription>
    </Field>
  );
}

/**
 * The day the score counts for. Defaults to today; pick an earlier day when
 * posting a puzzle you played before. Date-keyed games (the Mini) skip it:
 * their puzzle date already is the day.
 */
function PlayedOnField({
  value,
  setValue,
}: {
  value: string;
  setValue: (d: string) => void;
}) {
  const today = todayLocal();
  return (
    <Field>
      <FieldLabel htmlFor="played-on">Played on</FieldLabel>
      <Input
        id="played-on"
        type="date"
        max={today}
        value={value}
        onChange={(e) => setValue(e.target.value || today)}
        className="w-auto"
      />
      {value !== today && (
        <FieldDescription>
          This score goes into that day's leaderboard.
        </FieldDescription>
      )}
    </Field>
  );
}

type ManualState = {
  gameId: string;
  puzzle: string;
  variant: string;
  score: string;
  failed: boolean;
};

function scoreFromInput(game: GameDef, raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (game.scoring === "TIME")
    return s.includes(":") ? clockToSeconds(s) : null;
  return /^\d+$/.test(s) ? Number(s) : null;
}

function ManualForm({
  state,
  setState,
}: {
  state: ManualState;
  setState: (s: ManualState) => void;
}) {
  const game = gamesById.get(state.gameId)!;
  const set = <K extends keyof ManualState>(k: K, v: ManualState[K]) =>
    setState({ ...state, [k]: v });

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="game">Game</FieldLabel>
        <NativeSelect
          id="game"
          className="w-full"
          value={state.gameId}
          onChange={(e) => {
            const next = gamesById.get(e.target.value)!;
            setState({
              gameId: next.id,
              puzzle: next.keyedByDate ? todayLocal() : "",
              variant: next.variants?.[0] ?? "",
              score: "",
              failed: false,
            });
          }}
        >
          {games.map((g) => (
            <NativeSelectOption key={g.id} value={g.id}>
              {g.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex gap-3">
        <Field>
          <FieldLabel htmlFor="puzzle">
            {game.keyedByDate ? "Puzzle date" : "Puzzle #"}
          </FieldLabel>
          <Input
            id="puzzle"
            type={game.keyedByDate ? "date" : "text"}
            inputMode={game.keyedByDate ? undefined : "numeric"}
            placeholder={game.keyedByDate ? undefined : "2002"}
            value={state.puzzle}
            onChange={(e) => set("puzzle", e.target.value)}
          />
        </Field>
        {game.variants && (
          <Field>
            <FieldLabel htmlFor="variant">Difficulty</FieldLabel>
            <NativeSelect
              id="variant"
              className="w-full"
              value={state.variant}
              onChange={(e) => set("variant", e.target.value)}
            >
              {game.variants.map((v) => (
                <NativeSelectOption key={v} value={v}>
                  {v[0]!.toUpperCase() + v.slice(1)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
      </div>
      <Field>
        <FieldLabel htmlFor="score">
          {game.scoring === "TIME"
            ? "Time"
            : game.unit[0]!.toUpperCase() + game.unit.slice(1)}
        </FieldLabel>
        <Input
          id="score"
          inputMode={game.scoring === "TIME" ? "text" : "numeric"}
          placeholder={
            game.scoring === "TIME"
              ? "2:20"
              : game.maxScore
                ? `${game.unit === "guesses" ? 1 : 0}–${game.maxScore}`
                : ""
          }
          disabled={state.failed}
          value={state.score}
          onChange={(e) => set("score", e.target.value)}
        />
        {game.scoring === "TIME" && (
          <FieldDescription>Minutes and seconds, like 2:20</FieldDescription>
        )}
      </Field>
      {game.canFail && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={state.failed}
            onCheckedChange={(on) => set("failed", on)}
          />
          I didn't solve it
        </label>
      )}
    </FieldGroup>
  );
}

/**
 * The "Post score" dialog. Pass `gameId` to preselect a game in the manual
 * form, and `trigger` to replace the default header button.
 */
export function PostResultDialog({
  gameId = "wordle",
  trigger = (
    <DialogTrigger render={<Button size="sm" aria-label="Post score" />}>
      <Plus /> <span className="hidden sm:inline">Post score</span>
    </DialogTrigger>
  ),
}: {
  gameId?: string;
  trigger?: React.ReactElement;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("paste");
  const [text, setText] = useState("");
  const [manual, setManual] = useState<ManualState>({
    gameId,
    puzzle: "",
    variant: "",
    score: "",
    failed: false,
  });
  const [playedOn, setPlayedOn] = useState(todayLocal);

  const parsed = text.trim() ? parseShareText(text) : null;
  const manualGame = gamesById.get(manual.gameId)!;
  const manualBuilt = buildManualResult({
    gameId: manual.gameId,
    puzzle: manual.puzzle,
    variant: manual.variant || undefined,
    score: scoreFromInput(manualGame, manual.score),
    failed: manual.failed,
  });

  const reset = () => {
    setText("");
    setMode("paste");
    setManual({ gameId, puzzle: "", variant: "", score: "", failed: false });
    setPlayedOn(todayLocal());
  };

  const submit = useMutation({
    mutationFn: (body: SubmitResultInput) =>
      unwrap(api.results.$post({ json: body })),
    onSuccess: async ({ result, groups }) => {
      await queryClient.invalidateQueries({ queryKey: ["results"] });
      if (groups.length)
        toast.success(
          `${result.gameName} ${result.display} posted to ${groups.map((g) => g.name).join(", ")}`,
        );
      else
        toast.warning(
          `${result.gameName} saved, but none of your groups track it yet`,
        );
      setOpen(false);
      reset();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const localDate = todayLocal();
    if (mode === "paste")
      submit.mutate({ source: "PASTE", text, localDate, playedOn });
    else
      submit.mutate({
        source: "MANUAL",
        gameId: manual.gameId,
        puzzle: manual.puzzle,
        variant: manual.variant || undefined,
        score: scoreFromInput(manualGame, manual.score),
        failed: manual.failed,
        localDate,
        playedOn,
      });
  };

  const canSubmit = mode === "paste" ? !!parsed : manualBuilt.ok;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      {trigger}
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Post a score</DialogTitle>
          <DialogDescription>
            It shows up in every group you're in that plays that game.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2" role="tablist">
          {(["paste", "manual"] as const).map((m) => (
            <Button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              size="sm"
              variant={mode === m ? "default" : "outline"}
              onClick={() => setMode(m)}
            >
              {m === "paste" ? "Paste share text" : "Enter manually"}
            </Button>
          ))}
        </div>

        <form
          id="post-result"
          onSubmit={onSubmit}
          className="flex flex-col gap-4"
        >
          {mode === "paste" ? (
            <>
              <PasteForm text={text} setText={setText} />
              {parsed && !gamesById.get(parsed.gameId)?.keyedByDate && (
                <PlayedOnField value={playedOn} setValue={setPlayedOn} />
              )}
              {parsed && <Preview result={parsed} />}
              {text.trim() && !parsed && (
                <FieldError>
                  We don't recognize this share text.{" "}
                  <button
                    type="button"
                    className="cursor-pointer underline"
                    onClick={() => setMode("manual")}
                  >
                    Enter it manually
                  </button>
                </FieldError>
              )}
            </>
          ) : (
            <>
              <ManualForm state={manual} setState={setManual} />
              {!manualGame.keyedByDate && (
                <PlayedOnField value={playedOn} setValue={setPlayedOn} />
              )}
              {manualBuilt.ok ? (
                <Preview result={manualBuilt.result} />
              ) : (
                (manual.puzzle || manual.score) && (
                  <FieldError>{manualBuilt.error}</FieldError>
                )
              )}
            </>
          )}
        </form>

        <DialogFooter>
          <Button
            type="submit"
            form="post-result"
            disabled={!canSubmit || submit.isPending}
            className={cn("w-full sm:w-auto")}
          >
            {submit.isPending && <Spinner />}
            Post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
