export const loadingCycleSeconds = 52;
export const forkliftStartZ = -2.1;
export const forkliftStopX = 20;
export const forkliftStopZ = 4.8;
export const loadingLift = 1.235;
export const loadOffsetZ = 2.255;
export const loadBaseY = 0.0275;

function tween(time: number, start: number, end: number, from: number, to: number) {
  const value = Math.max(0, Math.min(1, (time - start) / (end - start)));
  const eased = value * value * (3 - 2 * value);
  return from + (to - from) * eased;
}

export function sampleLoadingCycle(elapsed: number) {
  const time = ((elapsed % loadingCycleSeconds) + loadingCycleSeconds) % loadingCycleSeconds;
  let z = forkliftStartZ;
  let lift = 0;
  if (time < 4) lift = tween(time, 2, 4, 0, 0.18);
  else if (time < 12) { z = tween(time, 4, 12, forkliftStartZ, 3.2); lift = 0.18; }
  else if (time < 15) { z = 3.2; lift = tween(time, 12, 15, 0.18, loadingLift); }
  else if (time < 18) { z = tween(time, 15, 18, 3.2, forkliftStopZ); lift = loadingLift; }
  else if (time < 20) { z = forkliftStopZ; lift = tween(time, 18, 20, loadingLift, 1.19); }
  else if (time < 23) { z = tween(time, 20, 23, forkliftStopZ, 1.6); lift = 1.19; }
  else if (time < 25) { z = 1.6; lift = tween(time, 23, 25, 1.19, 0.18); }
  else if (time < 33) { z = tween(time, 25, 33, 1.6, forkliftStartZ); lift = 0.18; }
  else lift = tween(time, 33, 35, 0.18, 0);
  return {
    x: forkliftStopX, z, rotation: Math.PI, lift,
    carrying: time >= 2 && time < 18,
    sourceVisible: time < 2 || time >= 35,
    deposited: time >= 18,
  };
}

export function sampleUnloadingCycle(elapsed: number) {
  const time = ((elapsed % 20) + 20) % 20;
  const z = time < 9 ? tween(time, 3, 9, 4.4, -2.1) : time < 11 ? -2.1 : tween(time, 11, 17, -2.1, 4.4);
  const rotation = time < 3 ? tween(time, 2, 3, 0, Math.PI) : time < 10 ? Math.PI : tween(time, 10, 11, Math.PI, 0);
  return { z, rotation, carrying: time >= 2 && time < 9.5, deposited: time >= 9.5, walking: (time >= 3 && time < 9) || (time >= 11 && time < 17), handling: time < 10 || time >= 17 };
}
