import React from 'react';
import { Calendar, BarChart3, ChevronRight, Lock, Upload } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { StepDots } from './StepDots';

interface WelcomeStepProps {
  onNext: () => void;
}

const FEATURES = [
  { icon: Upload, text: 'Importa y exporta archivos CSV en formato SUNAT' },
  { icon: Calendar, text: 'Gestiona múltiples periodos contables' },
  { icon: BarChart3, text: 'Visualiza métricas y reportes financieros' },
  { icon: Lock, text: 'Almacenamiento local seguro en tu dispositivo' }
];

export const WelcomeStep: React.FC<WelcomeStepProps> = ({ onNext }) => (
  <div className="flex h-full flex-col">
    <div className="flex-1 space-y-4">
      <header>
        <h1 className="text-lg font-semibold">¡Bienvenido a Libros Electrónicos!</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tu solución para gestionar registros contables SUNAT</p>
      </header>

      <p className="text-sm">
        Esta aplicación te ayudará a administrar tus libros electrónicos de compras y ventas de manera eficiente.
      </p>

      <div>
        <h2 className="mb-2 text-sm font-semibold">Características principales:</h2>
        <ul className="space-y-3">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm">
              <Icon className="h-4 w-4 shrink-0 text-primary" />
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-muted-foreground">
        Para comenzar, necesitarás registrar la información de tu empresa.
      </p>
    </div>

    <div className="flex items-center justify-between">
      <StepDots count={2} current={1} />
      <Button onClick={onNext}>
        Comenzar
        <ChevronRight className="ml-1 h-3.5 w-3.5" />
      </Button>
    </div>
  </div>
);
