import React from 'react';
import type { ReplayFlowItem } from '../types';
import { MultiBotDeck } from './3d/MultiBotDeck';
import type { CopilotState } from './3d/agentStates';

interface OrbitDeckProps {
  currentFlow: ReplayFlowItem | null;
  copilotState?: CopilotState | null;
}

export const OrbitDeck: React.FC<OrbitDeckProps> = ({ currentFlow, copilotState }) => {
  return (
    <div className="h-full w-full">
      <MultiBotDeck currentFlow={currentFlow} copilotState={copilotState} />
    </div>
  );
};
