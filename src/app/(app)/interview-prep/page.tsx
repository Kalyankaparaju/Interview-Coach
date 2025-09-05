
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { predictInterviewRounds } from '@/ai/flows/predict-interview-rounds';
import { evaluateVoiceAnswer, type EvaluateVoiceAnswerOutput } from '@/ai/flows/evaluate-voice-answer';
import { generatePerformanceReport } from '@/ai/flows/generate-performance-report';
import { generateInterviewQuestion, type GenerateInterviewQuestionInput } from '@/ai/flows/generate-interview-question';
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
  BookMarked,
  ClipboardList,
  Coffee,
  Code,
  Video,
  VideoOff,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

type InterviewMode = 'PRACTICE' | 'FULL_INTERVIEW';
type Step = 'MODE_SELECTION' | 'CONFIG' | 'PLAN' | 'SIMULATION' | 'BREAK' | 'REPORT';
type ConversationTurn = {
  by: 'interviewer' | 'candidate';
  content: string;
  evaluation?: EvaluateVoiceAnswerOutput;
  round?: string;
  isFinal?: boolean;
};

// New state for coding round tracking
type CodingRoundState = {
  mainQuestion: string | null;
  followUpsAsked: number;
  mainQuestionsAsked: number;
};

const Timer = ({ duration, onTimeUp, isPaused }: { duration: number; onTimeUp: () => void; isPaused: boolean }) => {
  const [timeLeft, setTimeLeft] = useState(duration);

  useEffect(() => {
    setTimeLeft(duration);
  }, [duration]);

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimeUp();
      return;
    }
    if (isPaused) return;

    const intervalId = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(intervalId);
  }, [timeLeft, onTimeUp, isPaused]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = (timeLeft / duration) * 100;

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
  const [interviewMode, setInterviewMode] = useState<InterviewMode | null>(null);
  const [step, setStep] = useState<Step>('MODE_SELECTION');
  
  // Config state
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [language, setLanguage] = useState('javascript');
  
  // Round planning state
  const [plannedRounds, setPlannedRounds] = useState<string[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);

  // Simulation state
  const [isLoading, setIsLoading] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [codingRoundState, setCodingRoundState] = useState<CodingRoundState>({
    mainQuestion: null,
    followUpsAsked: 0,
    mainQuestionsAsked: 0,
  });

  // Report state
  const [finalReport, setFinalReport] = useState<string | null>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [conversation]);

  useEffect(() => {
    const getCameraPermission = async () => {
      if (interviewMode !== 'FULL_INTERVIEW' || step !== 'SIMULATION') return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        setHasCameraPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
        toast({
          variant: 'destructive',
          title: 'Camera Access Denied',
          description: 'Please enable camera permissions in your browser settings for the full proctored experience.',
        });
      }
    };

    getCameraPermission();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
  }, [interviewMode, step, toast]);


  const resetConfig = () => {
    setCompany('');
    setRole('');
    setJobDescription('');
    setPlannedRounds([]);
    setCurrentRoundIndex(0);
    setConversation([]);
    setFinalReport(null);
    setCodingRoundState({ mainQuestion: null, followUpsAsked: 0, mainQuestionsAsked: 0 });
  }

  const handleModeSelect = (mode: InterviewMode) => {
    setInterviewMode(mode);
    setStep('CONFIG');
  };
  
  const handleBackToModeSelection = () => {
    resetConfig();
    setStep('MODE_SELECTION');
    setInterviewMode(null);
  };

  const handleGetInterviewPlan = async () => {
    if (!company || !role) {
      toast({ title: 'Please enter company and role.', variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    try {
      const { rounds: predictedRounds } = await predictInterviewRounds({ company, role });
      setPlannedRounds(predictedRounds);
      setStep('PLAN');
    } catch (e) {
      toast({ title: 'Failed to predict rounds.', variant: 'destructive' });
    }
    setIsLoading(false);
  };
  
  const handleGenerateReport = useCallback(async () => {
    setIsLoading(true);
    setStep('REPORT');
    try {
      const evaluations = conversation.map(t => t.evaluation).filter(Boolean) as EvaluateVoiceAnswerOutput[];
      const avgScore = evaluations.reduce((sum, e) => sum + e.score, 0) / (evaluations.length || 1);
      const feedback = evaluations.map((e, i) => `--- Q${i+1} ---\n${e.feedback}`).join('\n\n');

      const reportData = {
        overallScore: avgScore * 10,
        feedback: feedback || 'No full answers were evaluated.',
        areasForImprovement: 'Review answers and practice conciseness.',
        matchedSkills: 'Problem Solving, Communication', 
        missingSkills: 'System Design',
      };

      const { report } = await generatePerformanceReport(reportData);
      setFinalReport(report);
    } catch (e) {
      toast({ title: 'Failed to generate report.', variant: 'destructive' });
    }
    setIsLoading(false);
  }, [conversation, toast]);
  
  const handleTimeUp = useCallback(() => {
    if (step !== 'SIMULATION') return;
    toast({ title: "Time's up!", description: "This round has ended." });

    if (interviewMode === 'FULL_INTERVIEW') {
      const isLastRound = currentRoundIndex >= plannedRounds.length - 1;
      if (isLastRound) {
        handleGenerateReport();
      } else {
        setStep('BREAK');
      }
    } else { // Practice mode
      handleGenerateReport();
    }
  }, [step, interviewMode, currentRoundIndex, plannedRounds.length, toast, handleGenerateReport]);


  const startSimulation = async (round: string) => {
    setConversation([]);
    // Reset coding state for the new round
    const initialCodingState = { mainQuestion: null, followUpsAsked: 0, mainQuestionsAsked: 0 };
    setCodingRoundState(initialCodingState);

    setConversation((prev) => [...prev, { by: 'interviewer', content: `Starting ${round} round.`, round }]);
    setStep('SIMULATION');
    setIsThinking(true);
    try {
      const { question, isFinalQuestion, mainQuestion: newMainQuestion } = await generateInterviewQuestion({ 
        company, 
        role, 
        round, 
        jobDescription, 
        language, 
        ...initialCodingState 
      });

      setConversation((prev) => [...prev, { by: 'interviewer', content: question, round, isFinal: isFinalQuestion }]);
      
      // If it's a coding round, the first question is the main question.
      if (round.toLowerCase().includes('coding')) {
        setCodingRoundState({ mainQuestion: newMainQuestion || question, followUpsAsked: 0, mainQuestionsAsked: 1 });
      }

    } catch (e) {
      toast({ title: 'Failed to start simulation. Please try again.', variant: 'destructive' });
      if (interviewMode === 'PRACTICE') setStep('PLAN');
      else setStep('BREAK');
    }
    setIsThinking(false);
  };

  const handleStartPracticeRound = (round: string) => {
    setCurrentRoundIndex(plannedRounds.indexOf(round));
    startSimulation(round);
  };

  const handleStartFullInterview = () => {
    setCurrentRoundIndex(0);
    startSimulation(plannedRounds[0]);
  };
  

  const handleNextRound = () => {
    const nextRoundIndex = currentRoundIndex + 1;
    if (nextRoundIndex >= plannedRounds.length) {
      handleGenerateReport();
    } else {
      setCurrentRoundIndex(nextRoundIndex);
      startSimulation(plannedRounds[nextRoundIndex]);
    }
  };

  const handleAnswerSubmit = async () => {
    const currentRound = plannedRounds[currentRoundIndex];
    if (!currentRound || !currentAnswer) return;

    const lastQuestionTurn = conversation.findLast((t) => t.by === 'interviewer');
    if (!lastQuestionTurn) return;

    const newConversation: ConversationTurn[] = [...conversation, { by: 'candidate', content: currentAnswer, round: currentRound }];
    setConversation(newConversation);
    setCurrentAnswer('');
    setIsThinking(true);

    try {
      // 1. Evaluate the answer
      const evaluationResult = await evaluateVoiceAnswer({ question: lastQuestionTurn.content, answer: currentAnswer });
      const conversationWithEval = newConversation.map((turn, index) =>
        index === newConversation.length - 1 ? { ...turn, evaluation: evaluationResult } : turn
      );
      setConversation(conversationWithEval);

      // If that was the final question, end the round now.
      if (lastQuestionTurn.isFinal) {
        toast({ title: 'Round Finished', description: 'All questions for this round have been completed.' });
        handleTimeUp(); // This triggers the break or report screen.
        setIsThinking(false);
        return;
      }
      
      // 2. Build history for the next question
      const history: GenerateInterviewQuestionInput['history'] = [];
      let i = 0;
      while (i < conversationWithEval.length) {
          const turn = conversationWithEval[i];
          if (turn.by === 'interviewer' && turn.content && !turn.content.startsWith('Starting')) {
              const nextTurn = conversationWithEval[i + 1];
              if (nextTurn?.by === 'candidate') {
                  history.push({
                      question: turn.content,
                      answer: nextTurn.content,
                      evaluation: nextTurn.evaluation
                          ? {
                              score: nextTurn.evaluation.score,
                              feedback: nextTurn.evaluation.feedback,
                              competencyLevel: nextTurn.evaluation.competencyLevel,
                            }
                          : undefined,
                  });
                  i++; // Skip the candidate's turn in the next iteration
              }
          }
          i++;
      }


      // 3. Generate the next question, passing the current coding round state
      const { question: nextQuestion, isFinalQuestion, mainQuestion: updatedMainQuestion, isFollowUp } = await generateInterviewQuestion({
        company,
        role,
        round: currentRound,
        jobDescription,
        history,
        language,
        mainQuestion: codingRoundState.mainQuestion,
        followUpsAsked: codingRoundState.followUpsAsked,
        mainQuestionsAsked: codingRoundState.mainQuestionsAsked,
      });

      // 4. Update conversation and state
      setConversation((prev) => [...prev, { by: 'interviewer', content: nextQuestion, round: currentRound, isFinal: isFinalQuestion }]);

      if (currentRound.toLowerCase().includes('coding')) {
        if (isFollowUp) {
          // It's a follow-up, increment the counter
          setCodingRoundState(prev => ({ 
            ...prev,
            mainQuestion: updatedMainQuestion || prev.mainQuestion, // The main question text persists
            followUpsAsked: prev.followUpsAsked + 1 
          }));
        } else {
          // It's a new main question
          setCodingRoundState(prev => ({ 
            mainQuestion: nextQuestion, // The new question becomes the main question
            followUpsAsked: 0, 
            mainQuestionsAsked: prev.mainQuestionsAsked + 1 
          }));
        }
      }
      
      if (isFinalQuestion) {
         toast({ title: 'Final Question', description: 'This is the last question for this round.' });
      }

    } catch (error) {
      console.error("Error on answer submit: ", error);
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
      setCurrentAnswer(
        "This is a mock transcript of a user's voice answer."
      );
    }
    setIsRecording(!isRecording);
  };

  const renderContent = () => {
    switch (step) {
      case 'MODE_SELECTION':
        return (
          <div className="w-full max-w-2xl mx-auto grid md:grid-cols-2 gap-6">
            <Card className="hover:border-primary transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><ClipboardList/> Full-Length Interview</CardTitle>
                <CardDescription>Simulate a complete, multi-round interview process from start to finish, including breaks between rounds.</CardDescription>
              </CardHeader>
              <CardFooter>
                <Button className="w-full" onClick={() => handleModeSelect('FULL_INTERVIEW')}>Start Full Interview</Button>
              </CardFooter>
            </Card>
            <Card className="hover:border-primary transition-colors">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><BookMarked /> Practice Mode</CardTitle>
                <CardDescription>Focus on a specific interview round. Practice as many times as you need to build confidence and skill.</CardDescription>
              </CardHeader>
              <CardFooter>
                <Button className="w-full" onClick={() => handleModeSelect('PRACTICE')}>Start Practice Session</Button>
              </CardFooter>
            </Card>
          </div>
        );

      case 'CONFIG':
        return (
          <Card className="w-full max-w-lg mx-auto">
             <CardHeader>
              <Button variant="ghost" size="sm" onClick={handleBackToModeSelection} className="mb-2 w-fit p-0 h-auto">
                <ArrowLeft className="mr-2" /> Back
              </Button>
              <CardTitle>Interview Preparation</CardTitle>
              <CardDescription>Enter the job details to get an interview plan tailored to the role.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="company">Company</Label>
                  <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g., Google" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g., Software Engineer" />
                </div>
              </div>
              <div className="space-y-2">
                 <Label htmlFor="job-description">Job Description (Optional)</Label>
                 <Textarea
                    id="job-description"
                    placeholder="Paste the job description here for more tailored questions..."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    className="min-h-[150px]"
                    rows={8}
                  />
              </div>
              <Button onClick={handleGetInterviewPlan} disabled={isLoading} className="w-full">
                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <BrainCircuit className="mr-2" />} Get Interview Plan
              </Button>
            </CardContent>
          </Card>
        );

      case 'PLAN':
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <Button variant="ghost" size="sm" onClick={() => setStep('CONFIG')} className="mb-2 w-fit p-0 h-auto">
                <ArrowLeft className="mr-2" /> Back to Config
              </Button>
              <CardTitle>
                {interviewMode === 'FULL_INTERVIEW' ? 'Your Interview Plan' : 'Practice a Round'}
              </CardTitle>
              <CardDescription>
                {interviewMode === 'FULL_INTERVIEW'
                  ? `This is your predicted interview plan for a ${role} at ${company}.`
                  : `Choose a round to practice for a ${role} at ${company}.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
               <Tabs defaultValue={plannedRounds[0]} className="w-full">
                <TabsList className="flex flex-wrap h-auto justify-center">
                  {plannedRounds.map((r) => (
                    <TabsTrigger key={r} value={r} className="m-1">
                      {r}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {plannedRounds.map((r) => (
                  <TabsContent key={r} value={r} className="text-center space-y-4 pt-4">
                     <p className="text-muted-foreground">
                      Start a 30-min timed simulation for the <span className="font-bold text-foreground">{r}</span> round.
                    </p>
                    <Button onClick={() => handleStartPracticeRound(r)}>
                      Practice {r} Round
                    </Button>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
             {interviewMode === 'FULL_INTERVIEW' && (
              <CardFooter className='flex-col gap-4 pt-4'>
                <Separator />
                <Button onClick={handleStartFullInterview} size="lg" className="w-full">
                  Start Full-Length Interview
                </Button>
              </CardFooter>
            )}
          </Card>
        );
      
      case 'SIMULATION':
        const currentRoundName = plannedRounds[currentRoundIndex];
        const isCodingRound = currentRoundName?.toLowerCase().includes('coding');

        return (
          <div className="w-full max-w-4xl mx-auto grid md:grid-cols-3 gap-6 items-start">
            <div className="md:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{currentRoundName} Round Practice</CardTitle>
                  {isCodingRound && (
                    <div className="flex items-center gap-2 pt-2">
                       <Label htmlFor="language-select" className="text-sm font-medium">Language:</Label>
                       <Select value={language} onValueChange={setLanguage}>
                        <SelectTrigger id="language-select" className="w-[150px]">
                          <SelectValue placeholder="Language" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="javascript">JavaScript</SelectItem>
                          <SelectItem value="python">Python</SelectItem>
                          <SelectItem value="java">Java</SelectItem>
                          <SelectItem value="csharp">C#</SelectItem>
                          <SelectItem value="cpp">C++</SelectItem>
                          <SelectItem value="go">Go</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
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
                           {turn.content.startsWith('Starting') ? (
                              <p className="font-bold text-center">{turn.content}</p>
                           ) : (
                            <div className="prose prose-sm dark:prose-invert max-w-none">
                              <p className="whitespace-pre-wrap">{turn.content}</p>
                            </div>
                           )}
                            {turn.evaluation && (
                              <Card className="mt-3 bg-background/80 text-foreground border-border/50">
                                <CardHeader className="p-2">
                                  <CardTitle className="text-xs">Feedback (Competency: {turn.evaluation.competencyLevel})</CardTitle>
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
                      className={`min-h-0 ${isCodingRound ? 'font-code' : ''}`}
                      rows={isCodingRound ? 10 : 2}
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
              <Timer duration={30 * 60} onTimeUp={handleTimeUp} isPaused={isThinking} />
              
              {interviewMode === 'FULL_INTERVIEW' && (
                <Card>
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>Proctor View</CardTitle>
                    {hasCameraPermission === false && <VideoOff className="size-5 text-destructive" />}
                  </CardHeader>
                  <CardContent>
                     <div className="aspect-video w-full bg-muted rounded-md overflow-hidden flex items-center justify-center">
                        <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted />
                        {hasCameraPermission === false && <div className="text-sm text-muted-foreground p-4 text-center">Camera access denied. Please enable it in your browser settings.</div>}
                        {hasCameraPermission === null && <div className="text-sm text-muted-foreground p-4 text-center">Requesting camera...</div>}
                     </div>
                  </CardContent>
                </Card>
              )}

              {interviewMode === 'PRACTICE' ? (
                <>
                  <Button onClick={() => setStep('PLAN')} variant="outline" className="w-full">
                    <ArrowLeft className="mr-2" /> End & Change Round
                  </Button>
                  <Button onClick={handleGenerateReport} className="w-full" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : null} Finish & Get Report
                  </Button>
                </>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>Interview Progress</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {plannedRounds.map((round, index) => (
                      <div key={round} className={`flex items-center gap-2 ${index > currentRoundIndex ? "text-muted-foreground" : ""} ${index === currentRoundIndex ? "font-bold text-primary" : ""}`}>
                         {index < currentRoundIndex ? <CheckCircle className="size-4 text-green-500"/> : <FileClock className="size-4" />}
                         <span>{round}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        );
        
      case 'BREAK':
        const nextRoundName = plannedRounds[currentRoundIndex + 1];
        return (
          <Card className="w-full max-w-md mx-auto text-center">
            <CardHeader>
              <CardTitle>Round Complete!</CardTitle>
              <CardDescription>
                You've finished the {plannedRounds[currentRoundIndex]} round.
                Up next is the <span className="font-bold">{nextRoundName}</span> round.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="p-4 border rounded-lg">
                <p className="text-muted-foreground mb-2">Take a break</p>
                <Timer duration={15 * 60} onTimeUp={handleNextRound} isPaused={false} />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={handleNextRound} className="mt-4 w-full">
                Skip Break & Start Next Round
              </Button>
            </CardFooter>
          </Card>
        );

      case 'REPORT':
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <Button variant="ghost" size="sm" onClick={handleBackToModeSelection} className="mb-2 w-fit p-0 h-auto">
                <ArrowLeft className="mr-2" /> Start New Preparation
              </Button>
              <CardTitle>Performance Report</CardTitle>
              <CardDescription>Here's a summary of your interview performance.</CardDescription>
            </CardHeader>
            <CardContent>
               {isLoading ? (
                  <div className="flex justify-center items-center p-8"> <Loader2 className="size-12 animate-spin text-primary" /></div>
               ) : (
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">{finalReport}</div>
               )}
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

// Add CheckCircle icon for the progress tracker
const CheckCircle = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

    