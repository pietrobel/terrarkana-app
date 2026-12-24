import React from 'react';
import { ArrowUpRight, Undo2 } from 'lucide-react';
import { ExitStyle } from '../types.ts';

interface ExitStyleIconProps {
  style?: ExitStyle;
  isReturn?: boolean;
  className?: string;
}

export const ExitStyleIcon: React.FC<ExitStyleIconProps> = ({
  isReturn = false,
  className = 'w-4 h-4',
}) => {
  if (isReturn) {
    return <Undo2 className={className} aria-hidden="true" />;
  }
  return <ArrowUpRight className={className} aria-hidden="true" />;
};
