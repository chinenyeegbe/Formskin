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
import { ChevronDown, Palette, Share2, Code, Eye, Settings, Lock, Sparkles, ChevronRight, FileText } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { AuthModal } from '@/components/auth/AuthModal'
import { EmbedCustomizer } from '@/components/embed/EmbedCustomizer'
import type { Form } from '@shared/schema'

interface CustomizationSidebarProps {
  form: Form
  selectedTheme: string
  onThemeChange: (theme: string) => void
  onShareLinkCopy: (link: string) => Promise<boolean>
  onEmbedCodeCopy: (code: string) => void
  onIntroPageChange: (enabled: boolean, data?: any) => void
  onEndPageChange: (enabled: boolean, data?: any) => void
  onFormDetailsChange: (data: { title?: string; description?: string }) => void
  onStartForm: () => void
  onShowSignupPrompt?: () => void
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
  onFormDetailsChange,
  onStartForm,
  onShowSignupPrompt
}: CustomizationSidebarProps) {
  const { user } = useAuth()
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [showEmbedOptions, setShowEmbedOptions] = useState(false)
  const [introPageOpen, setIntroPageOpen] = useState(false)
  const [endPageOpen, setEndPageOpen] = useState(false)
  
  // Custom color state
  const [customColor, setCustomColor] = useState('#6366f1')
  const [isCustomColorActive, setIsCustomColorActive] = useState(false)

  // Intro page state
  const [introEnabled, setIntroEnabled] = useState(form.introPage?.enabled || false)
  const [introTitle, setIntroTitle] = useState(form.introPage?.title || form.title || '')
  const [introDescription, setIntroDescription] = useState(form.introPage?.description || form.description || '')
  const [introButtonText, setIntroButtonText] = useState(form.introPage?.buttonText || 'Start Form')

  // End page state (placeholder for future implementation)
  const [endEnabled, setEndEnabled] = useState(false)

  // Form details state
  const [formTitle, setFormTitle] = useState(form.title || '')
  const [formDescription, setFormDescription] = useState(form.description || '')

  const shareLink = `${window.location.origin}/form/${form.id}?theme=${selectedTheme}&embed=true`

  const handleIntroPageSave = () => {
    onIntroPageChange(introEnabled, {
      title: introTitle,
      description: introDescription,
      buttonText: introButtonText
    })
  }

  const handleFormDetailsSave = () => {
    onFormDetailsChange({
      title: formTitle,
      description: formDescription
    })
  }

  const handleAuthFeatureClick = () => {
    if (!user) {
      setShowAuthModal(true)
    }
  }

  const handleCustomColorChange = (color: string) => {
    setCustomColor(color)
    if (isValidHexColor(color)) {
      setIsCustomColorActive(true)
      onThemeChange('custom')
    }
  }

  const handleCustomColorSelect = () => {
    if (isValidHexColor(customColor)) {
      setIsCustomColorActive(true)
      onThemeChange('custom')
    }
  }

  const isValidHexColor = (color: string): boolean => {
    return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color)
  }

  const applyCustomColor = (color: string) => {
    // Convert hex to HSL for CSS custom properties
    const hsl = hexToHsl(color)
    document.documentElement.style.setProperty('--primary', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`)
    document.documentElement.style.setProperty('--primary-hover', `hsl(${hsl.h}, ${hsl.s}%, ${Math.max(hsl.l - 10, 0)}%)`)
    document.documentElement.style.setProperty('--ring', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`)
  }

  const hexToHsl = (hex: string) => {
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    let h = 0, s = 0, l = (max + min) / 2

    if (max !== min) {
      const d = max - min
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break
        case g: h = (b - r) / d + 2; break
        case b: h = (r - g) / d + 4; break
      }
      h /= 6
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    }
  }

  const handlePresetThemeSelect = (themeName: string) => {
    setIsCustomColorActive(false)
    onThemeChange(themeName)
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
          
          {/* Form Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="w-4 h-4" />
                Form Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium">Form Title</Label>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Enter form title"
                  className="text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-medium">Form Description</Label>
                <Textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Enter form description (optional)"
                  className="text-sm min-h-[80px] resize-none"
                />
              </div>
              <Button
                size="sm"
                onClick={handleFormDetailsSave}
                className="w-full"
                disabled={formTitle.trim() === ''}
              >
                Save Changes
              </Button>
            </CardContent>
          </Card>

          {/* Theme Selection */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="w-4 h-4" />
                Theme
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Preset Colors */}
              <div>
                <Label className="text-xs font-medium mb-2 block">Preset Colors</Label>
                <div className="grid grid-cols-4 gap-2">
                  {themes.map((theme) => (
                    <button
                      key={theme.name}
                      className={`aspect-square rounded-lg border-2 transition-all ${
                        selectedTheme === theme.name && !isCustomColorActive
                          ? 'border-gray-900 scale-110'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => handlePresetThemeSelect(theme.name)}
                      title={theme.label}
                    >
                      <div className={`w-full h-full rounded-md ${theme.color}`} />
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Color Picker */}
              <div className="space-y-3">
                <Label className="text-xs font-medium">Custom Color</Label>
                <div className="flex gap-2">
                  <div className="flex-1 space-y-2">
                    <Input
                      type="text"
                      placeholder="#6366f1"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="text-sm"
                    />
                    <Input
                      type="color"
                      value={customColor}
                      onChange={(e) => handleCustomColorChange(e.target.value)}
                      className="h-10 w-full p-1 border rounded-md cursor-pointer"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCustomColorSelect}
                    disabled={!isValidHexColor(customColor)}
                    className="self-start mt-0"
                  >
                    Apply
                  </Button>
                </div>
                {!isValidHexColor(customColor) && customColor && (
                  <p className="text-xs text-red-500">Please enter a valid hex color (e.g., #6366f1)</p>
                )}
              </div>

              {/* Current Theme Display */}
              <div className="text-center">
                <Badge variant="outline" className="capitalize">
                  {isCustomColorActive ? 'Custom' : selectedTheme}
                </Badge>
                {isCustomColorActive && (
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <div 
                      className="w-4 h-4 rounded border border-gray-300"
                      style={{ backgroundColor: customColor }}
                    />
                    <span className="text-xs text-gray-600">{customColor}</span>
                  </div>
                )}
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
                data-testid="input-share-link"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const success = await onShareLinkCopy(shareLink)
                  if (success && !user && onShowSignupPrompt) {
                    setTimeout(() => onShowSignupPrompt(), 500)
                  }
                }}
                data-testid="button-copy-link"
              >
                Copy
              </Button>
            </div>
          </div>

        </CardContent>
      </Card>

          {/* Embed Code Section */}
          <Card>
            <Collapsible open={showEmbedOptions} onOpenChange={setShowEmbedOptions}>
              <CollapsibleTrigger className="w-full">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <div className="flex items-center gap-2">
                      <Code className="w-4 h-4" />
                      Embed Code
                    </div>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showEmbedOptions ? 'rotate-180' : ''}`} />
                  </CardTitle>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="pt-0">
                  <EmbedCustomizer
                    formId={form.id}
                    theme={selectedTheme}
                    baseUrl={window.location.origin}
                    onCopy={onEmbedCodeCopy}
                  />
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>

          {/* Welcome Page and Thank You Page sections hidden for now */}

          <Separator />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-6 border-t border-gray-100">
        <div className="space-y-3">
          <Button 
            onClick={() => {
              onStartForm()
            }} 
            className="w-full"
            data-testid="button-share-form"
          >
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