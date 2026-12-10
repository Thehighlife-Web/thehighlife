/**
 * Opens the cart: in place if the shop widget is on this page, otherwise on the
 * shop page (ProteusShop opens it there on ?cart=1). Used by the header's Cart
 * button and the bundle buttons.
 */
export function openCart(): void {
  const w = window.ProteusWidget;
  if (w && w.showCart) {
    w.showCart();
    return;
  }
  window.location.href = "/menu?cart=1";
}
