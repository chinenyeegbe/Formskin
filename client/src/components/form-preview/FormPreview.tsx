import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { FormQuestion } from '@/components/form-question'
import type { Form, Question } from '@shared/schema'

interface FormPreviewProps {
  form: Form
  questions: Question[]
  theme: string
  currentQuestionIndex: number
  onQuestionClick: (index: number) => void
}

export function FormPreview({ form, questions, theme, currentQuestionIndex, onQuestionClick }: FormPreviewProps) {
  const [showActualPreview] = useState(true)
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  
  const progress = questions.length > 0 ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0
  const currentQuestion = questions[currentQuestionIndex]
  
  const handleAnswerChange = (fieldName: string, value: string | string[]) => {
    setAnswers(prev => ({ ...prev, [fieldName]: value }))
  }

  const getQuestionTypeIcon = (type: string) => {
    switch (type) {
      case 'short_answer': return '📝'
      case 'paragraph': return '📄'
      case 'multiple_choice': return '⚪'
      case 'checkboxes': return '☑️'
      case 'dropdown': return '🔽'
      case 'linear_scale': return '📊'
      case 'rating': return '⭐'
      case 'date': return '📅'
      case 'time': return '🕐'
      case 'file_upload': return '📎'
      default: return '❓'
    }
  }

  return (
    <Card className="h-full">
      <CardContent className="p-6">
        {/* Form Header */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">{form.title}</h3>
          {form.description && (
            <p className="text-sm text-gray-600 mb-4">{form.description}</p>
          )}
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span>{questions.length} questions</span>
            <Badge variant="outline" className="capitalize">
              {theme}
            </Badge>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-xs text-gray-500 mb-2">
            <span>Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Actual Interactive Form Preview */}
        {showActualPreview && currentQuestion ? (
          <div className="border rounded-lg bg-gradient-to-br from-indigo-50 via-white to-purple-50 min-h-[500px] overflow-hidden">
            <div className="h-full flex flex-col">
              {/* Preview Progress Bar */}
              <div className="p-4 border-b bg-white/80">
                <div className="flex justify-between text-xs text-gray-600 mb-2">
                  <span>Question {currentQuestionIndex + 1} of {questions.length}</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="h-1" />
              </div>
              
              {/* Interactive Form Content */}
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="w-full max-w-md">
                  <FormQuestion
                    question={currentQuestion}
                    value={answers[currentQuestion.fieldName] || (currentQuestion.type === 'checkboxes' ? [] : '')}
                    onChange={(value) => handleAnswerChange(currentQuestion.fieldName, value)}
                    onNext={() => {
                      if (currentQuestionIndex < questions.length - 1) {
                        onQuestionClick(currentQuestionIndex + 1)
                      }
                    }}
                    onPrevious={() => {
                      if (currentQuestionIndex > 0) {
                        onQuestionClick(currentQuestionIndex - 1)
                      }
                    }}
                    canGoBack={currentQuestionIndex > 0}
                    isLastQuestion={currentQuestionIndex === questions.length - 1}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Questions List Fallback */
          <div className="space-y-2 max-h-96 overflow-y-auto">
            <h4 className="text-sm font-medium text-gray-700 mb-3">Questions</h4>
            {questions.map((question, index) => (
              <div
                key={question.id}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  index === currentQuestionIndex
                    ? 'bg-blue-50 border-blue-200'
                    : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                }`}
                onClick={() => onQuestionClick(index)}
              >
                <div className="flex items-start gap-3">
                  <span className="text-lg flex-shrink-0">
                    {getQuestionTypeIcon(question.type)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium text-gray-500">
                        Q{index + 1}
                      </span>
                      {question.required && (
                        <span className="text-red-500 text-xs">*</span>
                      )}
                      <Badge variant="secondary" className="text-xs">
                        {question.type.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-900 line-clamp-2">
                      {question.text}
                    </p>
                    {question.options && question.options.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        {question.options.length} options
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {questions.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">📋</div>
            <p className="text-sm">No questions found in this form</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}