import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Copy, Monitor } from 'lucide-react'

interface EmbedCustomizerProps {
  formId: string
  theme: string
  baseUrl: string
  onCopy: (text: string) => void
}

export function EmbedCustomizer({ formId, theme, baseUrl, onCopy }: EmbedCustomizerProps) {
  const [width, setWidth] = useState('100')
  const [height, setHeight] = useState('600')
  const [widthUnit, setWidthUnit] = useState('%')
  const [heightUnit, setHeightUnit] = useState('px')

  const getEmbedUrl = () => {
    return `${baseUrl}/form/${formId}?theme=${theme}&embed=true`
  }

  const getIframeCode = () => {
    const widthValue = widthUnit === '%' ? width + '%' : `${width}px`
    const heightValue = heightUnit === '%' ? height + '%' : `${height}px`
    
    return `<iframe 
  src="${getEmbedUrl()}" 
  width="${widthValue}" 
  height="${heightValue}" 
  frameborder="0" 
  style="border: none; border-radius: 8px;">
</iframe>`
  }

  const getJavaScriptCode = () => {
    const widthValue = widthUnit === '%' ? width + '%' : width + 'px'
    const heightValue = heightUnit === '%' ? height + '%' : height + 'px'
    
    return `<!-- Formskin Embed -->
<div id="formskin-${formId}" style="width: ${widthValue}; max-width: 100%;"></div>
<script>
(function() {
  var container = document.getElementById('formskin-${formId}');
  var iframe = document.createElement('iframe');
  iframe.src = '${getEmbedUrl()}';
  iframe.style.width = '100%';
  iframe.style.height = '${heightValue}';
  iframe.style.border = 'none';
  iframe.style.borderRadius = '8px';
  iframe.style.display = 'block';
  iframe.setAttribute('allowfullscreen', 'true');
  iframe.setAttribute('loading', 'lazy');
  container.appendChild(iframe);
  
  // Auto-resize listener
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'formskin-resize' && e.data.formId === '${formId}') {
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

      {/* Preview */}
      <div className="space-y-1">
        <Label className="text-xs flex items-center gap-1">
          <Monitor className="w-3 h-3" />
          Preview
        </Label>
        <div className="border rounded-lg p-3 bg-gray-50">
          <div 
            className="border border-dashed border-gray-300 rounded bg-white flex items-center justify-center text-gray-400 text-xs"
            style={{ 
              width: widthUnit === '%' ? `${Math.min(parseInt(width) || 100, 100)}%` : `${Math.min(parseInt(width) || 100, 200)}px`,
              height: `${Math.min(parseInt(height) || 100, 120)}px`
            }}
          >
            {width}{widthUnit} × {height}{heightUnit}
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
