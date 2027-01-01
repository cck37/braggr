import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Shuffle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/user-avatar";
import { authClient } from "@/lib/auth-client";
import { randomAvatar } from "@/lib/avatar";
import { sessionQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const PREVIEWS = 6;
const shuffled = () => Array.from({ length: PREVIEWS }, randomAvatar);

/**
 * Saves profile fields through Better Auth, then refreshes everything that
 * shows your name or avatar: the header (session), feeds, members and stats.
 */
function useSaveProfile() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const save = async (
    fields: { name?: string; image?: string | null },
    done: string,
  ) => {
    setSaving(true);
    const { error } = await authClient.updateUser(fields);
    setSaving(false);
    if (error) return toast.error(error.message ?? "Couldn't save that");
    await queryClient.invalidateQueries();
    toast.success(done);
  };
  return { save, saving };
}

function NameCard({ current }: { current: string }) {
  const [name, setName] = useState(current);
  const { save, saving } = useSaveProfile();
  const trimmed = name.trim();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Display name</CardTitle>
        <CardDescription>
          What your groups see next to your scores.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save({ name: trimmed }, "Name saved");
          }}
        >
          <Field className="min-w-48 flex-1">
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input
              id="name"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            disabled={saving || !trimmed || trimmed === current}
          >
            {saving && <Spinner />}
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function AvatarCard({
  name,
  current,
}: {
  name: string;
  current: string | null;
}) {
  // Previews are drawn in the browser from random seeds; nothing is sent
  // until you press Save, and then only the chosen value.
  const [options, setOptions] = useState(shuffled);
  const [picked, setPicked] = useState<string | null>(null);
  const { save, saving } = useSaveProfile();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Avatar</CardTitle>
        <CardDescription>
          Pick one you like, or shuffle for more.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={name}
            image={picked ?? current}
            className="size-20"
          />
          <p className="text-sm text-muted-foreground">
            {picked
              ? "Preview. Save to use it."
              : current
                ? "Your avatar"
                : "Your initials, for now"}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {options.map((image) => (
            <button
              key={image}
              type="button"
              aria-label="Choose this avatar"
              aria-pressed={picked === image}
              onClick={() => setPicked(image)}
              className={cn(
                "grid cursor-pointer place-items-center rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-primary",
                picked === image && "ring-3 ring-primary",
              )}
            >
              <UserAvatar name={name} image={image} className="size-14" />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setOptions(shuffled());
              setPicked(null);
            }}
          >
            <Shuffle /> Shuffle
          </Button>
          <Button
            disabled={!picked || saving}
            onClick={async () => {
              await save({ image: picked }, "Avatar saved");
              setPicked(null);
            }}
          >
            {saving && <Spinner />}
            Save avatar
          </Button>
          {current && (
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => save({ image: null }, "Back to initials")}
            >
              Use initials
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          Other devices are signed out when you change it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            const { error } = await authClient.changePassword({
              currentPassword: current,
              newPassword: next,
              revokeOtherSessions: true,
            });
            setSaving(false);
            if (error)
              return toast.error(error.message ?? "Couldn't change it");
            setCurrent("");
            setNext("");
            toast.success("Password changed");
          }}
        >
          <Field>
            <FieldLabel htmlFor="current-password">Current password</FieldLabel>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="new-password">New password</FieldLabel>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            className="self-start"
            disabled={saving || !current || next.length < 8}
          >
            {saving && <Spinner />}
            Change password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const { data: session } = useQuery(sessionQuery);
  if (!session) return null;
  const { user } = session;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <h1 className="text-3xl">Settings</h1>
      <AvatarCard name={user.name} current={user.image ?? null} />
      {/* key: start over from the saved name after it changes. */}
      <NameCard key={user.name} current={user.name} />
      <PasswordCard />
    </div>
  );
}
