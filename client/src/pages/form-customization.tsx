import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiRequest } from "@/lib/queryClient";
import { themeColors } from "@/lib/theme-colors";
import { useTheme } from "@/lib/theme-context";
import type { Form } from "@shared/schema";

export default function FormCustomization() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  
  // Extract theme from URL parameters or default to indigo
  const urlParams = new URLSearchParams(window.location.search);
  const themeParam = urlParams.get('theme');
  const [selectedTheme, setSelectedTheme] = useState(themeParam || "indigo");
  const { applyTheme } = useTheme();
  
  // Introduction page settings
  const [introEnabled, setIntroEnabled] = useState(false);
  const [introTitle, setIntroTitle] = useState("");
  const [introDescription, setIntroDescription] = useState("");
  const [introButtonText, setIntroButtonText] = useState("Start Form");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  // Apply theme from URL when page loads
  useEffect(() => {
    if (themeParam) {
      applyTheme(themeParam);
    } else {
      applyTheme(selectedTheme);
    }
  }, [themeParam, selectedTheme, applyTheme]);

  const updateFormMutation = useMutation({
    mutationFn: async (updates: { theme: string; introPage?: any }) => {
      const response = await apiRequest("PATCH", `/api/forms/${formId}/customize`, updates);
      return response.json();
    },
    onSuccess: () => {
      navigate(`/form/${formId}?theme=${selectedTheme}`);
    }
  });

  const handleThemeSelect = (theme: string) => {
    setSelectedTheme(theme);
    applyTheme(theme); // Apply theme immediately for preview
  };

  const handleStartForm = () => {
    const introPage = introEnabled ? {
      enabled: true,
      title: introTitle || undefined,
      description: introDescription || undefined,
      buttonText: introButtonText || "Start Form"
    } : { enabled: false };

    updateFormMutation.mutate({
      theme: selectedTheme,
      introPage
    });
  };

  const handleGoBack = () => {
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
      </div>
    );
  }

  const form: Form | undefined = data?.form;

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-gray-600 mb-4">Form not found</p>
            <Button onClick={handleGoBack}>Go Back</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <section className="min-h-screen flex items-center justify-center bg-gray-50 pt-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Customize Your Form
          </h2>
          <p className="text-xl text-gray-600">
            Choose your brand colors and get ready to collect responses
          </p>
        </div>

        <Card className="shadow-xl">
          <CardContent className="p-8 md:p-12">
            {/* Form Preview */}
            <div className="mb-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                {form.title}
              </h3>
              {form.description && (
                <p className="text-gray-600 mb-6">
                  {form.description}
                </p>
              )}
              
              <div className="bg-gray-50 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-gray-500">Preview</span>
                  <span className="text-sm text-gray-500">
                    {form.totalQuestions} question{form.totalQuestions !== 1 ? 's' : ''}
                  </span>
                </div>
                <Progress value={20} className="mb-4" />
              </div>
            </div>

            {/* Introduction Page Settings */}
            <div className="mb-8 p-6 bg-gray-50 rounded-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-lg font-semibold text-gray-900">Introduction Page</h4>
                  <p className="text-sm text-gray-600">Add a welcome screen before your form questions</p>
                </div>
                <Switch
                  checked={introEnabled}
                  onCheckedChange={setIntroEnabled}
                />
              </div>
              
              {introEnabled && (
                <div className="space-y-4 mt-4">
                  <div>
                    <Label htmlFor="intro-title" className="text-sm font-medium text-gray-700">
                      Title (leave empty to use form title)
                    </Label>
                    <Input
                      id="intro-title"
                      value={introTitle}
                      onChange={(e) => setIntroTitle(e.target.value)}
                      placeholder="Welcome to our form"
                      className="mt-1"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="intro-description" className="text-sm font-medium text-gray-700">
                      Description (leave empty to use form description)
                    </Label>
                    <Textarea
                      id="intro-description"
                      value={introDescription}
                      onChange={(e) => setIntroDescription(e.target.value)}
                      placeholder="Tell respondents what to expect..."
                      className="mt-1"
                      rows={3}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="intro-button" className="text-sm font-medium text-gray-700">
                      Button Text
                    </Label>
                    <Input
                      id="intro-button"
                      value={introButtonText}
                      onChange={(e) => setIntroButtonText(e.target.value)}
                      placeholder="Start Form"
                      className="mt-1"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Color Theme Selection */}
            <div className="mb-8">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">Choose Your Brand Color</h4>
              <div className="grid grid-cols-6 gap-3">
                {themeColors.map((theme) => (
                  <button
                    key={theme.name}
                    onClick={() => handleThemeSelect(theme.name)}
                    className={`w-12 h-12 rounded-full border-4 border-white shadow-lg hover:scale-110 transition-transform ${
                      selectedTheme === theme.name ? 'ring-2' : ''
                    }`}
                    style={{ 
                      backgroundColor: theme.color,
                      ...(selectedTheme === theme.name && {
                        boxShadow: `0 0 0 2px ${theme.color}`
                      })
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleGoBack}
              >
                ← Back
              </Button>
              <Button
                className="flex-1"
                onClick={handleStartForm}
                disabled={updateFormMutation.isPending}
              >
                Start Form →
              </Button>
            </div>
            
            {/* Shareable Link & Embed Code */}
            <div className="mt-6 space-y-4">
              {/* Share Link */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <h5 className="text-sm font-semibold text-gray-700 mb-2">Share this form</h5>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={`${window.location.origin}/form/${formId}?theme=${selectedTheme}`}
                    readOnly
                    className="flex-1 px-3 py-2 text-sm bg-white border border-gray-300 rounded"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(`${window.location.origin}/form/${formId}?theme=${selectedTheme}`)}
                  >
                    Copy
                  </Button>
                </div>
              </div>

              {/* Embed Code */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <h5 className="text-sm font-semibold text-gray-700 mb-2">Embed on your website</h5>
                <div className="space-y-3">
                  {/* Iframe Embed */}
                  <div>
                    <Label className="text-xs font-medium text-gray-600">Iframe Embed</Label>
                    <div className="flex gap-2 mt-1">
                      <textarea
                        value={`<iframe src="${window.location.origin}/form/${formId}?theme=${selectedTheme}&embed=true" width="100%" height="600" frameborder="0" style="border: 1px solid #e5e7eb; border-radius: 8px;"></iframe>`}
                        readOnly
                        className="flex-1 px-3 py-2 text-xs bg-white border border-gray-300 rounded font-mono resize-none"
                        rows={3}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigator.clipboard.writeText(`<iframe src="${window.location.origin}/form/${formId}?theme=${selectedTheme}&embed=true" width="100%" height="600" frameborder="0" style="border: 1px solid #e5e7eb; border-radius: 8px;"></iframe>`)}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>

                  {/* JavaScript Widget */}
                  <div>
                    <Label className="text-xs font-medium text-gray-600">JavaScript Widget</Label>
                    <div className="flex gap-2 mt-1">
                      <textarea
                        value={`<div id="formflow-${formId}"></div>
<script>
(function() {
  var script = document.createElement('script');
  script.src = '${window.location.origin}/embed.js';
  script.onload = function() {
    FormFlow.embed('${formId}', {
      container: '#formflow-${formId}',
      theme: '${selectedTheme}',
      height: '600px'
    });
  };
  document.head.appendChild(script);
})();
</script>`}
                        readOnly
                        className="flex-1 px-3 py-2 text-xs bg-white border border-gray-300 rounded font-mono resize-none"
                        rows={6}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigator.clipboard.writeText(`<div id="formflow-${formId}"></div>\n<script>\n(function() {\n  var script = document.createElement('script');\n  script.src = '${window.location.origin}/embed.js';\n  script.onload = function() {\n    FormFlow.embed('${formId}', {\n      container: '#formflow-${formId}',\n      theme: '${selectedTheme}',\n      height: '600px'\n    });\n  };\n  document.head.appendChild(script);\n})();\n</script>`)}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                </div>
                
                <div className="mt-3 text-xs text-gray-500">
                  <p><strong>Iframe:</strong> Simple embed, works on any website</p>
                  <p><strong>JavaScript:</strong> More customizable, responsive design</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
