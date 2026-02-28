import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, Copy, Twitter, Facebook, Linkedin, AlertTriangle, ExternalLink } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'wouter'
import { apiRequest } from '@/lib/queryClient'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/lib/auth-context'
import { analytics } from '@/lib/analytics'

interface PublishModalProps {
    isOpen: boolean
    onClose: () => void
    formId: string
    formTitle: string
    selectedTheme?: string
    draftPayload?: { form: any, questions: any[] }
    beautifiedUrl?: string | null
}

export function PublishModal({ isOpen, onClose, formId, formTitle, selectedTheme, draftPayload, beautifiedUrl }: PublishModalProps) {
    const { toast } = useToast()
    const queryClient = useQueryClient()
    const [, navigate] = useLocation()
    const [copiedLink, setCopiedLink] = useState(false)
    const { user } = useAuth()

    const isDraft = typeof sessionStorage !== 'undefined' && !!sessionStorage.getItem(`draft_form_${formId}`)

    const origin = typeof window !== 'undefined' ? window.location.origin : ''

    const publishMutation = useMutation({
        mutationFn: async () => {
            const payload = draftPayload || JSON.parse(sessionStorage.getItem(`draft_form_${formId}`) || '{}')
            if (!payload.form) throw new Error("No draft data found")

            // Ensure the currently selected theme is injected into the payload
            if (selectedTheme) {
                payload.form.theme = selectedTheme;
            }

            // The exact endpoint added to routes.ts
            const response = await apiRequest("POST", "/api/publish", payload)
            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || "Publishing failed");
            }
            return response.json()
        },
        onSuccess: (data: any) => {
            sessionStorage.removeItem(`draft_form_${formId}`)
            queryClient.invalidateQueries({ queryKey: ["/api/forms", formId] })

            // Track anonymous form ownership
            if (!user && data?.data?.id) {
                try {
                    const existingStr = localStorage.getItem('fyll_anonymous_forms');
                    const existing = existingStr ? JSON.parse(existingStr) : [];
                    if (Array.isArray(existing) && !existing.includes(data.data.id)) {
                        existing.push(data.data.id);
                        localStorage.setItem('fyll_anonymous_forms', JSON.stringify(existing));
                    }
                } catch (e) {
                    console.error('Failed to track anonymous form', e);
                }
            }

            // If the URL is still pointing to the Google Form ID, redirect to the new Fyll UUID
            // so subsequent edits update THIS specific beautiful form instead of creating more duplicates!
            if (data?.data?.id && data.data.id !== formId) {
                const newUrl = `/customize/${data.data.id}${window.location.search}`;
                navigate(newUrl, { replace: true });
            }
        },
        onError: (err: any) => {
            console.error("Background publish failed:", err)
        }
    })

    const publishedForm = publishMutation.data?.data
    const finalFormId = publishedForm?.id || formId
    const finalBeautifiedUrl = publishedForm?.beautified_url || beautifiedUrl

    const shareLink = finalBeautifiedUrl
        ? `${origin}${finalBeautifiedUrl}?embed=false`
        : `${origin}/form/${finalFormId}?theme=${selectedTheme || 'indigo'}&embed=false`

    const isPublishing = publishMutation.isPending || (isDraft && !publishMutation.isSuccess && !publishMutation.isError)

    // Start publishing automatically if it's a draft when the modal is opened
    useEffect(() => {
        if (isOpen && isDraft && !publishMutation.isPending && !publishMutation.isSuccess && !publishMutation.isError) {
            publishMutation.mutate()
        }
    }, [isOpen, isDraft])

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

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Share Form</DialogTitle>
                    <DialogDescription>
                        Share your form with a direct link or on social media.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    <div className="space-y-2">
                        <Label>Link</Label>
                        <div className="flex gap-2">
                            <Input value={isPublishing ? 'Publishing...' : shareLink} readOnly />
                            <Button size="icon" variant="outline" onClick={handleCopy} disabled={isPublishing}>
                                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Share on Social Media</Label>
                        <div className="flex gap-2">
                            <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('twitter')} disabled={isPublishing}>
                                <Twitter className="h-4 w-4 text-blue-400" />
                                Twitter
                            </Button>
                            <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('facebook')} disabled={isPublishing}>
                                <Facebook className="h-4 w-4 text-blue-600" />
                                Facebook
                            </Button>
                            <Button variant="outline" className="flex-1 gap-2" onClick={() => handleSocialShare('linkedin')} disabled={isPublishing}>
                                <Linkedin className="h-4 w-4 text-blue-700" />
                                LinkedIn
                            </Button>
                        </div>
                    </div>

                    {!user && (
                        <div className="bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-md p-4 space-y-3">
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0 text-teal-600" />
                                <div className="space-y-1">
                                    <p className="font-medium text-teal-900">This form expires in 24 hours</p>
                                    <p className="text-sm text-teal-700">Sign up for free to save it permanently, unlock deep analytics (drop-off rates, time to complete), and manage all your forms.</p>
                                </div>
                            </div>
                            <Button
                                variant="default"
                                className="w-full bg-teal-600 hover:bg-teal-700"
                                onClick={() => {
                                    if (finalFormId) {
                                        localStorage.setItem('fyll_pending_form_claim', finalFormId);
                                    }
                                    onClose();
                                    navigate('/signup');
                                }}
                            >
                                Create Free Account
                            </Button>
                        </div>
                    )}
                </div>

                <DialogFooter className="sm:justify-between">
                    <Button variant="ghost" onClick={() => window.open(shareLink, '_blank')} disabled={isPublishing}>
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Preview
                    </Button>
                    <Button onClick={onClose} disabled={isPublishing}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
