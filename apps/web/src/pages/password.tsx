import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CenteredPage } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    });
    setPending(false);
    if (error) return setError(error.message ?? "Something went wrong");
    setSent(true);
  };

  return (
    <CenteredPage>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            {sent
              ? "If an account uses that email, a link is on its way. It works for one hour."
              : "Enter your email and we'll send you a link to choose a new one."}
          </CardDescription>
        </CardHeader>
        {!sent && (
          <form onSubmit={submit}>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                {error && <FieldError>{error}</FieldError>}
              </FieldGroup>
            </CardContent>
            <CardFooter className="mt-6 flex-col items-stretch gap-3">
              <Button type="submit" disabled={pending}>
                {pending && <Spinner />}
                Send the link
              </Button>
            </CardFooter>
          </form>
        )}
        <CardFooter className={sent ? "" : "pt-0"}>
          <Link
            to="/sign-in"
            className="text-sm font-medium underline underline-offset-4"
          >
            Back to sign in
          </Link>
        </CardFooter>
      </Card>
    </CenteredPage>
  );
}

/** The page the reset email links to. The server sends the token in the address. */
export function ResetPasswordPage({
  token,
  invalid,
}: {
  token?: string;
  invalid: boolean;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!token || invalid) {
    return (
      <CenteredPage>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">That link doesn't work</CardTitle>
            <CardDescription>
              It may have expired or been used already. Ask for a new one.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button
              nativeButton={false}
              render={<Link to="/forgot-password" />}
            >
              Send a new link
            </Button>
          </CardFooter>
        </Card>
      </CenteredPage>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setPending(false);
    if (error) return setError(error.message ?? "Something went wrong");
    toast.success("Password changed. Sign in with it.");
    router.history.push("/sign-in");
  };

  return (
    <CenteredPage>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Choose a new password</CardTitle>
        </CardHeader>
        <form onSubmit={submit}>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="password">New password</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              {error && <FieldError>{error}</FieldError>}
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-6 flex-col items-stretch gap-3">
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              Save password
            </Button>
          </CardFooter>
        </form>
      </Card>
    </CenteredPage>
  );
}
