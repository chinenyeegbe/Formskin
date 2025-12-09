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
  onNext: () => void;
  onPrevious: () => void;
  canGoBack: boolean;
  isLastQuestion: boolean;
}

export function FormQuestion({
  question,
  value,
  onChange,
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
      const isEmpty = !value ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0);

      if (isEmpty) {
        setValidationError('This question is required. Please provide an answer before continuing.');
        return;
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
          <div className="p-8 bg-blue-50 border border-blue-100 rounded-xl shadow-sm">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                Secure File Upload Required
              </h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                For your security, file uploads must be handled directly by Google's encrypted storage. This ensures your data remains protected and private.
              </p>
              {question.fieldName && (
                <a
                  href={`https://docs.google.com/forms/d/e/${question.fieldName}/viewform`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm hover:shadow-md"
                >
                  Open Secure Upload Window
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              )}
            </div>
          </div>
        );

      case 'multiple_choice_grid':
      case 'checkbox_grid':
        // If we have gridColumns, we can render the native grid
        if (question.gridColumns && question.gridColumns.length > 0) {
          return (
            <div className="space-y-8 w-full">
              {/* Desktop View: Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="p-4 border-b-2 border-gray-100 w-1/3"></th>
                      {question.gridColumns.map((col) => (
                        <th key={col.value} className="p-4 border-b-2 border-gray-100 text-center font-medium text-gray-600">
                          {col.text}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {question.options?.map((row: any, idx: number) => {
                      // Row value is usually an array for checkboxes or string for radio
                      // But here 'value' is the overall answer object for the question
                      // Wait, for grids, the 'value' passed to this component is an object/array of answers?
                      // The current architecture passes 'value' as string | string[].
                      // For Grids, we need to handle row-specific answers.
                      // The parent component manages state. If value is flat, we need a way to store per-row answers.
                      // Usually Fyll (and Typeform) handles Grids as a single question screen.
                      // So 'value' should be an Object: { [rowValue]: colValue }.
                      // But the `value` prop is strict. 
                      // Let's assume for now we might need to JSON.stringify/parse the value if the prop is rigid, 
                      // or use a convention. 
                      // Actually, for multiple_choice_grid, we can use a prefix convention: "rowValue:colValue".
                      // The 'onChange' handler receives `string | string[]`.
                      // Let's parse the current value into a map.

                      let currentAnswers: Record<string, string[]> = {};
                      // We'll store as { rowVal: [colVal1, colVal2] } (for checkbox) or { rowVal: [colVal] } (radio)

                      if (Array.isArray(value)) {
                        value.forEach(v => {
                          const [r, c] = v.split(':::'); // Use a separator
                          if (r && c) {
                            currentAnswers[r] = currentAnswers[r] || [];
                            currentAnswers[r].push(c);
                          }
                        });
                      }

                      return (
                        <tr key={row.value} className={idx % 2 === 0 ? 'bg-gray-50/50' : ''}>
                          <td className="p-4 font-medium text-gray-700">{row.text}</td>
                          {question.gridColumns?.map((col) => {
                            const isChecked = currentAnswers[row.value]?.includes(col.value);
                            return (
                              <td key={`${row.value}-${col.value}`} className="p-4 text-center">
                                <div className="flex justify-center">
                                  {question.type === 'multiple_choice_grid' ? (
                                    <div
                                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-all ${isChecked ? 'border-primary bg-primary' : 'border-gray-300 hover:border-gray-400'}`}
                                      onClick={() => {
                                        // Radio logic: clear other cols for this row, set this one
                                        const newAnswers = isChecked ? [] : [`${row.value}:::${col.value}`]; // Toggle off? No, usually radio is always on.
                                        // Filter out any existing answer for THIS row
                                        const otherRows = (Array.isArray(value) ? value : []).filter(v => !v.startsWith(`${row.value}:::`));
                                        onChange([...otherRows, `${row.value}:::${col.value}`]);
                                      }}
                                    >
                                      {isChecked && <div className="w-2 h-2 bg-white rounded-full m-1.5" />}
                                    </div>
                                  ) : (
                                    <Checkbox
                                      checked={isChecked}
                                      onCheckedChange={(checked) => {
                                        // Checkbox logic: toggle this col for this row
                                        const entry = `${row.value}:::${col.value}`;
                                        const current = Array.isArray(value) ? value : [];
                                        if (checked) {
                                          onChange([...current, entry]);
                                        } else {
                                          onChange(current.filter(v => v !== entry));
                                        }
                                      }}
                                    />
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile View: Cards */}
              <div className="md:hidden space-y-6">
                {question.options?.map((row: any) => (
                  <div key={row.value} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <h4 className="font-medium text-gray-900 mb-3">{row.text}</h4>
                    <div className="space-y-2">
                      {question.gridColumns?.map((col) => {
                        // Logic reuse (we should refactor this if state gets complex, but okay for now)
                        let currentAnswers: Record<string, string[]> = {};
                        if (Array.isArray(value)) {
                          value.forEach(v => {
                            const [r, c] = v.split(':::');
                            if (r && c) {
                              currentAnswers[r] = currentAnswers[r] || [];
                              currentAnswers[r].push(c);
                            }
                          });
                        }
                        const isChecked = currentAnswers[row.value]?.includes(col.value);

                        return (
                          <div
                            key={`${row.value}-${col.value}`}
                            className={`flex items-center p-3 rounded-lg border cursor-pointer transition-colors ${isChecked ? 'border-primary bg-primary/5' : 'border-gray-200 bg-white'}`}
                            onClick={() => {
                              if (question.type === 'multiple_choice_grid') {
                                const otherRows = (Array.isArray(value) ? value : []).filter(v => !v.startsWith(`${row.value}:::`));
                                onChange([...otherRows, `${row.value}:::${col.value}`]);
                              } else {
                                const entry = `${row.value}:::${col.value}`;
                                const current = Array.isArray(value) ? value : [];
                                if (!isChecked) onChange([...current, entry]); // Toggle
                                else onChange(current.filter(v => v !== entry));
                              }
                            }}
                          >
                            {question.type === 'multiple_choice_grid' ? (
                              <div className={`w-5 h-5 rounded-full border-2 mr-3 flex-shrink-0 ${isChecked ? 'border-primary bg-primary' : 'border-gray-300'}`}>
                                {isChecked && <div className="w-1.5 h-1.5 bg-white rounded-full m-1" />}
                              </div>
                            ) : (
                              <Checkbox checked={isChecked} className="mr-3" />
                            )}
                            <span className="text-sm font-medium text-gray-700">{col.text}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <div className="p-6 bg-yellow-50 border-2 border-yellow-200 rounded-lg">
            <div className="text-center">
              <div className="text-4xl mb-4">📊</div>
              <div className="text-lg font-medium text-yellow-800 mb-2">
                Grid Question Type
              </div>
              <div className="text-yellow-700 mb-4">
                Grid questions ({question.type.replace('_', ' ')}) are not supported in the one-question-at-a-time interface.
                Please complete this on the original Google Form.
              </div>
              {question.fieldName && (
                <a
                  href={`https://docs.google.com/forms/d/e/${question.fieldName}/viewform`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block px-6 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors"
                >
                  Complete on Google Forms →
                </a>
              )}
            </div>
          </div>
        );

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
            {question.text}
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
