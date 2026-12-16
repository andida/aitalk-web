// Matches the StoreKit catalogue in iOS Membership.productIDs.
export const appleProducts = {
  aitalk_pro_month: 1,
  aitalk_pro_6_month: 6,
  aitalk_pro_1_year: 12,
} as const;

type Price = {
  product_id: string;
  amount: number;
  currency: string;
  title?: string;
  button?: { url?: string };
};
export function isWebCheckout(item: Price) {
  // Display-only plans must never create an unrelated website order.
  return (
    !Object.hasOwn(appleProducts, item.product_id) &&
    item.product_id !== 'aitalk-free' &&
    !item.button?.url &&
    Boolean(item.product_id) &&
    Number.isSafeInteger(item.amount) &&
    item.amount > 0
  );
}

export function planPrices(items: readonly Price[]) {
  return Object.entries(appleProducts).flatMap(([product, months]) => {
    const item = items.find((row) => row.product_id === product);
    if (
      !item ||
      item.currency !== 'USD' ||
      !Number.isSafeInteger(item.amount) ||
      item.amount <= 0 ||
      !item.title
    )
      return [];
    return [
      {
        product,
        title: item.title,
        total: '$' + (item.amount / 100).toFixed(2),
        monthly: '$' + (Math.round(item.amount / months) / 100).toFixed(2),
      },
    ];
  });
}
