import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Copy, Monitor } from 'lucide-react'

interface EmbedCustomizerProps {
  formId: string
  baseUrl: string
  onCopy: (text: string) => void
}

export function EmbedCustomizer({ formId, baseUrl, onCopy }: EmbedCustomizerProps) {
  const [width, setWidth] = useState('100')
  const [height, setHeight] = useState('600')
  const [widthUnit, setWidthUnit] = useState('%')
  const [heightUnit, setHeightUnit] = useState('px')
  const [showBorder, setShowBorder] = useState(false)
  const [borderRadius, setBorderRadius] = useState('8')

  const getEmbedUrl = () => {
    return `${baseUrl}/form/${formId}?embed=true`
  }

  const getIframeCode = () => {
    const widthValue = widthUnit === '%' ? width + '%' : `${width}px`
    const heightValue = heightUnit === '%' ? height + '%' : `${height}px`
    const borderStyle = showBorder ? 'border: 1px solid #e2e8f0;' : 'border: none;'
    const radiusStyle = `border-radius: ${borderRadius}px;`

    return `<iframe 
  src="${getEmbedUrl()}" 
  width="${widthValue}" 
  height="${heightValue}" 
  frameborder="0" 
  style="${borderStyle} ${radiusStyle}">
</iframe>`
  }

  const getJavaScriptCode = () => {
    const widthValue = widthUnit === '%' ? width + '%' : width + 'px'
    const heightValue = heightUnit === '%' ? height + '%' : height + 'px'
    const borderStyle = showBorder ? 'border: 1px solid #e2e8f0;' : 'border: none;'
    const radiusStyle = `border-radius: ${borderRadius}px;`

    return `<!-- Fyll Embed -->
<div id="fyll-${formId}" style="width: ${widthValue}; max-width: 100%;"></div>
<script>
(function() {
  var container = document.getElementById('fyll-${formId}');
  var iframe = document.createElement('iframe');
  iframe.src = '${getEmbedUrl()}';
  iframe.style.width = '100%';
  iframe.style.height = '${heightValue}';
  iframe.style.cssText = '${borderStyle} ${radiusStyle} display: block;';
  iframe.setAttribute('allowfullscreen', 'true');
  iframe.setAttribute('loading', 'lazy');
  container.appendChild(iframe);
  
  // Auto-resize listener
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'fyll-resize' && e.data.formId === '${formId}') {
      iframe.style.height = e.data.height + 'px';
    }
  });
})();
</script>`
  }

  return (
    <div className="space-y-4">
      {/* Dimension Controls */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Width</Label>
          <div className="flex gap-1">
            <Input
              type="number"
              value={width}
              onChange={(e) => setWidth(e.target.value)}
              className="flex-1 text-xs h-8"
              data-testid="input-embed-width"
            />
            <Select value={widthUnit} onValueChange={setWidthUnit}>
              <SelectTrigger className="w-14 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="%">%</SelectItem>
                <SelectItem value="px">px</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Height</Label>
          <div className="flex gap-1">
            <Input
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="flex-1 text-xs h-8"
              data-testid="input-embed-height"
            />
            <Select value={heightUnit} onValueChange={setHeightUnit}>
              <SelectTrigger className="w-14 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="px">px</SelectItem>
                <SelectItem value="%">%</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Style Controls */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center justify-between border rounded p-2 h-10">
          <Label className="text-xs">Show Border</Label>
          <Switch 
            checked={showBorder} 
            onCheckedChange={setShowBorder} 
            className="scale-75"
          />
        </div>
        <div className="space-y-3">
          <Label className="text-xs">Border Radius ({borderRadius}px)</Label>
          <div className="flex gap-4 items-center">
            <Slider
              value={[parseInt(borderRadius) || 0]}
              onValueChange={(vals: number[]) => setBorderRadius(vals[0].toString())}
              max={30}
              step={1}
              className="flex-1"
            />
            <Input
              type="number"
              value={borderRadius}
              onChange={(e) => setBorderRadius(e.target.value)}
              className="text-xs h-8 w-16"
            />
          </div>
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-1">
        <Label className="text-xs flex items-center gap-1">
          <Monitor className="w-3 h-3" />
          Preview
        </Label>
        <div className="border rounded-lg p-3 bg-gray-50 overflow-hidden flex justify-center items-start h-[350px]">
          <div className="relative w-full h-full flex justify-center">
             <iframe
                src={getEmbedUrl()}
                style={{
                  width: widthUnit === '%' ? '100%' : `${Math.min(parseInt(width) || 100, 600)}px`,
                  height: '600px',
                  border: showBorder ? '1px solid #e2e8f0' : 'none',
                  borderRadius: `${borderRadius}px`,
                  backgroundColor: 'white',
                  transform: 'scale(0.5)',
                  transformOrigin: 'top center'
                }}
                title="Form Preview"
              />
              {/* Overlay to prevent interaction during preview */}
              <div className="absolute inset-0 z-10" />
          </div>
        </div>
      </div>

      {/* Embed Code Tabs */}
      <Tabs defaultValue="iframe" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-8">
          <TabsTrigger value="iframe" className="text-xs">Iframe</TabsTrigger>
          <TabsTrigger value="javascript" className="text-xs">JavaScript</TabsTrigger>
        </TabsList>

        <TabsContent value="iframe" className="space-y-2 mt-3">
          <div className="relative">
            <textarea
              value={getIframeCode()}
              readOnly
              className="w-full h-24 px-2 py-2 text-xs font-mono bg-gray-50 border border-gray-200 rounded resize-none"
              data-testid="textarea-iframe-code"
            />
            <Button
              size="sm"
              variant="outline"
              className="absolute top-1 right-1 h-6 w-6 p-0"
              onClick={() => onCopy(getIframeCode())}
              data-testid="button-copy-iframe"
            >
              <Copy className="w-3 h-3" />
            </Button>
          </div>
          <p className="text-xs text-gray-500">
            Simple embed. Works on any website.
          </p>
        </TabsContent>

        <TabsContent value="javascript" className="space-y-2 mt-3">
          <div className="relative">
            <textarea
              value={getJavaScriptCode()}
              readOnly
              className="w-full h-28 px-2 py-2 text-xs font-mono bg-gray-50 border border-gray-200 rounded resize-none"
              data-testid="textarea-js-code"
            />
            <Button
              size="sm"
              variant="outline"
              className="absolute top-1 right-1 h-6 w-6 p-0"
              onClick={() => onCopy(getJavaScriptCode())}
              data-testid="button-copy-js"
            >
              <Copy className="w-3 h-3" />
            </Button>
          </div>
          <p className="text-xs text-gray-500">
            Dynamic embed with more control.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  )
}
