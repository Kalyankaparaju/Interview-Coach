'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { predictInterviewRounds } from '@/ai/flows/predict-interview-rounds';
import { evaluateVoiceAnswer, type EvaluateVoiceAnswerOutput } from '@/ai/flows/evaluate-voice-answer';
import { generatePerformanceReport } from '@/ai/flows/generate-performance-report';
import { generateInterviewQuestion } from '@/ai/flows/generate-interview-question';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2,
  Mic,
  BrainCircuit,
  FileClock,
  ArrowLeft,
  Send,
  Bot,
  User,
  Star,
  Zap,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

type Step = 'CONFIG' | 'ROUNDS' | 'SIMULATION' | 'REPORT';
type ConversationTurn = {
  by: 'interviewer' | 'candidate';
  content: string;
  evaluation?: EvaluateVoiceAnswerOutput;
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
  const [step, setStep] = useState<Step>('CONFIG');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [rounds, setRounds] = useState<string[]>([]);
  const [currentRound, setCurrentRound] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [finalReport, setFinalReport] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState('');

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [conversation]);

  const handlePredictRounds = async () => {
    if (!company || !role) {
      toast({ title: 'Please enter company and role.', variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    try {
      const { rounds: predictedRounds } = await predictInterviewRounds({ company, role });
      setRounds(predictedRounds);
      setStep('ROUNDS');
    } catch (e) {
      toast({ title: 'Failed to predict rounds.', variant: 'destructive' });
    }
    setIsLoading(false);
  };

  const handleStartSimulation = async (round: string) => {
    setCurrentRound(round);
    setConversation([]);
    setStep('SIMULATION');
    setIsThinking(true);
    try {
      const { question } = await generateInterviewQuestion({ company, role, round });
      setConversation([{ by: 'interviewer', content: question }]);
    } catch (e) {
      toast({ title: 'Failed to start simulation. Please try again.', variant: 'destructive' });
      setStep('ROUNDS');
    }
    setIsThinking(false);
  };

  const handleTimeUp = useCallback(() => {
    toast({ title: "Time's up!", description: 'The interview round has ended.' });
    if (step === 'SIMULATION') {
      handleGenerateReport();
    }
  }, [step]); // handleGenerateReport is not memoized, but this should be fine.

  const handleAnswerSubmit = async () => {
    if (!currentRound || !currentAnswer) return;

    const lastQuestion = conversation.findLast((t) => t.by === 'interviewer')?.content;
    if (!lastQuestion) return;

    const newConversation: ConversationTurn[] = [...conversation, { by: 'candidate', content: currentAnswer }];
    setConversation(newConversation);
    setCurrentAnswer('');
    setIsThinking(true);

    try {
      const evaluationResult = await evaluateVoiceAnswer({ question: lastQuestion, answer: currentAnswer });

      const conversationWithEval = newConversation.map((turn, index) =>
        index === newConversation.length - 1 ? { ...turn, evaluation: evaluationResult } : turn
      );
      setConversation(conversationWithEval);

      const history = conversationWithEval
        .reduce((acc, turn) => {
          if (turn.by === 'interviewer') {
            acc.push({ question: turn.content, answer: '' });
          } else if (turn.by === 'candidate' && acc.length > 0) {
            acc[acc.length - 1].answer = turn.content;
          }
          return acc;
        }, [] as { question: string; answer: string }[])
        .filter((qa) => qa.answer); // Only include question-answer pairs that are complete

      const { question: nextQuestion, isFinalQuestion } = await generateInterviewQuestion({
        company,
        role,
        round: currentRound,
        history,
      });

      setConversation((prev) => [...prev, { by: 'interviewer', content: nextQuestion }]);

      if (isFinalQuestion) {
        toast({ title: 'Final Question', description: 'This is the last question for this round.' });
      }
    } catch (error) {
      toast({
        title: 'An error occurred.',
        description: 'Failed to get next question. Please try again.',
        variant: 'destructive',
      });
    }
    setIsThinking(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      // Mock transcript for demonstration purposes
      setCurrentAnswer(
        "This is a mock transcript of a user's voice answer, demonstrating confidence and clear communication skills."
      );
    }
    setIsRecording(!isRecording);
  };

  const handleGenerateReport = async () => {
    setIsLoading(true);
    try {
      const evaluations = conversation.filter((t) => t.evaluation).map((t) => t.evaluation!);
      const avgScore = evaluations.reduce((sum, e) => sum + e.score, 0) / (evaluations.length || 1);
      const feedback = evaluations.map((e) => e.feedback).join('\n\n');

      const reportData = {
        overallScore: avgScore * 10,
        feedback: feedback || 'No full answers were evaluated.',
        areasForImprovement: 'Review answers and practice conciseness.',
        matchedSkills: 'Problem Solving, Communication', // Placeholder
        missingSkills: 'System Design', // Placeholder
      };

      const { report } = await generatePerformanceReport(reportData);
      setFinalReport(report);
      setStep('REPORT');
    } catch (e) {
      toast({ title: 'Failed to generate report.', variant: 'destructive' });
    }
    setIsLoading(false);
  };

  const resetFlow = () => {
    setStep('CONFIG');
    setCompany('');
    setRole('');
    setRounds([]);
    setCurrentRound(null);
    setConversation([]);
    setFinalReport(null);
  };

  const startFullMockInterview = () => {
    const encodedRounds = encodeURIComponent(rounds.join(','));
    router.push(`/interview-prep/mock?rounds=${encodedRounds}`);
  };

  const renderContent = () => {
    switch (step) {
      case 'CONFIG':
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
                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <BrainCircuit className="mr-2" />} Predict
                Interview Rounds
              </Button>
            </CardContent>
          </Card>
        );
      case 'ROUNDS':
        return (
          <div className="w-full max-w-4xl mx-auto space-y-6">
            <div className="text-center">
              <Button variant="ghost" size="sm" onClick={() => setStep('CONFIG')} className="mb-4">
                <ArrowLeft className="mr-2" /> Back
              </Button>
              <h2 className="text-2xl font-bold">Choose Your Practice Mode</h2>
              <p className="text-muted-foreground">We've predicted the following rounds for a {role} at {company}.</p>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="flex flex-col">
                <CardHeader>
                  <Star className="size-8 text-primary mb-2" />
                  <CardTitle>Full Mock Interview</CardTitle>
                  <CardDescription>
                    Go through all predicted rounds back-to-back with breaks in between, just like the real thing.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-grow">
                  <ul className="space-y-2 text-sm text-muted-foreground list-disc pl-5">
                    {rounds.map((r) => (
                      <li key={r}>{r} Round</li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button onClick={startFullMockInterview} className="w-full">Start Full Mock Interview</Button>
                </CardFooter>
              </Card>
              <Card className="flex flex-col">
                <CardHeader>
                  <Zap className="size-8 text-primary mb-2" />
                  <CardTitle>Practice a Specific Round</CardTitle>
                  <CardDescription>
                    Focus on a single round to rehearse and build confidence. Get immediate feedback.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-grow">
                  <Tabs defaultValue={rounds[0]} className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      {rounds.map((r) => (
                        <TabsTrigger key={r} value={r}>
                          {r}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    {rounds.map((r) => (
                      <TabsContent key={r} value={r} className="text-center space-y-4 pt-4">
                        <p className="text-muted-foreground">
                          Start a 30-min timed simulation for the <span className="font-bold text-foreground">{r}</span> round.
                        </p>
                        <Button onClick={() => handleStartSimulation(r)} disabled={isLoading}>
                          {isLoading ? <Loader2 className="animate-spin mr-2" /> : null} Practice {r} Round
                        </Button>
                      </TabsContent>
                    ))}
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          </div>
        );
      case 'SIMULATION':
        return (
          <div className="w-full max-w-4xl mx-auto grid md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{currentRound} Round Practice</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[450px] w-full pr-4" ref={chatContainerRef}>
                    <div className="space-y-6">
                      {conversation.map((turn, index) => (
                        <div
                          key={index}
                          className={`flex items-start gap-3 ${turn.by === 'candidate' ? 'flex-row-reverse' : ''}`}
                        >
                          <Avatar className="border">
                            <AvatarFallback>{turn.by === 'interviewer' ? <Bot /> : <User />}</AvatarFallback>
                          </Avatar>
                          <div
                            className={`rounded-lg p-3 max-w-[85%] text-sm ${
                              turn.by === 'interviewer'
                                ? 'bg-muted'
                                : 'bg-primary text-primary-foreground'
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{turn.content}</p>
                            {turn.evaluation && (
                              <Card className="mt-3 bg-background/80 text-foreground border-border/50">
                                <CardHeader className="p-2">
                                  <CardTitle className="text-xs">Feedback</CardTitle>
                                </CardHeader>
                                <CardContent className="p-2 pt-0 text-xs space-y-2">
                                  <div>
                                    <Label className="text-xs">Score: {turn.evaluation.score}/10</Label>
                                    <Progress value={turn.evaluation.score * 10} className="h-1 mt-1" />
                                  </div>
                                  <p>
                                    <span className="font-semibold">Critique:</span> {turn.evaluation.feedback}
                                  </p>
                                </CardContent>
                              </Card>
                            )}
                          </div>
                        </div>
                      ))}
                      {isThinking && (
                        <div className="flex items-start gap-3">
                          <Avatar className="border">
                            <AvatarFallback>
                              <Bot />
                            </AvatarFallback>
                          </Avatar>
                          <div className="rounded-lg p-3 bg-muted">
                            <Loader2 className="animate-spin" />
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                  <Separator className="my-4" />
                  <div className="flex items-center gap-2">
                    <Textarea
                      placeholder="Type your answer or use voice..."
                      value={currentAnswer}
                      onChange={(e) => setCurrentAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleAnswerSubmit();
                        }
                      }}
                      disabled={isThinking}
                      className="min-h-0"
                      rows={2}
                    />
                    <Button
                      onClick={toggleRecording}
                      size="icon"
                      variant="outline"
                      className={`shrink-0 ${isRecording ? 'bg-red-500 hover:bg-red-600 text-white' : ''}`}
                    >
                      <Mic />
                    </Button>
                    <Button onClick={handleAnswerSubmit} size="icon" disabled={isThinking || !currentAnswer}>
                      <Send />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="space-y-4 sticky top-20">
              <Timer onTimeUp={handleTimeUp} />
              <Button onClick={() => setStep('ROUNDS')} variant="outline" className="w-full">
                <ArrowLeft className="mr-2" /> End & Change Round
              </Button>
              <Button onClick={handleGenerateReport} className="w-full" disabled={isLoading}>
                {isLoading ? <Loader2 className="animate-spin mr-2" /> : null} Finish & Get Report
              </Button>
            </div>
          </div>
        );
      case 'REPORT':
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <Button variant="ghost" size="sm" onClick={resetFlow} className="mb-2 w-fit p-0 h-auto">
                <ArrowLeft className="mr-2" /> Start New Preparation
              </Button>
              <CardTitle>Performance Report for {currentRound} Round</CardTitle>
              <CardDescription>Here's a summary of your interview performance.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">{finalReport}</div>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Interview Preparation</h1>
        <p className="text-muted-foreground">Simulate your interview and get AI-powered feedback.</p>
      </div>
      <div className="flex justify-center items-start pt-4">{renderContent()}</div>
    </div>
  );
}
