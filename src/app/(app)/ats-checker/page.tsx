"use client";

import { useState } from "react";
import { analyzeAtsScore, type AnalyzeAtsScoreOutput } from "@/ai/flows/analyze-ats-score";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function AtsCheckerPage() {
  const [resume, setResume] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<AnalyzeAtsScoreOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!resume || !jobDescription) {
      toast({
        title: "Missing Information",
        description: "Please provide both a resume and a job description.",
        variant: "destructive",
      });
      return;
    }
    setIsLoading(true);
    setResult(null);
    try {
      const analysisResult = await analyzeAtsScore({ resume, jobDescription });
      setResult(analysisResult);
    } catch (error) {
      console.error("Error analyzing ATS score:", error);
      toast({
        title: "Analysis Failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  return (
    <div className="flex flex-col gap-6">
       <div>
        <h1 className="text-3xl font-bold tracking-tight">ATS Resume Checker</h1>
        <p className="text-muted-foreground">
          See how well your resume matches a job description.
        </p>
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <Label htmlFor="resume" className="text-lg font-semibold">Your Resume</Label>
            <Textarea
              id="resume"
              placeholder="Paste your resume content here..."
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              className="mt-2 min-h-[200px] text-sm"
              rows={15}
            />
          </div>
          <div>
            <Label htmlFor="job-description" className="text-lg font-semibold">Job Description</Label>
            <Textarea
              id="job-description"
              placeholder="Paste the job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="mt-2 min-h-[200px] text-sm"
               rows={15}
            />
          </div>
          <Button onClick={handleSubmit} disabled={isLoading} className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              "Analyze ATS Score"
            )}
          </Button>
        </div>

        <div className="space-y-6">
          {isLoading && (
            <Card>
              <CardHeader>
                <CardTitle>Analyzing...</CardTitle>
                <CardDescription>Please wait while we analyze your documents.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                </div>
              </CardContent>
            </Card>
          )}

          {result && (
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle>Analysis Result</CardTitle>
                <CardDescription>
                  Here is the breakdown of your resume's ATS compatibility.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex justify-between items-baseline mb-2">
                     <Label className="text-base font-medium">Overall Score</Label>
                     <span className="text-2xl font-bold text-primary">{result.overallScore}%</span>
                  </div>
                  <Progress value={result.overallScore} />
                </div>

                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertTitle>Matched Skills</AlertTitle>
                  <AlertDescription>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {result.matchedSkills.map((skill) => (
                        <Badge key={skill} variant="secondary">{skill}</Badge>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>

                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Missing Skills</AlertTitle>
                  <AlertDescription>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {result.missingSkills.map((skill) => (
                        <Badge key={skill} variant="destructive">{skill}</Badge>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>

                <div>
                   <h3 className="font-semibold text-lg mb-2">Detailed Analysis</h3>
                   <p className="text-sm text-muted-foreground whitespace-pre-wrap">{result.analysis}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
