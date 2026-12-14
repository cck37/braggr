import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { GamePicker } from "@/components/game-picker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/user-avatar";
import { api, errorMessage, unwrap } from "@/lib/api";
import {
  type Group,
  type Member,
  type Role,
  groupQuery,
  groupsQuery,
  invitesQuery,
  sessionQuery,
} from "@/lib/queries";

const roleLabel: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
};
const rank: Record<Role, number> = { MEMBER: 0, ADMIN: 1, OWNER: 2 };

function useGroupMutation<T>(
  groupId: string,
  fn: (vars: T) => Promise<unknown>,
  success?: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      if (success) toast.success(success);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

function DetailsCard({ group }: { group: Group }) {
  const canEdit = group.myRole !== "MEMBER";
  // Starts from the saved values. The parent remounts this card (via `key`)
  // when those change, so the form never shows stale data.
  const [name, setName] = useState(group.name);
  const [gameIds, setGameIds] = useState(group.gameIds);

  const dirty =
    name.trim() !== group.name ||
    [...gameIds].sort().join() !== [...group.gameIds].sort().join();
  const save = useGroupMutation(
    group.id,
    () =>
      unwrap(
        api.groups[":id"].$patch({
          param: { id: group.id },
          json: { name: name.trim(), gameIds },
        }),
      ),
    "Saved",
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Group details</CardTitle>
        {!canEdit && (
          <CardDescription>
            Only owners and admins can change these.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(undefined);
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input
                id="name"
                required
                maxLength={50}
                disabled={!canEdit}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>Games</FieldLabel>
              <GamePicker
                value={gameIds}
                onChange={setGameIds}
                disabled={!canEdit}
              />
            </Field>
            {canEdit && (
              <Button
                type="submit"
                className="self-start"
                disabled={
                  !dirty || !name.trim() || !gameIds.length || save.isPending
                }
              >
                {save.isPending && <Spinner />}
                Save changes
              </Button>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

function MemberRow({
  group,
  member,
  meId,
}: {
  group: Group;
  member: Member;
  meId: string;
}) {
  const isMe = member.id === meId;
  const isOwner = group.myRole === "OWNER";
  const canRemove =
    !isMe &&
    group.myRole !== "MEMBER" &&
    rank[group.myRole] > rank[member.role];
  const [confirm, setConfirm] = useState<null | "transfer" | "remove">(null);

  const setRole = useGroupMutation(group.id, (role: Role) =>
    unwrap(
      api.groups[":id"].members[":userId"].$patch({
        param: { id: group.id, userId: member.id },
        json: { role },
      }),
    ),
  );
  const remove = useGroupMutation(
    group.id,
    () =>
      unwrap(
        api.groups[":id"].members[":userId"].$delete({
          param: { id: group.id, userId: member.id },
        }),
      ),
    `Removed ${member.name}`,
  );

  const hasActions = !isMe && (isOwner || canRemove);

  return (
    <li className="flex items-center gap-3 py-2">
      <UserAvatar name={member.name} image={member.image} />
      <span className="truncate">
        {member.name}
        {isMe && <span className="text-muted-foreground"> (you)</span>}
      </span>
      <Badge
        variant={
          member.role === "MEMBER"
            ? "outline"
            : member.role === "OWNER"
              ? "default"
              : "secondary"
        }
        className="ms-auto"
      >
        {roleLabel[member.role]}
      </Badge>
      {hasActions ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Manage ${member.name}`}
              />
            }
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {isOwner && member.role === "MEMBER" && (
              <DropdownMenuItem onClick={() => setRole.mutate("ADMIN")}>
                Make admin
              </DropdownMenuItem>
            )}
            {isOwner && member.role === "ADMIN" && (
              <DropdownMenuItem onClick={() => setRole.mutate("MEMBER")}>
                Make member
              </DropdownMenuItem>
            )}
            {isOwner && (
              <DropdownMenuItem onClick={() => setConfirm("transfer")}>
                Transfer ownership
              </DropdownMenuItem>
            )}
            {canRemove && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setConfirm("remove")}
                >
                  Remove from group
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="size-8" />
      )}

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "transfer"
                ? `Make ${member.name} the owner?`
                : `Remove ${member.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "transfer"
                ? "You'll become an admin. Only the new owner can change roles or delete the group."
                : "They'll lose access to this group. They can rejoin with a new invite."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={confirm === "remove" ? "destructive" : "default"}
              onClick={() => {
                if (confirm === "transfer") setRole.mutate("OWNER");
                else remove.mutate(undefined);
                setConfirm(null);
              }}
            >
              {confirm === "transfer" ? "Transfer" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function MembersCard({ group }: { group: Group }) {
  const { data: session } = useQuery(sessionQuery);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Members ({group.members.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y-2 divide-border/10">
          {group.members.map((m) => (
            <MemberRow
              key={m.id}
              group={group}
              member={m}
              meId={session?.user.id ?? ""}
            />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const expiryOptions = [
  { label: "1 day", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
  { label: "Never", hours: null },
] as const;
const useOptions = [null, 1, 5, 10, 25] as const;

function inviteUrl(code: string) {
  return `${window.location.origin}/join/${code}`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label="Copy invite link"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success("Invite link copied");
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}

function InvitesCard({ group }: { group: Group }) {
  const { data: invites = [] } = useQuery(invitesQuery(group.id));
  const [expiry, setExpiry] = useState("1");
  const [uses, setUses] = useState("0");

  const create = useGroupMutation(
    group.id,
    () =>
      unwrap(
        api.groups[":id"].invites.$post({
          param: { id: group.id },
          json: {
            expiresInHours: expiryOptions[Number(expiry)]!.hours,
            maxUses: useOptions[Number(uses)] ?? null,
          },
        }),
      ).then((inv) =>
        navigator.clipboard?.writeText(inviteUrl(inv.code)).catch(() => {}),
      ),
    "Invite created and link copied",
  );
  const revoke = useGroupMutation(
    group.id,
    (code: string) =>
      unwrap(
        api.groups[":id"].invites[":code"].$delete({
          param: { id: group.id, code },
        }),
      ),
    "Invite revoked",
  );

  const statusBadge = {
    active: "Active",
    expired: "Expired",
    used_up: "Used up",
  } as const;

  return (
    <Card id="invites">
      <CardHeader>
        <CardTitle>Invites</CardTitle>
        <CardDescription>
          Anyone with an active link can join this group.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(undefined);
          }}
        >
          <Field className="w-auto">
            <FieldLabel htmlFor="expiry">Expires after</FieldLabel>
            <NativeSelect
              id="expiry"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            >
              {expiryOptions.map((o, i) => (
                <NativeSelectOption key={o.label} value={String(i)}>
                  {o.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field className="w-auto">
            <FieldLabel htmlFor="uses">Max uses</FieldLabel>
            <NativeSelect
              id="uses"
              value={uses}
              onChange={(e) => setUses(e.target.value)}
            >
              {useOptions.map((n, i) => (
                <NativeSelectOption key={String(n)} value={String(i)}>
                  {n ?? "No limit"}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending && <Spinner />}
            Create invite link
          </Button>
        </form>

        {invites.length > 0 && (
          <ul className="flex flex-col gap-2">
            {invites.map((inv) => (
              <li
                key={inv.code}
                className="flex flex-wrap items-center gap-2 rounded border-2 bg-muted/40 px-3 py-2 text-sm"
              >
                <code className="font-mono">{inv.code}</code>
                <Badge
                  variant={inv.status === "active" ? "default" : "outline"}
                >
                  {statusBadge[inv.status]}
                </Badge>
                <span className="text-muted-foreground">
                  {inv.uses}
                  {inv.maxUses ? `/${inv.maxUses}` : ""} used
                  {inv.expiresAt &&
                    ` · expires ${new Date(inv.expiresAt).toLocaleDateString()}`}
                </span>
                <span className="ms-auto flex gap-2">
                  {inv.status === "active" && (
                    <CopyButton text={inviteUrl(inv.code)} />
                  )}
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label="Revoke invite"
                    onClick={() => revoke.mutate(inv.code)}
                  >
                    <Trash2 />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DangerCard({ group }: { group: Group }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useQuery(sessionQuery);
  const isOwner = group.myRole === "OWNER";

  const action = useMutation({
    mutationFn: () =>
      isOwner
        ? unwrap(api.groups[":id"].$delete({ param: { id: group.id } }))
        : unwrap(
            api.groups[":id"].members[":userId"].$delete({
              param: { id: group.id, userId: session!.user.id },
            }),
          ),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["groups", group.id] });
      await queryClient.invalidateQueries({ queryKey: groupsQuery.queryKey });
      toast.success(
        isOwner ? `Deleted ${group.name}` : `You left ${group.name}`,
      );
      navigate({ to: "/" });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle>{isOwner ? "Delete group" : "Leave group"}</CardTitle>
        <CardDescription>
          {isOwner
            ? "Removes the group and its invites for everyone. To leave without deleting, transfer ownership first."
            : "You'll stop seeing this group. You can rejoin with a new invite."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" />}>
            {isOwner ? "Delete group" : "Leave group"}
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isOwner ? `Delete ${group.name}?` : `Leave ${group.name}?`}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isOwner
                  ? "This can't be undone."
                  : "You'll need a new invite to come back."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => action.mutate()}
              >
                {isOwner ? "Delete" : "Leave"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

export function GroupSettingsPage({ groupId }: { groupId: string }) {
  const { data: group } = useSuspenseQuery(groupQuery(groupId));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button
          nativeButton={false}
          variant="ghost"
          size="icon-sm"
          aria-label="Back to group"
          render={<Link to="/g/$groupId" params={{ groupId }} />}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-3xl">Settings</h1>
      </div>
      <DetailsCard
        key={`${group.name}|${group.gameIds.join()}`}
        group={group}
      />
      {group.myRole !== "MEMBER" && <InvitesCard group={group} />}
      <MembersCard group={group} />
      <DangerCard group={group} />
    </div>
  );
}
