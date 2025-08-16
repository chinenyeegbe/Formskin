import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Copy, Share2, Code2, Eye, Rocket, ExternalLink } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { themeColors } from "@/lib/theme-colors";
import { useTheme } from "@/lib/theme-context";
import { useToast } from "@/hooks/use-toast";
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
  
  // Custom sharing settings
  const [customSlug, setCustomSlug] = useState("");
  
  const { toast } = useToast();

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
    mutationFn: async (updates: { theme: string; introPage?: any; customSlug?: string }) => {
      const response = await apiRequest("PATCH", `/api/forms/${formId}/customize`, updates);
      return response.json();
    },
    onSuccess: () => {
      navigate(`/form/${formId}?theme=${selectedTheme}&mode=preview`);
    }
  });

  const deployFormMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/forms/${formId}/deploy`, {
        customSlug: customSlug || undefined
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Form Deployed!",
        description: "Your form is now live and ready to be shared.",
      });
      // Refresh form data to show deployed status
      window.location.reload();
    }
  });

  const handleThemeSelect = (theme: string) => {
    setSelectedTheme(theme);
    applyTheme(theme); // Apply theme immediately for preview
  };

  const handlePreviewForm = () => {
    const introPage = introEnabled ? {
      enabled: true,
      title: introTitle || undefined,
      description: introDescription || undefined,
      buttonText: introButtonText || "Start Form"
    } : { enabled: false };

    updateFormMutation.mutate({
      theme: selectedTheme,
      introPage,
      customSlug: customSlug || undefined
    });
  };

  const handleDeployForm = () => {
    const introPage = introEnabled ? {
      enabled: true,
      title: introTitle || undefined,
      description: introDescription || undefined,
      buttonText: introButtonText || "Start Form"
    } : { enabled: false };

    // First update the form settings, then deploy
    updateFormMutation.mutate({
      theme: selectedTheme,
      introPage,
      customSlug: customSlug || undefined
    });
    
    setTimeout(() => {
      deployFormMutation.mutate();
    }, 500);
  };

  const generateShareUrls = () => {
    const baseUrl = window.location.origin;
    const formPath = customSlug ? `/f/${customSlug}` : `/form/${formId}`;
    const themeParam = selectedTheme !== 'indigo' ? `?theme=${selectedTheme}` : '';
    
    return {
      direct: `${baseUrl}${formPath}${themeParam}`,
      embed: `${baseUrl}${formPath}${themeParam ? themeParam + '&' : '?'}embed=true`,
      iframe: `<iframe src="${baseUrl}${formPath}${themeParam ? themeParam + '&' : '?'}embed=true" width="100%" height="600" frameborder="0"></iframe>`
    };
  };

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: `${type} copied to clipboard.`,
      });
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Please copy the link manually.",
        variant: "destructive"
      });
    }
  };

  const handleGoBack = () => {
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-gray-600">Loading form data...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const form = data?.form as Form;
  const shareUrls = generateShareUrls();

  return (
    <section className="min-h-screen bg-gray-50 py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-2 mb-4">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
              Customize Your Form
            </h2>
            {form?.status === 'deployed' && (
              <Badge variant="default" className="bg-green-100 text-green-800">
                <Rocket className="w-3 h-3 mr-1" />
                Deployed
              </Badge>
            )}
          </div>
          <p className="text-xl text-gray-600">
            Choose your brand colors, customize settings, and share your form
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Customization Panel */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="design" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="design">Design</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
                <TabsTrigger value="share">Share</TabsTrigger>
              </TabsList>
              
              <TabsContent value="design" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Theme Colors</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {Object.entries(themeColors).map(([name, colors]) => (
                        <button
                          key={name}
                          onClick={() => handleThemeSelect(name)}
                          className={`p-4 rounded-xl border-2 transition-all duration-200 hover:scale-105 ${
                            selectedTheme === name 
                              ? 'border-gray-900 shadow-lg' 
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-center space-x-2 mb-2">
                            <div 
                              className="w-4 h-4 rounded-full"
                              style={{ backgroundColor: (colors as any).primary || colors.color }}
                            />
                            <div 
                              className="w-4 h-4 rounded-full opacity-60"
                              style={{ backgroundColor: (colors as any).secondary || colors.color }}
                            />
                          </div>
                          <span className="text-sm font-medium text-gray-900 capitalize">
                            {name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="settings" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Introduction Page</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-sm text-gray-600">Add a welcome screen before your form questions</p>
                      </div>
                      <Switch
                        checked={introEnabled}
                        onCheckedChange={setIntroEnabled}
                      />
                    </div>
                    
                    {introEnabled && (
                      <div className="space-y-4 mt-4 pt-4 border-t">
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
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Custom URL</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <Label htmlFor="custom-slug" className="text-sm font-medium text-gray-700">
                        Custom URL slug (optional)
                      </Label>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">{window.location.origin}/f/</span>
                        <Input
                          id="custom-slug"
                          value={customSlug}
                          onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                          placeholder="my-awesome-form"
                          className="flex-1"
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        Create a memorable link for your form (letters, numbers, and hyphens only)
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="share" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Share2 className="w-5 h-5" />
                      Share Your Form
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <Label className="text-sm font-medium text-gray-700 mb-2 block">
                        Direct Link
                      </Label>
                      <div className="flex items-center space-x-2">
                        <Input
                          value={shareUrls.direct}
                          readOnly
                          className="flex-1 bg-gray-50"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(shareUrls.direct, "Direct link")}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <Label className="text-sm font-medium text-gray-700 mb-2 block">
                        Embed Code
                      </Label>
                      <div className="flex items-center space-x-2">
                        <Textarea
                          value={shareUrls.iframe}
                          readOnly
                          className="flex-1 bg-gray-50 font-mono text-xs"
                          rows={3}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(shareUrls.iframe, "Embed code")}
                        >
                          <Code2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="pt-4 border-t">
                      <Button
                        className="w-full"
                        variant="outline"
                        onClick={() => window.open(shareUrls.direct, '_blank')}
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Open Form in New Tab
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Preview Panel */}
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1">
                      {form?.title}
                    </h3>
                    {form?.description && (
                      <p className="text-sm text-gray-600 mb-4">
                        {form.description}
                      </p>
                    )}
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-500">Progress</span>
                      <span className="text-xs text-gray-500">
                        1 of {form?.totalQuestions}
                      </span>
                    </div>
                    <Progress value={20} className="mb-3" />
                    <div className="text-sm text-gray-700">
                      Sample question preview...
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t">
                    <Button
                      className="w-full"
                      onClick={handlePreviewForm}
                      disabled={updateFormMutation.isPending}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      {updateFormMutation.isPending ? "Saving..." : "Preview Form"}
                    </Button>

                    {form?.status !== 'deployed' && (
                      <Button
                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                        onClick={handleDeployForm}
                        disabled={deployFormMutation.isPending}
                      >
                        <Rocket className="w-4 h-4 mr-2" />
                        {deployFormMutation.isPending ? "Deploying..." : "Deploy Form"}
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={handleGoBack}
                    >
                      ← Go Back
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}