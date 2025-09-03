import Link from "next/link";
import { ArrowRight, Briefcase, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Welcome to Interview Coach AI</h1>
        <p className="text-muted-foreground">
          Your personal AI-powered assistant to ace your next job interview.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-4">
              <div className="bg-primary/10 text-primary p-3 rounded-full">
                <FileText className="size-6" />
              </div>
              <CardTitle>ATS Resume Checker</CardTitle>
            </div>
            <CardDescription className="pt-2">
              Optimize your resume for any job. Paste your resume and the job
              description to get an instant ATS score and keyword analysis.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-grow flex items-end">
            <Link href="/ats-checker" passHref legacyBehavior>
              <Button>
                Check Your Resume <ArrowRight className="ml-2" />
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card className="flex flex-col">
          <CardHeader>
             <div className="flex items-center gap-4">
              <div className="bg-primary/10 text-primary p-3 rounded-full">
                <Briefcase className="size-6" />
              </div>
              <CardTitle>Interview Preparation</CardTitle>
            </div>
            <CardDescription className="pt-2">
              Simulate real interview scenarios. Get predicted rounds, practice
              coding challenges, answer theoretical questions with voice, and
              receive a full performance report.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-grow flex items-end">
            <Link href="/interview-prep" passHref legacyBehavior>
              <Button>
                Start Preparation <ArrowRight className="ml-2" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
