import React from 'react';
import type { ReplayFlowItem } from '../types';
import { MultiBotDeck } from './3d/MultiBotDeck';

interface OrbitDeckProps {
  currentFlow: ReplayFlowItem | null;
  isReplayRunning: boolean;
}

export const OrbitDeck: React.FC<OrbitDeckProps> = ({ currentFlow, isReplayRunning }) => {
  return (
    <div className="relative w-full">
      <MultiBotDeck currentFlow={currentFlow} isReplayRunning={isReplayRunning} />
    </div>
  );
};
