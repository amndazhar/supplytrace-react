export interface OperationState {
  stage: number;
  progress: number;
  working: boolean;
}

export const operationDwell = 3.4;
export const operationTransfer = 3.4;
export const operationCycle = operationDwell + operationTransfer;
export const parcelHeightRatio = 0.82;
export const inspectionLift = 0.48;
