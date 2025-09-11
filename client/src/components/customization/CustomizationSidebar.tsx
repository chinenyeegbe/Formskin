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
              {/* Direct Link */}
              <div className="space-y-2">
                <Label className="text-xs font-medium">Share Link</Label>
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
                  >
                    Copy
                  </Button>
                </div>
              </div>

              {/* Embed Options Toggle */}
              <div className="space-y-3">
                <Button
                  variant="ghost"
                  className="w-full justify-between p-0 h-auto"
                  onClick={() => setShowEmbedOptions(!showEmbedOptions)}
                >
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4" />
                    <span className="text-sm">Embed Code</span>
                  </div>
                  <ChevronRight className={`w-4 h-4 transition-transform ${showEmbedOptions ? 'rotate-90' : ''}`} />
                </Button>
                
                {showEmbedOptions && (
                  <div className="pl-6">
                    <EmbedCustomizer
                      formId={form.id}
                      theme={selectedTheme}
                      baseUrl={window.location.origin}
                      onCopy={onEmbedCodeCopy}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Welcome Page - Auth Required */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="w-4 h-4" />
                Welcome Page
                {!user && <Lock className="w-3 h-3 text-gray-400" />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {user ? (
                <Collapsible open={introPageOpen} onOpenChange={setIntroPageOpen}>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" className="w-full justify-between p-0 h-auto">
                      <div className="flex items-center gap-2">
                        <Switch 
                          checked={introEnabled} 
                          onCheckedChange={setIntroEnabled}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <span className="text-sm">Enable welcome page</span>
                      </div>
                      <ChevronDown className={`w-4 h-4 transition-transform ${introPageOpen ? 'rotate-180' : ''}`} />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="intro-title" className="text-xs">Custom Title</Label>
                      <Input
                        id="intro-title"
                        value={introTitle}
                        onChange={(e) => setIntroTitle(e.target.value)}
                        placeholder={form.title}
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="intro-description" className="text-xs">Custom Description</Label>
                      <Textarea
                        id="intro-description"
                        value={introDescription}
                        onChange={(e) => setIntroDescription(e.target.value)}
                        placeholder={form.description}
                        rows={3}
                        className="text-sm resize-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="intro-button" className="text-xs">Button Text</Label>
                      <Input
                        id="intro-button"
                        value={introButtonText}
                        onChange={(e) => setIntroButtonText(e.target.value)}
                        placeholder="Start Form"
                        className="text-sm"
                      />
                    </div>
                    <Button size="sm" onClick={handleIntroPageSave} className="w-full">
                      Save Changes
                    </Button>
                  </CollapsibleContent>
                </Collapsible>
              ) : (
                <div className="text-center py-4">
                  <Lock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 mb-3">Sign in to customize welcome pages</p>
                  <Button size="sm" variant="outline" onClick={handleAuthFeatureClick}>
                    Sign In
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* End Page - Auth Required */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings className="w-4 h-4" />
                Thank You Page
                {!user && <Lock className="w-3 h-3 text-gray-400" />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {user ? (
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={endEnabled} 
                    onCheckedChange={setEndEnabled}
                  />
                  <span className="text-sm">Customize thank you page</span>
                </div>
              ) : (
                <div className="text-center py-4">
                  <Lock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 mb-3">Sign in to customize thank you pages</p>
                  <Button size="sm" variant="outline" onClick={handleAuthFeatureClick}>
                    Sign In
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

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