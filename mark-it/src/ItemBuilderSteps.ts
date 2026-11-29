export const itemBuilderOrder = [
  'select-collection',
  'scan-qr',
  'take-photo',
  'choose-action',
  'edit-title',
  'edit-description',
  'set-price',
  'review',
] as const;

export type ItemBuilderStep = (typeof itemBuilderOrder)[number];

export function getNextItemBuilderStep(
  currentStep: ItemBuilderStep
): ItemBuilderStep | undefined {
  const index = itemBuilderOrder.indexOf(currentStep);
  return itemBuilderOrder[index + 1];
}

export function getPreviousItemBuilderStep(
  currentStep: ItemBuilderStep
): ItemBuilderStep | undefined {
  const index = itemBuilderOrder.indexOf(currentStep);
  return itemBuilderOrder[index - 1];
}
