'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Loader2, ArrowRight, Coffee, Award } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';

type MockStep = 'LOADING' | 'ROUND_ACTIVE' | 'BREAK' | 'COMPLETED';

const RoundTimer = ({ duration, onTimeUp }: { duration: number; onTimeUp: () => void }) => {
  const [timeLeft, setTimeLeft] = useState(duration);

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimeUp();
      return;
    }
    const intervalId = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(intervalId);
  }, [timeLeft, onTimeUp]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = (timeLeft / duration) * 100;

  return (
    <div className="w-full">
      <div className="flex justify-between mb-1">
        <span className="text-sm font-medium">Time Remaining</span>
        <span className="text-sm font-mono">{`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
          2,
          '0'
        )}`}</span>
      </div>
      <Progress value={progress} className="h-2" />
    </div>
  );
};

export default function MockInterviewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<MockStep>('LOADING');
  const [rounds, setRounds] = useState<string[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);

  useEffect(() => {
    const roundsParam = searchParams.get('rounds');
    if (roundsParam) {
      const decodedRounds = decodeURIComponent(roundsParam).split(',');
      setRounds(decodedRounds);
      setStep('ROUND_ACTIVE');
    } else {
      // Handle case where rounds are not provided
      router.push('/interview-prep');
    }
  }, [searchParams, router]);

  const handleRoundEnd = () => {
    if (currentRoundIndex < rounds.length - 1) {
      setStep('BREAK');
    } else {
      setStep('COMPLETED');
    }
  };

  const handleNextRound = () => {
    setCurrentRoundIndex((prev) => prev + 1);
    setStep('ROUND_ACTIVE');
  };

  const currentRound = rounds[currentRoundIndex];

  const renderContent = () => {
    switch (step) {
      case 'LOADING':
        return (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="size-8 animate-spin" />
            <p>Setting up your mock interview...</p>
          </div>
        );
      case 'ROUND_ACTIVE':
        return (
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <CardTitle>
                Round {currentRoundIndex + 1} of {rounds.length}: {currentRound}
              </CardTitle>
              <CardDescription>This round is 30 minutes. The full interview cannot be paused.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <RoundTimer duration={30 * 60} onTimeUp={handleRoundEnd} />
              <Alert>
                <AlertTitle>Interview in Progress</AlertTitle>
                <AlertDescription>
                  This is a placeholder for the actual interview simulation UI (chat, coding editor, etc.). For now, press the button below when the timer ends.
                </AlertDescription>
              </Alert>
              <Button onClick={handleRoundEnd} className="w-full">
                Finish Round & Proceed <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        );
      case 'BREAK':
        return (
          <Card className="w-full max-w-2xl text-center">
            <CardHeader>
              <CardTitle>Break Time</CardTitle>
              <CardDescription>Take a 15-minute break before the next round.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                <Coffee className="size-16 text-muted-foreground" />
              </div>
              <RoundTimer duration={15 * 60} onTimeUp={handleNextRound} />
              <p className="text-sm text-muted-foreground">
                Next round: {rounds[currentRoundIndex + 1]}
              </p>
              <Button onClick={handleNextRound} className="w-full">
                Start Next Round Early <ArrowRight />
              </Button>
            </CardContent>
          </Card>
        );
      case 'COMPLETED':
        return (
          <Card className="w-full max-w-2xl text-center">
            <CardHeader>
              <CardTitle>Mock Interview Completed!</CardTitle>
              <CardDescription>You did it! You can now generate your full performance report.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                <Award className="size-16 text-primary" />
              </div>
              <p className="text-muted-foreground">
                A comprehensive report will be generated based on your performance across all rounds.
              </p>
              <Button onClick={() => router.push('/interview-prep')} className="w-full">
                Generate Final Report (Coming Soon)
              </Button>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Full Mock Interview</h1>
        <p className="text-muted-foreground">A realistic, multi-round interview simulation.</p>
      </div>
      <div className="flex justify-center items-start pt-4">{renderContent()}</div>
    </div>
  );
}
