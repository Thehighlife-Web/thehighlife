type ShopAction = "cart" | "login";

// The menu, kiosk and partial storefront widgets live on separate documents.
// Only the full menu and kiosk can own a cart or account view.
const fullShop = () => /^\/(menu|kiosk)\/?$/.test(window.location.pathname);

let ready = false;
let pending: ShopAction | undefined;

async function open(action: ShopAction) {
  const w = window.ProteusWidget;
  if (action === "cart") {
    // Use showCart even for cross-page visits so Proteus validates prices and stock.
    await w.showCart();
  } else if (w.isAuthenticated?.()) {
    await w.showAccount();
  } else {
    w.showLoginModal();
  }
}

function request(action: ShopAction) {
  if (!fullShop()) {
    window.location.href = "/menu?" + action + "=1";
  } else if (!ready) {
    // A second tap while loading replaces the first, never stacks two dialogs.
    pending = action;
  } else {
    void open(action);
  }
}

export function openCart() {
  request("cart");
}

export function openAccount() {
  request("login");
}

/** Called after init resolves, including its initial inventory render. */
export async function shopReady(params: URLSearchParams) {
  if (!fullShop()) return;
  ready = true;
  const action = pending ?? (params.get("cart") === "1" ? "cart" :
    params.get("login") === "1" ? "login" : undefined);
  pending = undefined;
  if (!action) return;
  // Remove one-time flags before the widget pushes its own history entry.
  // Going back from the cart should not immediately reopen it.
  const url = new URL(location.href);
  if (url.searchParams.has("cart") || url.searchParams.has("login")) {
    url.searchParams.delete("cart");
    url.searchParams.delete("login");
    history.replaceState(history.state, "", url);
  }
  await open(action);
}
