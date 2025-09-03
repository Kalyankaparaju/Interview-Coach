
'use client';

import { useState } from 'react';
import { evaluateCodeChallenge } from '@/ai/flows/evaluate-code-challenge';
import {
  type EvaluateCodeChallengeOutput,
  SupportedLanguagesSchema,
  type SupportedLanguages,
} from '@/ai/schemas/coding-challenge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Code, CheckCircle, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

export default function CodingChallengePage() {
  const [language, setLanguage] = useState<SupportedLanguages>('javascript');
  const [problemStatement, setProblemStatement] = useState(
    'Write a function that reverses a string.'
  );
  const [solution, setSolution] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<EvaluateCodeChallengeOutput | null>(null);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!problemStatement || !solution) {
      toast({
        title: 'Missing Information',
        description: 'Please provide both a problem statement and your solution.',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    setResult(null);
    try {
      const evaluationResult = await evaluateCodeChallenge({
        language,
        problemStatement,
        solution,
      });
      setResult(evaluationResult);
    } catch (error) {
      console.error('Error evaluating code:', error);
      toast({
        title: 'Evaluation Failed',
        description: 'Something went wrong. Please try again.',
        variant: 'destructive',
      });
    }
    setIsLoading(false);
  };

  const codeFonts = 'font-mono text-sm';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Coding Challenge Simulator</h1>
        <p className="text-muted-foreground">A LeetCode-style environment to practice your coding skills.</p>
      </div>
      <div className="grid gap-8 md:grid-cols-2 items-start">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Problem Statement</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Enter the coding problem statement..."
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                className={`min-h-[100px] ${codeFonts}`}
                rows={5}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Your Solution</CardTitle>
                <Select value={language} onValueChange={(v) => setLanguage(v as SupportedLanguages)}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select Language" />
                  </SelectTrigger>
                  <SelectContent>
                    {SupportedLanguagesSchema.options.map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {lang.charAt(0).toUpperCase() + lang.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder={`Write your ${language} code here...`}
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                className={`min-h-[250px] ${codeFonts}`}
                rows={15}
              />
            </CardContent>
          </Card>
          <Button onClick={handleSubmit} disabled={isLoading} className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <Code className="mr-2" /> Evaluate Code
              </>
            )}
          </Button>
        </div>

        <div className="space-y-6 sticky top-20">
          {isLoading && (
            <Card>
              <CardHeader>
                <CardTitle>Evaluating...</CardTitle>
                <CardDescription>Our AI is analyzing your solution.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
              </CardContent>
            </Card>
          )}

          {result && (
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle>Evaluation Result</CardTitle>
                  <Badge variant={result.isOptimal ? 'secondary' : 'destructive'}>
                    {result.isOptimal ? (
                      <CheckCircle className="mr-1.5" />
                    ) : (
                      <XCircle className="mr-1.5" />
                    )}
                    {result.isOptimal ? 'Optimal' : 'Not Optimal'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <AlertTitle>Logic Correctness</AlertTitle>
                  <AlertDescription className="text-xs pt-1">{result.logicCorrectness}</AlertDescription>
                </Alert>
                <Alert>
                  <AlertTitle>Time Complexity</AlertTitle>
                  <AlertDescription className="text-xs pt-1">{result.timeComplexity}</AlertDescription>
                </Alert>
                <Alert>
                  <AlertTitle>Space Complexity</AlertTitle>
                  <AlertDescription className="text-xs pt-1">{result.spaceComplexity}</AlertDescription>
                </Alert>
                <Card>
                  <CardHeader className="p-4">
                    <CardTitle className="text-base">Overall Feedback</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 text-sm">{result.feedback}</CardContent>
                </Card>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
