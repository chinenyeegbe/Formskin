import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { apiRequest } from "@/lib/queryClient";
import { themeColors } from "@/lib/theme-colors";

export default function FormCustomization() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const [selectedTheme, setSelectedTheme] = useState("indigo");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const updateThemeMutation = useMutation({
    mutationFn: async (theme: string) => {
      const response = await apiRequest("PATCH", `/api/forms/${formId}/theme`, { theme });
      return response.json();
    },
    onSuccess: () => {
      navigate(`/form/${formId}`);
    }
  });

  const handleThemeSelect = (theme: string) => {
    setSelectedTheme(theme);
  };

  const handleStartForm = () => {
    updateThemeMutation.mutate(selectedTheme);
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

  if (!data?.form) {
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

  const { form } = data;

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
                      ringColor: selectedTheme === theme.name ? theme.color : 'transparent'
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
                className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                onClick={handleStartForm}
                disabled={updateThemeMutation.isPending}
              >
                Start Form →
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
