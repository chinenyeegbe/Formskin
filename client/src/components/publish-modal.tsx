import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, Copy, Twitter, Facebook, Linkedin, AlertTriangle, ExternalLink, Loader2 } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/queryClient'
import { useToast } from '@/hooks/use-toast'
import { analytics } from '@/lib/analytics'

interface PublishModalProps {
    isOpen: boolean
    onClose: () => void
    formId: string
    formTitle: string
    selectedTheme?: string
    draftPayload?: { form: any, questions: any[] }
}

export function PublishModal({ isOpen, onClose, formId, formTitle, selectedTheme, draftPayload }: PublishModalProps) {
    const { toast } = useToast()
    const queryClient = useQueryClient()
    const [copiedLink, setCopiedLink] = useState(false)
    const [copiedGuest, setCopiedGuest] = useState(false)

    // Check if form is still a draft
    const isDraft = typeof sessionStorage !== 'undefined' && !!sessionStorage.getItem(`draft_form_${formId}`)

    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const shareLink = `${origin}/form/${formId}?theme=${selectedTheme || 'indigo'}&embed=false`

    const publishMutation = useMutation({
        mutationFn: async () => {
            const payload = draftPayload || JSON.parse(sessionStorage.getItem(`draft_form_${formId}`) || '{}')
            if (!payload.form) throw new Error("No draft data found")

            const response = await apiRequest("POST", "/api/publish", payload)
            return response.json()
        },
        onSuccess: () => {
            sessionStorage.removeItem(`draft_form_${formId}`)
            queryClient.invalidateQueries({ queryKey: ["/api/forms", formId] })

            toast({
                title: "Form Published!",
                description: "Your form is now live and ready to be shared."
            })
        },
        onError: (err: any) => {
            toast({
                title: "Failed to publish",
                description: err.message || "An error occurred while publishing.",
                variant: "destructive"
            })
        }
    })

    // Start publishing automatically if it's a draft when the modal is opened
    useEffect(() => {
        if (isOpen && isDraft && !publishMutation.isPending && !publishMutation.isSuccess && !publishMutation.isError) {
            publishMutation.mutate()
        }
    }, [isOpen, isDraft])

    const generateGuestLinkMutation = useMutation({
        mutationFn: async () => {
            const response = await apiRequest("POST", `/api/forms/${formId}/guest-link`)
            return response.json()
        },
        onSuccess: (result: any) => {
            const token = result?.data?.token
            if (!token) return

            const guestUrl = `${origin}/guest/${encodeURIComponent(token)}?theme=${encodeURIComponent(selectedTheme || 'indigo')}`
            navigator.clipboard.writeText(guestUrl)
            setCopiedGuest(true)
            setTimeout(() => setCopiedGuest(false), 2000)

            toast({
                title: "Guest link copied",
                description: "Temporary link copied to clipboard."
            })
            analytics.trackFormShared()
        }
    })

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(shareLink)
            setCopiedLink(true)
            setTimeout(() => setCopiedLink(false), 2000)
            analytics.trackFormShared()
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
        analytics.trackFormShared()
    }

    const isLoading = publishMutation.isPending || (isDraft && !publishMutation.isSuccess && !publishMutation.isError)

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{isLoading ? 'Publishing Form...' : 'Share Form'}</DialogTitle>
                    <DialogDescription>
                        {isLoading
                            ? 'Please wait while we publish your form securely to our servers.'
                            : 'Share your form with a direct link or on social media.'
                        }
                    </DialogDescription>
                </DialogHeader>

                {isLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center space-y-4">
                        <Loader2 className="w-10 h-10 animate-spin text-primary" />
                        <p className="text-sm text-gray-500">Connecting to database...</p>
                    </div>
                ) : publishMutation.isError ? (
                    <div className="py-6 space-y-4 text-center">
                        <div className="mx-auto w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
                            <AlertTriangle className="text-red-600 w-6 h-6" />
                        </div>
                        <p className="text-gray-900 font-medium">Publishing Failed</p>
                        <p className="text-sm text-gray-500">{publishMutation.error?.message || "Unknown error occurred"}</p>
                        <Button onClick={() => publishMutation.mutate()} className="mt-4">Try Again</Button>
                    </div>
                ) : (
                    <div className="space-y-6 py-4">
                        <div className="space-y-2">
                            <Label>Permanent Link</Label>
                            <div className="flex gap-2">
                                <Input value={shareLink} readOnly />
                                <Button size="icon" variant="outline" onClick={handleCopy}>
                                    {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Guest Link</Label>
                            <p className="text-xs text-gray-600">Generate a temporary link to collect form submissions without making the link public.</p>
                            <div className="flex gap-2">
                                <Button
                                    variant="secondary"
                                    className="w-full flex gap-2"
                                    onClick={() => generateGuestLinkMutation.mutate()}
                                    disabled={generateGuestLinkMutation.isPending}
                                >
                                    {generateGuestLinkMutation.isPending ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : copiedGuest ? (
                                        <Check className="h-4 w-4" />
                                    ) : (
                                        <Copy className="h-4 w-4" />
                                    )}
                                    {copiedGuest ? 'Copied!' : 'Create Guest Link'}
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Share on Social Media</Label>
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
                    </div>
                )}

                <DialogFooter className="sm:justify-between">
                    <Button variant="ghost" onClick={() => window.open(shareLink, '_blank')} disabled={isLoading}>
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Open Link
                    </Button>
                    <Button onClick={onClose} disabled={isLoading}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
