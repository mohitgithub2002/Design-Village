import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>("pending");

  const courseId = params.get("courseId");
  const sessionId = params.get("session_id");

  useEffect(() => {
    async function verify() {
      if (!courseId || !sessionId) {
        setStatus('error');
        return;
      }
      try {
        const { data, error } = await supabase.functions.invoke('verify-payment', {
          body: { courseId, sessionId }
        });
        if (error) throw error;
        if (data?.paid) {
          setStatus('success');
        } else {
          setStatus('error');
        }
      } catch (e: any) {
        console.error('verify-payment error', e);
        setStatus('error');
        toast({ title: 'Verification failed', description: e.message, variant: 'destructive' });
      }
    }
    verify();
  }, [courseId, sessionId, toast]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <CardTitle>Payment Status</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          {status === 'pending' && (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="text-muted-foreground">Verifying your payment…</p>
            </div>
          )}
          {status === 'success' && (
            <div className="flex flex-col items-center gap-3">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
              <p className="text-muted-foreground">Payment confirmed! You're enrolled.</p>
              <Button onClick={() => navigate(`/learn/${courseId}`)} size="lg">Start Learning</Button>
            </div>
          )}
          {status === 'error' && (
            <div className="flex flex-col items-center gap-3">
              <XCircle className="h-10 w-10 text-destructive" />
              <p className="text-muted-foreground">We couldn't verify the payment.</p>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => navigate(`/courses/${courseId}`)}>Back to Course</Button>
                <Button onClick={() => window.location.reload()}>Try Again</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
