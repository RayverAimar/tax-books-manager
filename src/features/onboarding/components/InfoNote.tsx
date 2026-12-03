import React from 'react';
import { Info } from 'lucide-react';

export const InfoNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-start gap-2 rounded-ctl bg-muted px-3 py-2 text-xs text-muted-foreground">
    <Info className="mt-px h-3.5 w-3.5 shrink-0" />
    <p>{children}</p>
  </div>
);
