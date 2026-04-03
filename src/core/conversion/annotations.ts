import type { AnnotationKind, ConversionAnnotation } from './types.js';

export const createAnnotation = (
  kind: AnnotationKind,
  source: string,
  target: string,
  detail: string
): ConversionAnnotation => ({
  kind,
  source,
  target,
  detail
});
