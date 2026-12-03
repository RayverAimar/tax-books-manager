import React from 'react';
import { cn } from '@/shared/lib/utils';
import { Label } from '@/shared/components/ui/label';

interface FormRowProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  status?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Label on the left, control on the right, with the status or error line inline underneath. */
export const FormRow: React.FC<FormRowProps> = ({ label, htmlFor, required, error, status, action, children }) => (
  <div className="grid grid-cols-[88px_1fr] items-center gap-x-3 gap-y-1">
    <Label htmlFor={htmlFor} className="text-right text-sm font-normal text-muted-foreground">
      {label}
      {required && <span className="ml-0.5 text-destructive">*</span>}
    </Label>
    <div className="flex items-center gap-2">
      {children}
      {action}
    </div>
    {(error || status) && (
      <p
        role={error ? 'alert' : 'status'}
        className={cn('col-start-2 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
      >
        {error ?? status}
      </p>
    )}
  </div>
);
