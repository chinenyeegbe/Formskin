import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Copy, Code, Monitor } from 'lucide-react'

interface EmbedCustomizerProps {
  formId: string
  theme: string
  baseUrl: string
  onCopy: (text: string) => void
}

export function EmbedCustomizer({ formId, theme, baseUrl, onCopy }: EmbedCustomizerProps) {
  const [width, setWidth] = useState('100%')
  const [height, setHeight] = useState('600')
  const [widthUnit, setWidthUnit] = useState('%')
  const [heightUnit, setHeightUnit] = useState('px')

  const getEmbedUrl = () => {
    return `${baseUrl}/form/${formId}?theme=${theme}&embed=true`
  }

  const getIframeCode = () => {
    const widthValue = widthUnit === '%' ? width : `${width}px`
    const heightValue = heightUnit === '%' ? height : `${height}px`
    
    return `<iframe 
  src="${getEmbedUrl()}" 
  width="${widthValue}" 
  height="${heightValue}" 
  frameborder="0" 
  style="border: 1px solid #e5e7eb; border-radius: 8px;">
</iframe>`
  }

  const getJavaScriptCode = () => {
    const widthValue = widthUnit === '%' ? width + '%' : width + 'px'
    const heightValue = heightUnit === '%' ? height + '%' : height + 'px'
    
    return `<div id="formflow-${formId}"></div>
<script>
(function() {
  var script = document.createElement('script');
  script.src = '${baseUrl}/embed.js';
  script.onload = function() {
    FormFlow.embed('${formId}', {
      container: '#formflow-${formId}',
      theme: '${theme}',
      width: '${widthValue}',
      height: '${heightValue}',
      autoResize: true
    });
  };
  document.head.appendChild(script);
})();
</script>`
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Code className="w-5 h-5" />
          Embed Code Generator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Dimension Controls */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="width">Width</Label>
            <div className="flex gap-2">
              <Input
                id="width"
                type="number"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="flex-1"
              />
              <Select value={widthUnit} onValueChange={setWidthUnit}>
                <SelectTrigger className="w-16">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="%">%</SelectItem>
                  <SelectItem value="px">px</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="height">Height</Label>
            <div className="flex gap-2">
              <Input
                id="height"
                type="number"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="flex-1"
              />
              <Select value={heightUnit} onValueChange={setHeightUnit}>
                <SelectTrigger className="w-16">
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
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Monitor className="w-4 h-4" />
            Preview
          </Label>
          <div className="border rounded-lg p-4 bg-gray-50">
            <div 
              className="border border-dashed border-gray-300 rounded bg-white flex items-center justify-center text-gray-500"
              style={{ 
                width: widthUnit === '%' ? `${Math.min(parseInt(width), 100)}%` : `${Math.min(parseInt(width), 400)}px`,
                height: `${Math.min(parseInt(height), 200)}px`
              }}
            >
              Form Preview ({width}{widthUnit} × {height}{heightUnit})
            </div>
          </div>
        </div>

        {/* Embed Code Tabs */}
        <Tabs defaultValue="iframe" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="iframe">Iframe</TabsTrigger>
            <TabsTrigger value="javascript">JavaScript</TabsTrigger>
          </TabsList>
          
          <TabsContent value="iframe" className="space-y-3">
            <div className="space-y-2">
              <Label>Iframe Embed Code</Label>
              <div className="relative">
                <textarea
                  value={getIframeCode()}
                  readOnly
                  className="w-full h-32 px-3 py-2 text-xs font-mono bg-gray-50 border border-gray-300 rounded resize-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="absolute top-2 right-2"
                  onClick={() => onCopy(getIframeCode())}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-600">
                Simple iframe embed that works on any website. Fixed dimensions.
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="javascript" className="space-y-3">
            <div className="space-y-2">
              <Label>JavaScript Widget Code</Label>
              <div className="relative">
                <textarea
                  value={getJavaScriptCode()}
                  readOnly
                  className="w-full h-40 px-3 py-2 text-xs font-mono bg-gray-50 border border-gray-300 rounded resize-none"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="absolute top-2 right-2"
                  onClick={() => onCopy(getJavaScriptCode())}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-600">
                Advanced widget with auto-resize and event handling. Responsive design.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}