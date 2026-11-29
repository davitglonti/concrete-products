const PURCHASE_KEYWORDS = [
  "ყიდვა",
  "ვიყიდ",
  "შეძენა",
  "შევიძ",
  "შეკვეთ",
  "შევუკვეთ",
  "შეუკვეთ",
  "დამიკავშირდ",
  "დამირეკ",
  "ფასდაკლებ",
  "სად ვიყიდ",
  "როგორ ვიყიდ",
  "მომწერე",
  "yidva",
  "viyid",
  "shekveta",
  "shevukvet",
  "buy",
  "order",
  "purchase",
  "купить",
  "заказ",
];

/**
 * Checks whether a customer message expresses purchase or order intent.
 */
export function hasPurchaseIntent(text) {
  if (!text || typeof text !== "string") return false;
  const lower = text.toLowerCase();
  return PURCHASE_KEYWORDS.some((kw) => lower.includes(kw));
}
