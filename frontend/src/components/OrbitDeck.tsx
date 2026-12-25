import React from 'react';
import type { ReplayFlowItem } from '../types';
import { MultiBotDeck } from './3d/MultiBotDeck';

interface OrbitDeckProps {
  currentFlow: ReplayFlowItem | null;
}

export const OrbitDeck: React.FC<OrbitDeckProps> = ({ currentFlow }) => {
  return (
    <div className="h-full w-full">
      <MultiBotDeck currentFlow={currentFlow} />
    </div>
  );
};
