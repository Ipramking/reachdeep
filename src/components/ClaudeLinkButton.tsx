import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sparkles } from "lucide-react";
import { notify } from "@/lib/notify";

interface ClaudeLinkButtonProps {
  /** The full text that will be copied to clipboard before opening Claude */
  getContent: () => string;
  /** Small label shown in the dialog to describe what's being sent (e.g. "research" | "conversation") */
  contentLabel?: string;
}

const CLAUDE_URL = "https://claude.ai";

const ClaudeLinkButton = ({ getContent, contentLabel = "content" }: ClaudeLinkButtonProps) => {
  const [open, setOpen] = useState(false);

  const handleConfirm = async () => {
    const text = getContent();
    try {
      await navigator.clipboard.writeText(text);
      notify.info("Copied to clipboard", {
        description: "Paste it into Claude to continue right where you left off.",
      });
    } catch {
      notify.error("Couldn't copy to clipboard", {
        description: "You'll need to copy the content manually before pasting it into Claude.",
      });
    }
    window.open(CLAUDE_URL, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="opacity-40 hover:opacity-80 transition-opacity text-neon-purple rounded-full w-9 h-9"
        title="Continue in Claude"
      >
        {/* Anthropic-style Claude spark icon */}
        <Sparkles className="w-4 h-4" />
      </Button>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="glass border border-border/40 max-w-[320px] rounded-2xl">
          <AlertDialogHeader className="text-left">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl gradient-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <AlertDialogTitle className="text-base font-display">Continue in Claude?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Your {contentLabel} will be{" "}
              <span className="text-foreground font-medium">copied to your clipboard</span>. Claude.ai
              will open in a new tab — just paste it there to pick up right where you left off.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:justify-start mt-1">
            <AlertDialogCancel className="flex-1 rounded-xl border-border/40 bg-secondary/50 text-sm h-10">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className="flex-1 rounded-xl gradient-primary text-primary-foreground text-sm h-10 glow-purple"
            >
              Open Claude
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ClaudeLinkButton;
