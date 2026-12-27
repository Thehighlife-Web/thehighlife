/**
 * Only the full shop has the cart header and a working Continue Shopping
 * destination. Showing the cart inside a cropped deals grid or the homepage
 * shelf replaced that section and lost its active filter.
 */
export function openCart(): void {
  const fullShop = /^\/(menu|kiosk)\/?$/.test(window.location.pathname);
  const w = window.ProteusWidget;
  if (fullShop && typeof w?.showCart === "function") {
    w.showCart();
    return;
  }
  window.location.href = "/menu?cart=1";
}
