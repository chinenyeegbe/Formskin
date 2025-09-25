import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ChevronDown, Palette, Share2, Code, Eye, Settings, Lock, Sparkles, ChevronRight } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { AuthModal } from '@/components/auth/AuthModal'
import { EmbedCustomizer } from '@/components/embed/EmbedCustomizer'
import type { Form } from '@shared/schema'

interface CustomizationSidebarProps {
  form: Form
  selectedTheme: string
  onThemeChange: (theme: string) => void
  onShareLinkCopy: (link: string) => void
  onEmbedCodeCopy: (code: string) => void
  onIntroPageChange: (enabled: boolean, data?: any) => void
  onEndPageChange: (enabled: boolean, data?: any) => void
  onStartForm: () => void
  onShareForm?: () => void
}

const themes = [
  { name: 'indigo', color: 'bg-indigo-500', label: 'Indigo' },
  { name: 'blue', color: 'bg-blue-500', label: 'Blue' },
  { name: 'green', color: 'bg-green-500', label: 'Green' },
  { name: 'purple', color: 'bg-purple-500', label: 'Purple' },
  { name: 'pink', color: 'bg-pink-500', label: 'Pink' },
  { name: 'red', color: 'bg-red-500', label: 'Red' },
  { name: 'orange', color: 'bg-orange-500', label: 'Orange' },
  { name: 'yellow', color: 'bg-yellow-500', label: 'Yellow' }
]

export function CustomizationSidebar({
  form,
  selectedTheme,
  onThemeChange,
  onShareLinkCopy,
  onEmbedCodeCopy,
  onIntroPageChange,
  onEndPageChange,
  onStartForm
}: CustomizationSidebarProps) {
  const { user } = useAuth()
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showEmbedOptions, setShowEmbedOptions] = useState(false)
  const [introPageOpen, setIntroPageOpen] = useState(false)
  const [endPageOpen, setEndPageOpen] = useState(false)

  // Intro page state
  const [introEnabled, setIntroEnabled] = useState(form.introPage?.enabled || false)
  const [introTitle, setIntroTitle] = useState(form.introPage?.title || form.title || '')
  const [introDescription, setIntroDescription] = useState(form.introPage?.description || form.description || '')
  const [introButtonText, setIntroButtonText] = useState(form.introPage?.buttonText || 'Start Form')

  // End page state (placeholder for future implementation)
  const [endEnabled, setEndEnabled] = useState(false)

  const shareLink = `${window.location.origin}/form/${form.id}?theme=${selectedTheme}&embed=true`

  const handleIntroPageSave = () => {
    onIntroPageChange(introEnabled, {
      title: introTitle,
      description: introDescription,
      buttonText: introButtonText
    })
  }

  const handleAuthFeatureClick = () => {
    if (!user) {
      setShowAuthModal(true)
    }
  }

  return (
    <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-6 border-b border-gray-100">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Customize Form</h2>
        <p className="text-sm text-gray-600">Personalize your form's appearance and behavior</p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-6">
          
          {/* Theme Selection */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="w-4 h-4" />
                Theme
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {themes.map((theme) => (
                  <button
                    key={theme.name}
                    className={`aspect-square rounded-lg border-2 transition-all ${
                      selectedTheme === theme.name
                        ? 'border-gray-900 scale-110'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => onThemeChange(theme.name)}
                    title={theme.label}
                  >
                    <div className={`w-full h-full rounded-md ${theme.color}`} />
                  </button>
                ))}
              </div>
              <div className="text-center">
                <Badge variant="outline" className="capitalize">
                  {selectedTheme}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Share Options */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Share2 className="w-4 h-4" />
                Share Form
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Save Permanently Button */}
              {form.isTemporary && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-md">
                  <p className="text-xs text-amber-800 mb-2">
                    This form is temporary and will be lost after server restart.
                  </p>
                  <Button 
                    size="sm" 
                    className="w-full"
                    onClick={() => onShareForm()}
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    Save Permanently
                  </Button>
                </div>
              )}
              
              {/* Direct Link */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-medium">Share Link</Label>
                  {form.isTemporary && (
                    <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full">Temporary</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={shareLink}
                    readOnly
                    className="text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onShareLinkCopy(shareLink)}
                    disabled={form.isTemporary}
                    title={form.isTemporary ? "Save form permanently to enable sharing" : "Copy link"}
                  >
                    Copy
                  </Button>
                </div>
              </div>

              {/* Embed Code */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-medium">Embed Code</h3>
                  {form.isTemporary && (
                    <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full">Temporary</span>
                  )}
                </div>
                <div className="flex space-x-2">
                  <Textarea
                    value={`<iframe src="${window.location.origin}/form/${form.id}/embed" width="100%" height="600" frameborder="0"></iframe>`}
                    readOnly
                    className="flex-1 text-xs h-20"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEmbedCodeCopy(`<iframe src="${window.location.origin}/form/${form.id}/embed" width="100%" height="600" frameborder="0"></iframe>`)}
                    disabled={form.isTemporary}
                    title={form.isTemporary ? "Save form permanently to enable embedding" : "Copy embed code"}
                  >
                    Copy
                  </Button>
                </div>
              </div>

            </CardContent>
          </Card>

          {/* Welcome Page and Thank You Page sections hidden for now */}

          <Separator />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-6 border-t border-gray-100">
        <div className="space-y-3">
          <Button onClick={onStartForm} className="w-full">
            <Eye className="w-4 h-4 mr-2" />
            Share Form
          </Button>
        </div>
      </div>

      {/* Auth Modal */}
      <AuthModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </div>
  )
}