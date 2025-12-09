import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink, AlertTriangle } from "lucide-react";

interface FallbackModalProps {
    isOpen: boolean;
    googleFormUrl: string;
    onClose: () => void;
}

export function FallbackModal({ isOpen, googleFormUrl, onClose }: FallbackModalProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 mb-4">
                        <AlertTriangle className="h-6 w-6 text-amber-600" />
                    </div>
                    <DialogTitle className="text-center text-xl">Temporary Issue Detected</DialogTitle>
                </DialogHeader>

                <div className="text-center space-y-4 py-4">
                    <p className="text-gray-600">
                        We encountered a technical issue connecting to the underlying Google Form.
                    </p>
                    <p className="text-gray-600">
                        To ensure your response is recorded correctly, please submit your answers directly on the original Google Form.
                    </p>

                    <div className="pt-4">
                        <Button
                            className="w-full gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                            onClick={() => {
                                window.open(googleFormUrl, '_blank');
                                onClose();
                            }}
                        >
                            Open in Google Forms
                            <ExternalLink className="h-4 w-4" />
                        </Button>
                    </div>

                    <Button variant="ghost" className="text-sm text-gray-400" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
