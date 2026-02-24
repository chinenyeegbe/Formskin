import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import type { Question } from "@shared/schema";

// Helper function to format time for display
const formatTime = (timeString: string): string => {
  if (!timeString) return '';
  const [hours, minutes] = timeString.split(':');
  const hour12 = parseInt(hours) % 12 || 12;
  const ampm = parseInt(hours) >= 12 ? 'PM' : 'AM';
  return `${hour12}:${minutes} ${ampm}`;
};

interface FormQuestionProps {
  question: Question;
  value: string | string[];
  onChange: (value: string | string[]) => void;
  onGridChange?: (rowEntryId: string, value: string) => void;
  gridValues?: Record<string, any>;
  onNext: () => void;
  onPrevious: () => void;
  canGoBack: boolean;
  isLastQuestion: boolean;
}

export function FormQuestion({
  question,
  value,
  onChange,
  onGridChange,
  gridValues,
  onNext,
  onPrevious,
  canGoBack,
  isLastQuestion
}: FormQuestionProps) {
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleNext = () => {
    // Clear previous validation error
    setValidationError(null);

    // Validate if question is required
    if (question.required) {
      if (question.type === 'grid' || question.type === 'multiple_choice_grid') {
        // For grids, "required" means all rows must have an answer
        const allRowsAnswered = question.options?.every((row: any) => {
          const entryId = row.goToSection;
          return gridValues && gridValues[entryId];
        });
        if (!allRowsAnswered) {
          setValidationError('This question requires one response per row.');
          return;
        }
      } else {
        const isEmpty = !value ||
          (typeof value === 'string' && value.trim() === '') ||
          (Array.isArray(value) && value.length === 0);

        if (isEmpty) {
          setValidationError('This question is required. Please provide an answer before continuing.');
          return;
        }
      }
    }

    // Call the original onNext function
    onNext();
  };

  const handleCheckboxChange = (optionValue: string, checked: boolean) => {
    const currentValues = Array.isArray(value) ? value : [];
    if (checked) {
      onChange([...currentValues, optionValue]);
    } else {
      onChange(currentValues.filter(v => v !== optionValue));
    }
  };

  const renderInput = () => {
    switch (question.type) {
      case 'short_answer':
        return (
          <Input
            type="text"
            placeholder="Type your answer here..."
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            className="text-xl py-6 border-0 border-b-2 border-gray-200 focus:border-primary rounded-none bg-transparent"
          />
        );

      case 'paragraph':
        return (
          <Textarea
            placeholder="Type your detailed response here..."
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            rows={6}
            className="text-lg py-4 border-0 border-b-2 border-gray-200 focus:border-primary rounded-none bg-transparent resize-none"
          />
        );

      case 'multiple_choice':
        return (
          <RadioGroup
            value={typeof value === 'string' ? value : ''}
            onValueChange={onChange}
            className="space-y-3"
          >
            {question.options?.map((option: any) => (
              <div key={option.value} className="flex items-center p-4 border-2 border-gray-200 rounded-xl hover:border-primary hover:bg-indigo-50 transition-all cursor-pointer">
                <RadioGroupItem value={option.value} id={option.value} className="mr-4" />
                <Label htmlFor={option.value} className="text-lg text-gray-700 cursor-pointer flex-1">
                  {option.text}
                </Label>
              </div>
            ))}
          </RadioGroup>
        );

      case 'checkboxes':
        const currentValues = Array.isArray(value) ? value : [];
        return (
          <div className="space-y-3">
            {question.options?.map((option: any) => (
              <div key={option.value} className="flex items-center p-4 border-2 border-gray-200 rounded-xl hover:border-primary hover:bg-indigo-50 transition-all">
                <Checkbox
                  id={option.value}
                  checked={currentValues.includes(option.value)}
                  onCheckedChange={(checked) => handleCheckboxChange(option.value, checked as boolean)}
                  className="mr-4"
                />
                <Label htmlFor={option.value} className="text-lg text-gray-700 cursor-pointer flex-1">
                  {option.text}
                </Label>
              </div>
            ))}
          </div>
        );

      case 'dropdown':
        return (
          <Select value={typeof value === 'string' ? value : ''} onValueChange={onChange}>
            <SelectTrigger className="text-lg py-6 border-0 border-b-2 border-gray-200 focus:border-primary rounded-none bg-transparent">
              <SelectValue placeholder="Choose an option..." />
            </SelectTrigger>
            <SelectContent>
              {question.options?.map((option: any) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.text}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'date':
        return (
          <div className="space-y-2">
            <Input
              type="date"
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => onChange(e.target.value)}
              className="text-xl py-6 border-2 border-gray-300 focus:border-primary rounded-lg bg-white transition-all duration-200 hover:border-gray-400"
              placeholder="Select a date"
            />
            <div className="text-sm text-gray-500 text-center">
              {value ? `Selected: ${new Date(value as string).toLocaleDateString()}` : 'Choose a date from the calendar'}
            </div>
          </div>
        );

      case 'time':
        return (
          <div className="space-y-2">
            <Input
              type="time"
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => onChange(e.target.value)}
              className="text-xl py-6 border-2 border-gray-300 focus:border-primary rounded-lg bg-white transition-all duration-200 hover:border-gray-400"
              placeholder="Select a time"
            />
            <div className="text-sm text-gray-500 text-center">
              {value ? `Selected: ${formatTime(value as string)}` : 'Choose a time from the picker'}
            </div>
          </div>
        );

      case 'linear_scale':
        const scaleOptions = question.options?.filter((opt: any) => opt.value !== 'scale_labels') || [];
        const scaleLabelsOption = question.options?.find((opt: any) => opt.value === 'scale_labels');
        const [startLabel, endLabel] = scaleLabelsOption?.text.split(' ... ') || ['', ''];

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3 justify-center max-w-md mx-auto">
              {scaleOptions.map((option: any) => (
                <button
                  key={`${question.id}-${option.value}`}
                  type="button"
                  onClick={() => onChange(option.value)}
                  className={`w-12 h-12 rounded-full border-2 transition-all duration-200 flex items-center justify-center text-lg font-semibold ${value === option.value
                    ? 'border-primary bg-primary text-white shadow-lg transform scale-110'
                    : 'border-gray-300 bg-white text-gray-600 hover:border-primary hover:bg-primary/10'
                    }`}
                >
                  {option.text}
                </button>
              ))}
            </div>

            {(startLabel || endLabel) && (
              <div className="flex justify-between text-sm text-gray-600 px-4 max-w-md mx-auto">
                <span className="text-center">{startLabel}</span>
                <span className="text-center">{endLabel}</span>
              </div>
            )}
          </div>
        );

      case 'rating':
        return (
          <div className="space-y-4">
            <div className="flex gap-2 justify-center">
              {question.options?.map((option: any) => (
                <button
                  key={`${question.id}-${option.value}`}
                  type="button"
                  onClick={() => onChange(option.value)}
                  className={`text-3xl transition-all duration-200 ${value === option.value
                    ? 'text-yellow-400 transform scale-125'
                    : 'text-gray-300 hover:text-yellow-300'
                    }`}
                >
                  ⭐
                </button>
              ))}
            </div>
            <div className="text-center text-sm text-gray-500">
              {value ? `${value} star${parseInt(value as string) !== 1 ? 's' : ''}` : 'Tap to rate'}
            </div>
          </div>
        );

      case 'file_upload':
        return (
          <div className="p-6 bg-blue-50 border-2 border-blue-200 rounded-lg">
            <div className="text-center">
              <div className="text-4xl mb-4">📎</div>
              <div className="text-lg font-medium text-blue-800 mb-2">
                File Upload Question
              </div>
              <div className="text-blue-700 mb-4">
                File uploads require a Google account and must be completed on the original Google Form.
              </div>
              {question.fieldName && (
                <a
                  href={`https://docs.google.com/forms/d/e/${question.fieldName}/viewform`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Complete on Google Forms →
                </a>
              )}
            </div>
          </div>
        );

      case 'grid':
      case 'multiple_choice_grid':
        if (!question.options || !question.options[0]?.gridColumns) return null;
        return (
          <div className="space-y-6 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[500px]">
              <thead>
                <tr>
                  <th className="p-3 border-b-2 border-gray-200 w-1/3"></th>
                  {question.options[0].gridColumns.map((col: string, i: number) => (
                    <th key={i} className="p-3 border-b-2 border-gray-200 text-center font-medium text-gray-700">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {question.options.map((row: any, i: number) => {
                  const entryIdWithPrefix = row.goToSection; // Used as entry ID for grid rows
                  const selectedValue = gridValues ? gridValues[entryIdWithPrefix] : undefined;

                  return (
                    <tr key={i} className="hover:bg-indigo-50/50 transition-colors">
                      <td className="p-4 border-b border-gray-100 font-medium text-gray-800">
                        {row.text}
                      </td>
                      {row.gridColumns.map((col: string, j: number) => (
                        <td key={j} className="p-4 border-b border-gray-100 text-center">
                          <RadioGroup
                            value={selectedValue === col ? col : ''}
                            onValueChange={(val) => onGridChange?.(entryIdWithPrefix, val)}
                            className="flex justify-center"
                          >
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value={col} id={`${entryIdWithPrefix}-${j}`} />
                            </div>
                          </RadioGroup>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

      case 'checkbox_grid':

      default:
        return (
          <Input
            type="text"
            placeholder="Type your answer here..."
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value)}
            className="text-xl py-6 border-0 border-b-2 border-gray-200 focus:border-primary rounded-none bg-transparent"
          />
        );
    }
  };

  return (
    <Card className="shadow-xl border border-gray-200">
      <CardContent className="p-8 md:p-12">
        <div className="mb-8">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4 leading-tight">
            {(question as any).text || (question as any).title}
          </h2>
          {question.description && (
            <p className="text-gray-600 text-lg">
              {question.description}
            </p>
          )}

          {/* Debug info to show question type distinction */}
          <div className="mt-2 text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded">
            Type: {question.type}
            {question.type === 'multiple_choice' && ' (single selection)'}
            {question.type === 'checkboxes' && ' (multiple selection)'}
            {question.options && ` • ${question.options.length} options`}
          </div>
        </div>

        <div className="mb-8">
          {renderInput()}

          {/* Validation Error */}
          {validationError && (
            <Alert variant="destructive" className="mt-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-500">
            {question.required ? (
              <>
                <span className="text-red-500 mr-1">*</span>
                Required
              </>
            ) : (
              <>
                ℹ️ Optional
              </>
            )}
          </div>
          <div className="flex space-x-3">
            {canGoBack && (
              <Button
                variant="outline"
                onClick={onPrevious}
              >
                Previous
              </Button>
            )}
            <Button
              className="bg-primary hover:bg-primary-dark text-white font-medium transition-colors"
              onClick={handleNext}
            >
              {isLastQuestion ? (
                <>
                  Submit ✈️
                </>
              ) : (
                <>
                  Next →
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
