export type Milligrams = number;

export interface MixingRatio {
  /** Number of ratio parts represented by the color product. */
  readonly colorParts: number;
  /** Number of ratio parts represented by the oxidant. */
  readonly oxidantParts: number;
}

export interface MixtureMass {
  readonly colorMassMg: Milligrams;
  readonly oxidantMassMg: Milligrams;
  readonly totalMassMg: Milligrams;
  readonly ratio: MixingRatio;
}

export type FormulaMathErrorCode =
  | "INVALID_COLOR_MASS"
  | "INVALID_RATIO"
  | "RESULT_OUT_OF_RANGE";

export class FormulaMathError extends Error {
  public readonly code: FormulaMathErrorCode;

  public constructor(code: FormulaMathErrorCode, message: string) {
    super(message);
    this.name = "FormulaMathError";
    this.code = code;
  }
}

