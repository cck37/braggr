import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const NEW_HOST = "braggr.day";

/**
 * TEMP, for the last days of the Render site. Covers every page with a
 * notice that points at the new address. It can't be closed, because
 * anything posted here is not copied over. Delete it with the branch.
 */
export function DefunctNotice() {
  // Keep the path, so an old invite link opens the same invite on the new site.
  const { pathname, search } = window.location;
  const href = `https://${NEW_HOST}${pathname}${search}`;

  return (
    <AlertDialog open>
      <AlertDialogContent className="data-[size=default]:sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg">
            Hey friend, thanks for trying it out, but I moved this site
          </AlertDialogTitle>
          <AlertDialogDescription
            render={<div />}
            className="flex flex-col gap-3 text-start"
          >
            <p>Click the button below to go to new URL at {NEW_HOST}</p>
            <p>
              Your account, groups and scores were moved over. If it asks you to
              confirm your email, open the link it sends you.
            </p>
            <p>
              This specific URL is going away in a few days so please update
              your bookmarks and saved passwords.
            </p>
            <p>Let me know if you run into any problems</p>
            <p>Thanks for beta testing</p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button nativeButton={false} render={<a href={href} />}>
            Go to {NEW_HOST}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
