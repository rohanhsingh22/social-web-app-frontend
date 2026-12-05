import { useRef, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SettingsPanel } from "@/features/settings/settings-panel";
import { useDeleteAccountMutation } from "@/rtk/auth/auth-api";

export function DeleteAccountPanel() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const submittingRef = useRef(false);
  const [deleteAccount, { isLoading }] = useDeleteAccountMutation();

  function changeOpen(next: boolean) {
    if (submittingRef.current) return;
    setOpen(next);
    setConfirmation("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE" || submittingRef.current) return;
    submittingRef.current = true;
    setError("");
    try {
      await deleteAccount({ confirmation }).unwrap();
      navigate("/", { replace: true });
    } catch (failure) {
      const response = failure as { data?: { message?: unknown } } | null;
      setError(response?.data?.message === "ACCOUNT_DELETION_REAUTH_REQUIRED"
        ? "Sign out and sign in again, then return here within 10 minutes to delete your account."
        : "We could not confirm that your account was deleted. Try again.");
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <SettingsPanel title="Delete account" description="Permanently remove your HiRotoli account and the content you posted.">
      <div className="p-4 sm:px-5">
        <Dialog open={open} onOpenChange={changeOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" className="settings-action text-danger-ink hover:bg-danger-soft hover:text-danger-ink">
              <Trash2 className="size-4" aria-hidden /> Delete account
            </Button>
          </DialogTrigger>
          <DialogContent closeDisabled={isLoading}>
            <DialogHeader>
              <DialogTitle>Delete your HiRotoli account?</DialogTitle>
              <DialogDescription>
                This permanently removes your profile, messages, and posts, and signs you out on all devices.
                Existing safety and audit records may remain.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="delete-account-confirmation">Type DELETE to confirm</Label>
                <Input
                  id="delete-account-confirmation"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={isLoading}
                />
                {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => changeOpen(false)} disabled={isLoading}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={confirmation !== "DELETE" || isLoading}>
                  {isLoading ? "Deleting account..." : "Delete account"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </SettingsPanel>
  );
}
