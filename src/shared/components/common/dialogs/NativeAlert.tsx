import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/shared/components/ui/alert-dialog';
import { AlertAppIcon } from './AppIcon';

interface NativeAlertProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  badge?: 'warn' | 'trash';
  actions: ReactNode;
  children: ReactNode;
}

export function NativeAlert({ open, onOpenChange, title, badge, actions, children }: NativeAlertProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[300px] gap-3 text-center">
        <AlertDialogHeader className="items-center space-y-3 text-center">
          <AlertAppIcon badge={badge} />
          <AlertDialogTitle className="text-sm">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild className="space-y-2 text-xs text-foreground">
            <div>{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-1 flex-col gap-1.5 [&>button]:w-full">{actions}</AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
