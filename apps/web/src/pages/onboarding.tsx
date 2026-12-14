import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CenteredPage } from "@/components/app-shell";
import { GamePicker } from "@/components/game-picker";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, unwrap } from "@/lib/api";
import { groupsQuery } from "@/lib/queries";

/** Accepts a bare code or a pasted invite link. */
function parseInvite(input: string) {
  const s = input.trim();
  const fromUrl = s.match(/\/join\/([A-Za-z0-9]+)/);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9]{4,}$/.test(s) ? s : null;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: groups = [] } = useQuery(groupsQuery);
  const isFirst = groups.length === 0;

  const [name, setName] = useState("");
  const [gameIds, setGameIds] = useState<string[]>(["wordle"]);
  const [invite, setInvite] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      unwrap(api.groups.$post({ json: { name: name.trim(), gameIds } })),
    onSuccess: async (g) => {
      await queryClient.invalidateQueries({ queryKey: groupsQuery.queryKey });
      toast.success(`${g.name} is ready. Invite your crew!`);
      navigate({ to: "/g/$groupId/settings", params: { groupId: g.id } });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseInvite(invite);
    if (!code)
      return setInviteError("That doesn't look like an invite link or code");
    navigate({ to: "/join/$code", params: { code } });
  };

  return (
    <CenteredPage>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">
            {isFirst ? "Find your people" : "Another group?"}
          </CardTitle>
          <CardDescription>
            {isFirst
              ? "Braggr is all about groups. Start one for the people you play with, or join one you've been invited to."
              : "Start a new group or join one with an invite."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="group-name">Group name</FieldLabel>
                <Input
                  id="group-name"
                  placeholder="Family Wordle League"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Games you play</FieldLabel>
                <GamePicker value={gameIds} onChange={setGameIds} />
              </Field>
              <Button
                type="submit"
                disabled={
                  create.isPending || !name.trim() || gameIds.length === 0
                }
              >
                {create.isPending && <Spinner />}
                Create group
              </Button>
            </FieldGroup>
          </form>

          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Separator className="flex-1" /> or <Separator className="flex-1" />
          </div>

          <form onSubmit={join}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="invite">Invite link or code</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="invite"
                    placeholder="https://…/join/abc123"
                    value={invite}
                    onChange={(e) => {
                      setInvite(e.target.value);
                      setInviteError(null);
                    }}
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={!invite.trim()}
                  >
                    Join
                  </Button>
                </div>
                {inviteError && <FieldError>{inviteError}</FieldError>}
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </CenteredPage>
  );
}
