import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, Copy, Twitter, Facebook, Linkedin, AlertTriangle, ExternalLink } from 'lucide-react'

interface ShareModalProps {
  isOpen: boolean
  onClose: () => void
  shareLink: string
  formTitle: string
}

export function ShareModal({ isOpen, onClose, shareLink, formTitle }: ShareModalProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy', err)
    }
  }

  const handleSocialShare = (platform: 'twitter' | 'facebook' | 'linkedin') => {
    let url = ''
    const text = `Check out this form: ${formTitle}`
    
    switch (platform) {
      case 'twitter':
        url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareLink)}`
        break
      case 'facebook':
        url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}`
        break
      case 'linkedin':
        url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareLink)}`
        break
    }
    
    window.open(url, '_blank', 'width=600,height=400')
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Form</DialogTitle>
          <DialogDescription>
            Share your form with the world.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label>Direct Link</Label>
            <div className="flex gap-2">
              <Input value={shareLink} readOnly />
              <Button size="icon" variant="outline" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Social Share</Label>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('twitter')}>
                <Twitter className="h-4 w-4 text-blue-400" />
                Twitter
              </Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('facebook')}>
                <Facebook className="h-4 w-4 text-blue-600" />
                Facebook
              </Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('linkedin')}>
                <Linkedin className="h-4 w-4 text-blue-700" />
                LinkedIn
              </Button>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm text-amber-800 space-y-1">
             <div className="flex items-start gap-2">
               <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
               <div>
                 <p className="font-medium">Important Notices:</p>
                 <ul className="list-disc pl-4 mt-1 space-y-0.5">
                   <li>Unsigned forms will expire after 24 hours.</li>
                   <li>FYLL branding will appear on the shared form.</li>
                 </ul>
               </div>
             </div>
          </div>
        </div>
        
        <DialogFooter className="sm:justify-start">
           <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button type="button" variant="default" onClick={() => window.open(shareLink, '_blank')}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Open Preview
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}