import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

interface SuccessStateProps {
  title: string;
  description: string;
}

export const SuccessState: React.FC<SuccessStateProps> = ({ title, description }) => (
  <div className="flex flex-col items-center justify-center gap-1 text-center">
    <CheckCircle2 className="mb-3 h-10 w-10 text-primary" strokeWidth={1.5} />
    <h2 className="text-lg font-semibold">{title}</h2>
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      {description}
    </p>
  </div>
);
