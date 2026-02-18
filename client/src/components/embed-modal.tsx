import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EmbedCustomizer } from "@/components/embed/EmbedCustomizer"

interface EmbedModalProps {
  isOpen: boolean
  onClose: () => void
  formId: string
  baseUrl: string
  onCopy: (code: string) => void
}

export function EmbedModal({ isOpen, onClose, formId, baseUrl, onCopy }: EmbedModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Embed Form</DialogTitle>
          <DialogDescription>
            Add this form to your website. Customize the dimensions and style to match your site.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <EmbedCustomizer
            formId={formId}
            baseUrl={baseUrl}
            onCopy={onCopy}
            theme="light"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
