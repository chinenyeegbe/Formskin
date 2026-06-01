import { Card, CardContent } from "@/components/ui/card";

interface LoadingOverlayProps {
  isOpen: boolean;
  title: string;
  message: string;
}

export function LoadingOverlay({ isOpen, title, message }: LoadingOverlayProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-foreground/40 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
      <Card className="max-w-md mx-4 shadow-lg border border-border animate-scale-in">
        <CardContent className="p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {title}
          </h3>
          <p className="text-muted-foreground">
            {message}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
