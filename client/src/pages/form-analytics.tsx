import { useQuery } from '@tanstack/react-query';
import { useParams, useLocation } from "wouter";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, RefreshCw, TrendingDown, Users, Clock, Lock } from 'lucide-react';
import type { Form, Question, AnalyticsEvent } from '@shared/schema';

export default function FormAnalytics() {
    const { formId } = useParams();
    const [, navigate] = useLocation();

    const { data: formData, isLoading: isFormLoading, error: formError } = useQuery<{ success: boolean; data: { form: Form; questions: Question[] } }>({
        queryKey: ["/api/forms", formId],
        enabled: !!formId,
    });

    const { data: analyticsEvents, isLoading: isAnalyticsLoading, error: analyticsError } = useQuery<{ success: boolean; data: AnalyticsEvent[] }>({
        queryKey: [`/api/forms/${formId}/analytics`],
        enabled: !!formId,
    });

    const { data: limitData } = useQuery<{ tier: string; isPremium: boolean }>({
        queryKey: ['/api/forms/limit'],
    });

    if (isFormLoading || isAnalyticsLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (formError || analyticsError) {
        return <div className="p-8 text-center">Failed to load analytics</div>;
    }

    if (!formData || !formData.data?.form) {
        return <div className="p-8 text-center">Form not found</div>;
    }

    const { form, questions } = formData.data;
    const events = analyticsEvents?.data || [];
    const isFreeTier = limitData?.tier === 'free' || !limitData?.isPremium;

    // Process Analytics Data
    // Group by Session ID
    const sessions: Record<string, { maxStep: number; reachedSubmit: boolean; startTime: number; endTime: number }> = {};

    events.forEach(e => {
        const timestamp = new Date(e.timestamp || 0).getTime();
        
        if (!sessions[e.sessionId]) {
            sessions[e.sessionId] = { 
                maxStep: -1, 
                reachedSubmit: false, 
                startTime: timestamp, 
                endTime: timestamp 
            };
        } else {
            sessions[e.sessionId].startTime = Math.min(sessions[e.sessionId].startTime, timestamp);
            sessions[e.sessionId].endTime = Math.max(sessions[e.sessionId].endTime, timestamp);
        }

        if (e.eventType === 'view_question' && e.stepIndex !== undefined) {
            sessions[e.sessionId].maxStep = Math.max(sessions[e.sessionId].maxStep, e.stepIndex);
        }

        if (e.eventType === 'submit') {
            sessions[e.sessionId].reachedSubmit = true;
        }
    });

    const totalSessions = Object.keys(sessions).length;
    const totalSubmissions = Object.values(sessions).filter(s => s.reachedSubmit).length;
    const completionRate = totalSessions > 0 ? ((totalSubmissions / totalSessions) * 100).toFixed(1) : "0";

    // Calculate Average Time to Complete
    const completedSessions = Object.values(sessions).filter(s => s.reachedSubmit);
    let avgTimeSeconds = 0;
    if (completedSessions.length > 0) {
        const totalTime = completedSessions.reduce((acc, s) => acc + (s.endTime - s.startTime), 0);
        avgTimeSeconds = Math.round((totalTime / completedSessions.length) / 1000);
    }

    const formatTime = (seconds: number) => {
        if (seconds < 60) return `${seconds}s`;
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}m ${secs}s`;
    };

    // Calculate Drop-off by Step
    const stepCounts = new Array(questions.length).fill(0);
    Object.values(sessions).forEach(s => {
        // Increment count for every step up to maxStep
        for (let i = 0; i <= s.maxStep && i < questions.length; i++) {
            stepCounts[i]++;
        }
    });

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-6xl mx-auto">
                <div className="mb-8 flex items-center justify-between animate-fade-in-up">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold text-foreground">{form.title} Analytics</h1>
                            <p className="text-muted-foreground">Track drop-off and completion rates</p>
                        </div>
                    </div>
                    <Button variant="outline">
                        <RefreshCw className="w-4 h-4 mr-2" /> Refresh
                    </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                    <Card className="p-6 hover-lift animate-fade-in-up">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-100 text-blue-600 rounded-full">
                                <Users className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm text-muted-foreground">Total Sessions</p>
                                <h3 className="text-2xl font-bold">{totalSessions}</h3>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 hover-lift animate-fade-in-up anim-delay-75">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-green-100 text-green-600 rounded-full">
                                <TrendingDown className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm text-muted-foreground">Completion Rate</p>
                                <h3 className="text-2xl font-bold">{completionRate}%</h3>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 hover-lift animate-fade-in-up anim-delay-100">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-accent text-primary rounded-full">
                                <TrendingDown className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm text-muted-foreground">Total Submissions</p>
                                <h3 className="text-2xl font-bold">{totalSubmissions}</h3>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-6 relative overflow-hidden hover-lift animate-fade-in-up anim-delay-150">
                        {isFreeTier && (
                            <div className="absolute inset-0 bg-card/80 backdrop-blur-sm flex items-center justify-center z-10">
                                <Lock className="w-6 h-6 text-muted-foreground" />
                            </div>
                        )}
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-orange-100 text-orange-600 rounded-full">
                                <Clock className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm text-muted-foreground">Avg. Time</p>
                                <h3 className="text-2xl font-bold">{formatTime(avgTimeSeconds)}</h3>
                            </div>
                        </div>
                    </Card>
                </div>

                <Card className="p-8 relative overflow-hidden">
                    {isFreeTier && (
                        <div className="absolute inset-0 bg-card/60 backdrop-blur-sm flex flex-col items-center justify-center z-10">
                            <Lock className="w-12 h-12 text-muted-foreground mb-4" />
                            <h3 className="text-xl font-semibold mb-2">Advanced Analytics Locked</h3>
                            <p className="text-muted-foreground mb-6">Upgrade to Starter to see detailed funnel analysis and drop-off rates.</p>
                            <Button onClick={() => navigate('/pricing')}>Upgrade Plan</Button>
                        </div>
                    )}
                    
                    <h2 className="text-xl font-semibold mb-6">Funnel Analysis</h2>

                    <div className="space-y-6">
                        {questions.map((q, idx) => {
                            const viewers = stepCounts[idx] || 0;
                            // Previous step viewers (or total sessions for first step)
                            const prevViewers = idx === 0 ? totalSessions : (stepCounts[idx - 1] || 0);
                            const dropOffRate = prevViewers > 0 ? ((prevViewers - viewers) / prevViewers * 100).toFixed(1) : "0";

                            // Percentage of TOTAL starters who reached this step
                            const relativePercentage = totalSessions > 0 ? (viewers / totalSessions) * 100 : 0;

                            return (
                                <div key={q.id} className="relative">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-4">
                                            <span className="w-8 h-8 flex items-center justify-center bg-muted rounded-full font-bold text-muted-foreground text-sm">
                                                {idx + 1}
                                            </span>
                                            <div>
                                                <p className="font-medium text-foreground">{q.text || "Untitled Question"}</p>
                                                <p className="text-xs text-muted-foreground">{q.type}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="block font-bold text-lg">{viewers}</span>
                                            <span className="text-xs text-muted-foreground">viewers</span>
                                        </div>
                                    </div>

                                    <div className="h-4 bg-muted rounded-full overflow-hidden mb-2">
                                        <div
                                            className="h-full bg-primary rounded-full transition-all duration-500"
                                            style={{ width: `${relativePercentage}%` }}
                                        ></div>
                                    </div>

                                    {idx > 0 && (
                                        <div className="flex justify-end text-xs text-red-500 font-medium">
                                            {dropOffRate}% drop-off from previous step
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Completion Step */}
                        <div className="relative pt-4 border-t border-dashed">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-4">
                                    <span className="w-8 h-8 flex items-center justify-center bg-green-100 text-green-600 rounded-full font-bold text-sm">
                                        ✓
                                    </span>
                                    <p className="font-medium text-foreground">Completed</p>
                                </div>
                                <div className="text-right">
                                    <span className="block font-bold text-lg">{totalSubmissions}</span>
                                </div>
                            </div>
                            <div className="h-4 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-green-500 rounded-full transition-all duration-500"
                                    style={{ width: `${totalSessions > 0 ? (totalSubmissions / totalSessions) * 100 : 0}%` }}
                                ></div>
                            </div>
                        </div>

                    </div>
                </Card>
            </div>
        </div>
    );
}
