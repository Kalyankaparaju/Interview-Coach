"use client";

import { useState, useEffect, useCallback } from "react";
import { predictInterviewRounds } from "@/ai/flows/predict-interview-rounds";
import { evaluateVoiceAnswer } from "@/ai/flows/evaluate-voice-answer";
import { generatePerformanceReport } from "@/ai/flows/generate-performance-report";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mic, Code, BrainCircuit, FileClock, ArrowLeft } from "lucide-react";
import { Progress } from "@/components/ui/progress";

type Step = "CONFIG" | "ROUNDS" | "SIMULATION" | "REPORT";
type RoundType = "Coding" | "Technical" | "HR" | "Behavioral" | "Leadership Principles" | string;

const MOCK_QUESTIONS: Record<RoundType, { type: 'code' | 'theoretical'; content: string; language?: string }> = {
  Coding: { type: 'code', content: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.', language: 'JavaScript' },
  Technical: { type: 'theoretical', content: 'Explain the difference between SQL and NoSQL databases. Provide examples of when you would use each.' },
  HR: { type: 'theoretical', content: 'Why are you interested in this role and our company?' },
  Behavioral: { type: 'theoretical', content: 'Describe a time you had to work with a difficult team member. How did you handle the situation?' },
  "Leadership Principles": { type: 'theoretical', content: 'Tell me about a time you took ownership of a project that was failing.' },
};


const Timer = ({ onTimeUp }: { onTimeUp: () => void }) => {
    const interviewDuration = 30 * 60; // 30 minutes in seconds
    const [timeLeft, setTimeLeft] = useState(interviewDuration);

    useEffect(() => {
        if (timeLeft <= 0) {
            onTimeUp();
            return;
        }
        const intervalId = setInterval(() => {
            setTimeLeft(timeLeft - 1);
        }, 1000);
        return () => clearInterval(intervalId);
    }, [timeLeft, onTimeUp]);

    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const progress = (timeLeft / interviewDuration) * 100;

    return (
        <Card>
            <CardContent className="p-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <FileClock className="size-5" />
                        <span className="font-medium">Time Remaining</span>
                    </div>
                    <span className="text-xl font-bold font-mono tabular-nums">
                        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                    </span>
                </div>
                <Progress value={progress} className="mt-2 h-2" />
            </CardContent>
        </Card>
    );
};


export default function InterviewPrepPage() {
  const [step, setStep] = useState<Step>("CONFIG");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [rounds, setRounds] = useState<string[]>([]);
  const [currentRound, setCurrentRound] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [finalReport, setFinalReport] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const { toast } = useToast();

  const handlePredictRounds = async () => {
    if (!company || !role) {
      toast({ title: "Please enter company and role.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const { rounds: predictedRounds } = await predictInterviewRounds({ company, role });
      setRounds(predictedRounds);
      setStep("ROUNDS");
    } catch (e) {
      toast({ title: "Failed to predict rounds.", variant: "destructive" });
    }
    setIsLoading(false);
  };
  
  const handleStartSimulation = (round: string) => {
    setCurrentRound(round);
    setStep("SIMULATION");
  };

  const handleTimeUp = useCallback(() => {
    toast({ title: "Time's up!", description: "The interview round has ended." });
    if(step === 'SIMULATION') {
      handleGenerateReport();
    }
  }, [step]);
  
  const handleAnswerSubmit = async (answer: string) => {
      if(!currentRound) return;
      setIsLoading(true);
      try {
          const question = MOCK_QUESTIONS[currentRound]?.content || "No question found for this round.";
          const result = await evaluateVoiceAnswer({ question, answer });
          setSimulationResult(result);
          toast({ title: "Answer evaluated!", description: `Score: ${result.score}/10` });
      } catch (error) {
          toast({ title: "Evaluation failed.", variant: "destructive" });
      }
      setIsLoading(false);
  }

  const toggleRecording = () => {
    if(isRecording) {
      // Mocking voice evaluation
      handleAnswerSubmit("This is a mock transcript of a user's voice answer, demonstrating confidence and clear communication skills.");
    }
    setIsRecording(!isRecording);
  };

  const handleGenerateReport = async () => {
    setIsLoading(true);
    try {
        const reportData = {
            overallScore: simulationResult?.score * 10 || 75,
            feedback: simulationResult?.feedback || "Good performance, but could be more concise.",
            areasForImprovement: simulationResult?.areasForImprovement || "Focus on providing more structured answers using the STAR method.",
            matchedSkills: "Problem Solving, Communication",
            missingSkills: "System Design",
        };
      const { report } = await generatePerformanceReport(reportData);
      setFinalReport(report);
      setStep("REPORT");
    } catch (e) {
      toast({ title: "Failed to generate report.", variant: "destructive" });
    }
    setIsLoading(false);
  };

  const resetFlow = () => {
    setStep("CONFIG");
    setCompany("");
    setRole("");
    setRounds([]);
    setCurrentRound(null);
    setSimulationResult(null);
    setFinalReport(null);
  }

  const renderContent = () => {
    switch (step) {
      case "CONFIG":
        return (
          <Card className="w-full max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Start Your Preparation</CardTitle>
              <CardDescription>Enter the company and role to predict interview rounds.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="company">Company</Label>
                <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g., Google" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g., Software Engineer" />
              </div>
              <Button onClick={handlePredictRounds} disabled={isLoading} className="w-full">
                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <BrainCircuit className="mr-2"/>} Predict Interview Rounds
              </Button>
            </CardContent>
          </Card>
        );
      case "ROUNDS":
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <Button variant="ghost" size="sm" onClick={() => setStep('CONFIG')} className="mb-2 w-fit p-0 h-auto">
                <ArrowLeft className="mr-2" /> Back
              </Button>
              <CardTitle>Predicted Interview Rounds</CardTitle>
              <CardDescription>Select a round to start your timed 30-minute simulation.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue={rounds[0]} className="w-full">
                <TabsList className="grid w-full grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                  {rounds.map(r => <TabsTrigger key={r} value={r}>{r}</TabsTrigger>)}
                </TabsList>
                {rounds.map(r => (
                  <TabsContent key={r} value={r} className="text-center space-y-4 pt-4">
                    <p className="text-muted-foreground">Ready to start the <span className="font-bold text-foreground">{r}</span> round?</p>
                    <Button onClick={() => handleStartSimulation(r)}>Start Simulation</Button>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        );
      case "SIMULATION":
        const question = MOCK_QUESTIONS[currentRound!] || { type: 'theoretical', content: 'No question available for this round.'};
        return (
          <div className="w-full max-w-4xl mx-auto grid md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{currentRound} Round Simulation</CardTitle>
                  <CardDescription>{question.content}</CardDescription>
                </CardHeader>
                <CardContent>
                  {question.type === 'code' ? (
                    <div className="space-y-4">
                        <Label>Your Code ({question.language})</Label>
                        <Textarea placeholder={`// Your ${question.language} code here`} className="min-h-[300px] font-code bg-muted/50" />
                        <Button onClick={() => handleAnswerSubmit("Mock code submission")} disabled={isLoading}>Submit Code</Button>
                    </div>
                  ) : (
                     <div className="space-y-4">
                        <Textarea placeholder="You can type your answer here, or use voice input below." className="min-h-[150px]" />
                        <div className="flex items-center gap-4">
                            <Button onClick={toggleRecording} className={`w-32 ${isRecording ? 'bg-red-500 hover:bg-red-600' : ''}`}>
                                <Mic className="mr-2" /> {isRecording ? "Stop" : "Record"}
                            </Button>
                            <Button onClick={() => handleAnswerSubmit("Mock text answer")} disabled={isLoading}>Submit Answer</Button>
                        </div>
                     </div>
                  )}
                </CardContent>
              </Card>
              {simulationResult && (
                <Card>
                    <CardHeader>
                        <CardTitle>Instant Feedback</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <Label>Score: {simulationResult.score}/10</Label>
                            <Progress value={simulationResult.score * 10} className="h-2 mt-1" />
                        </div>
                        <div>
                            <Label>Feedback</Label>
                            <p className="text-sm text-muted-foreground">{simulationResult.feedback}</p>
                        </div>
                        <div>
                            <Label>Transcript</Label>
                            <p className="text-sm text-muted-foreground italic">"{simulationResult.transcript}"</p>
                        </div>
                    </CardContent>
                </Card>
              )}
            </div>
            <div className="space-y-4 sticky top-20">
                <Timer onTimeUp={handleTimeUp} />
                <Button onClick={handleGenerateReport} className="w-full" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : null} Finish & Get Report
                </Button>
            </div>
          </div>
        );
      case "REPORT":
        return (
             <Card className="w-full max-w-2xl mx-auto">
                <CardHeader>
                    <Button variant="ghost" size="sm" onClick={resetFlow} className="mb-2 w-fit p-0 h-auto">
                        <ArrowLeft className="mr-2" /> Start New Preparation
                    </Button>
                    <CardTitle>Performance Report</CardTitle>
                    <CardDescription>Here's a summary of your interview performance.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                        {finalReport}
                    </div>
                </CardContent>
             </Card>
        );
    }
  };

  return (
     <div className="flex flex-col gap-6">
       <div>
        <h1 className="text-3xl font-bold tracking-tight">Interview Preparation</h1>
        <p className="text-muted-foreground">
            Simulate your interview and get AI-powered feedback.
        </p>
      </div>
      <div className="flex justify-center items-start pt-4">
        {renderContent()}
      </div>
     </div>
  );
}
