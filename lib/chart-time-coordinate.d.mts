export function chartTimeCoordinate(bars: readonly {time: number}[], seconds: number, coordinateAt: (time: number) => number | null, period: number, barSpacing: number): number | null;
export type LabelRect = {left: number; top: number; width: number; height: number};
export function placeGoldenLabel(args: {x: number; y: number; width: number; height: number; boxWidth: number; boxHeight: number; down: boolean; occupied?: LabelRect[]}): LabelRect | null;
