import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onClose: () => void;
}

export function ErrorModal({ isOpen, title, message, onClose }: ErrorModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-foreground/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <Card className="max-w-md mx-4 shadow-lg border border-border animate-scale-in">
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-amber-50 dark:bg-amber-500/15 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-8 h-8 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {title}
          </h3>
          <p className="text-muted-foreground mb-2 text-[15px] leading-relaxed">
            {message}
          </p>
          <p className="text-muted-foreground/70 text-sm mb-6">
            Double-check your link and give it another go.
          </p>
          <Button
            className="w-full py-5 text-base font-medium"
            onClick={onClose}
          >
            Try Again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
