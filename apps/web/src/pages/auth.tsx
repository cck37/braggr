import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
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
import { safeRedirect, sessionQuery } from "@/lib/queries";
// import {
//   AlertDialog,
//   AlertDialogAction,
//   AlertDialogContent,
//   AlertDialogDescription,
//   AlertDialogFooter,
//   AlertDialogHeader,
//   AlertDialogTitle,
// } from "@/components/ui/alert-dialog";
// import { useLocalStorage } from "@/hooks/useLocalStorage";

/** TEMP: shown on the sign-in and sign-up pages while Braggr is in beta. */
// function BetaNotice() {
//   const [seen, setSeen] = useLocalStorage("beta-notice-open", false);
//   return (
//     <AlertDialog open={!seen} onOpenChange={setSeen}>
//       <AlertDialogContent className="data-[size=default]:sm:max-w-md">
//         <AlertDialogHeader>
//           <AlertDialogTitle className="text-lg">
//             Hey friend, thanks for trying it out. This is still in beta
//           </AlertDialogTitle>
//           <AlertDialogDescription
//             render={<div />}
//             className="flex flex-col gap-3 text-start"
//           >
//             <p>Few things to know before you use this:</p>
//             <ul className="flex list-disc flex-col gap-2 ps-5">
//               <li>
//                 <b>This is a beta app.</b> It's not polished, and it's not fully
//                 tested. Expect things to be a bit slow, broken, or janky
//               </li>
//               <li>
//                 <b>
//                   Also all data will be automatically deleted within 30 days.
//                 </b>{" "}
//                 This domain and what's on here is intended to be a temporary
//                 place to see if this is even worth doing
//               </li>
//               <li>
//                 <b>
//                   Also also please don't feel the need to provide a real email
//                   or password.
//                 </b>{" "}
//                 I used standard security practices but I haven't put it through
//                 its paces yet. No actual email verification is required.
//               </li>
//             </ul>
//             <p>
//               Thanks again for trying it out! Hope the name doesn't remind you
//               of a certain <i>other</i> app. I promise I like Sarah
//             </p>
//           </AlertDialogDescription>
//         </AlertDialogHeader>
//         <AlertDialogFooter>
//           <AlertDialogAction onClick={() => setSeen(true)}>
//             Ok, dude, whatever
//           </AlertDialogAction>
//         </AlertDialogFooter>
//       </AlertDialogContent>
//     </AlertDialog>
//   );
// }

export function AuthPage({
  mode,
  redirect,
}: {
  mode: "sign-in" | "sign-up";
  redirect?: string;
}) {
  const isSignUp = mode === "sign-up";
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Set once an email with a confirmation link has been sent.
  const [checkInbox, setCheckInbox] = useState(false);

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const callbackURL = safeRedirect(redirect);
    const { data, error } = isSignUp
      ? await authClient.signUp.email({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          callbackURL,
        })
      : await authClient.signIn.email({
          email: form.email.trim(),
          password: form.password,
          callbackURL,
        });
    setPending(false);
    if (error?.code === "EMAIL_NOT_VERIFIED") return setCheckInbox(true);
    if (error) return setError(error.message ?? "Something went wrong");
    // No session yet: the server wants the email confirmed first.
    if (isSignUp && data && !("token" in data && data.token))
      return setCheckInbox(true);
    await queryClient.invalidateQueries({ queryKey: sessionQuery.queryKey });
    router.history.push(safeRedirect(redirect));
  };

  if (checkInbox) {
    return (
      <CenteredPage>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Check your email</CardTitle>
            <CardDescription>
              We sent a link to {form.email.trim()}. Open it to confirm your
              address, and you'll be signed in.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => setCheckInbox(false)}>
              Back
            </Button>
          </CardFooter>
        </Card>
      </CenteredPage>
    );
  }

  return (
    <CenteredPage>
      {/* <BetaNotice /> */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">
            {isSignUp ? "Create your account" : "Welcome back"}
          </CardTitle>
          <CardDescription>
            {isSignUp
              ? "Then start a group or join one with an invite."
              : "Sign in to see how your groups did today."}
          </CardDescription>
        </CardHeader>
        <form onSubmit={submit}>
          <CardContent>
            <FieldGroup>
              {isSignUp && (
                <Field>
                  <FieldLabel htmlFor="name">Display name</FieldLabel>
                  <Input
                    id="name"
                    autoComplete="nickname"
                    required
                    maxLength={40}
                    value={form.name}
                    onChange={set("name")}
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={set("email")}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  value={form.password}
                  onChange={set("password")}
                />
              </Field>
              {!isSignUp && (
                <Link
                  to="/forgot-password"
                  className="text-sm underline underline-offset-4"
                >
                  Forgot your password?
                </Link>
              )}
              {error && <FieldError>{error}</FieldError>}
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-6 flex-col items-stretch gap-3">
            <Button type="submit" disabled={pending}>
              {pending && <Spinner />}
              {isSignUp ? "Create account" : "Sign in"}
            </Button>
            <p className="text-center text-sm">
              {isSignUp ? "Already have an account? " : "New here? "}
              <Link
                to={isSignUp ? "/sign-in" : "/sign-up"}
                search={{ redirect }}
                className="font-medium underline underline-offset-4"
              >
                {isSignUp ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </CenteredPage>
  );
}
