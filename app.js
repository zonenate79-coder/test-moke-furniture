// State Management
const getCatalogProducts = () => {
  const saved = localStorage.getItem('moke_custom_products');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('Error loading custom products:', e);
    }
  }
  return productsData;
};

let activeProducts = getCatalogProducts();

const state = {
  cart: JSON.parse(localStorage.getItem('moke_cart')) || [],
  activeQuickView: null,
  selectedColorIndex: 0,
  quickViewQty: 1,
  quickViewSlide: 0,
  quickViewDetailsOpen: false,
};

// Independent Section State (Option B: Starts with 6 pieces directly)
const sectionState = {
  sofas: { filter: 'all', isExpanded: false, limit: 6 },
  chairs: { filter: 'all', isExpanded: false, limit: 6 },
  tables: { filter: 'all', isExpanded: false, limit: 6 }
};

// DOM Containers
const sofasGrid = document.getElementById('sofas-grid');
const chairsGrid = document.getElementById('chairs-grid');
const tablesGrid = document.getElementById('tables-grid');

const sofasSeeMore = document.getElementById('sofas-see-more');
const chairsSeeMore = document.getElementById('chairs-see-more');
const tablesSeeMore = document.getElementById('tables-see-more');

// Cart Elements
const cartBtn = document.getElementById('cart-btn');
const cartDrawer = document.getElementById('cart-drawer');
const cartBackdrop = document.getElementById('cart-backdrop');
const closeCartBtn = document.getElementById('close-cart-btn');
const cartItemsContainer = document.getElementById('cart-items-container');
const cartBadge = document.getElementById('cart-badge');
const cartSubtotalEl = document.getElementById('cart-subtotal');
const cartTotalEl = document.getElementById('cart-total');
const freeShippingProgress = document.getElementById('free-shipping-progress');
const freeShippingText = document.getElementById('free-shipping-text');
const checkoutBtn = document.getElementById('checkout-btn');

// Quick View Modal Elements
const quickViewModal = document.getElementById('quick-view-modal');
const quickViewBackdrop = document.getElementById('quick-view-backdrop');
const closeQuickViewBtn = document.getElementById('close-quick-view-btn');
const quickViewContent = document.getElementById('quick-view-content');

// Checkout Modal Elements
const checkoutModal = document.getElementById('checkout-modal');
const checkoutBackdrop = document.getElementById('checkout-backdrop');
const closeCheckoutBtn = document.getElementById('close-checkout-btn');
const checkoutForm = document.getElementById('checkout-form');
const checkoutItemCount = document.getElementById('checkout-item-count');
const checkoutTotalVal = document.getElementById('checkout-total-val');
const checkoutDeliveryText = document.getElementById('checkout-delivery-text');

// Toast Element
const toastEl = document.getElementById('toast');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  activeProducts = getCatalogProducts();
  renderAllSections();
  updateCartUI();
  setupEventListeners();
  setupIcons();

  if (window.MokeI18N && window.MokeI18N.lang === 'am') {
    window.MokeI18N.apply('am');
  }
  initCustomerAuth();
  initCustomerOrdersTracker();
  initScrollReveal();

  // Real-time Cloud Firebase synchronization (Cross-device PC & Phone)
  if (window.MokeCloud && typeof MokeCloud.onProductsSync === 'function') {
    MokeCloud.onProductsSync((cloudProducts) => {
      if (cloudProducts && cloudProducts.length > 0) {
        activeProducts = cloudProducts;
        renderAllSections();
        console.log('⚡ Live Cloud Sync: updated products from Firebase');
      }
    });
  }
});

// Real-time synchronization when builder modifies products
window.addEventListener('storage', (e) => {
  if (e.key === 'moke_custom_products') {
    activeProducts = getCatalogProducts();
    renderAllSections();
  }
});

// Auto-sync whenever user focuses back on the store tab
window.addEventListener('focus', () => {
  activeProducts = getCatalogProducts();
  renderAllSections();
});

function initScrollReveal() {
  const targets = document.querySelectorAll('.moke-reveal-left, .moke-reveal-down');
  if (!targets.length) return;
  if (typeof IntersectionObserver === 'undefined') {
    targets.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });
  targets.forEach(el => observer.observe(el));
}

function setupIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}

function focusFurnitureSearch() {
  const sec = document.getElementById('find-furniture');
  const input = document.getElementById('furniture-search-input');
  if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setTimeout(() => {
    if (input) {
      input.focus();
      renderSearchDropdown(input.value);
    }
  }, 260);
}

// Event Listeners
function setupEventListeners() {
  syncPriceSliderUI();
  // Instant Search Bar
  const searchInput = document.getElementById('furniture-search-input');
  if (searchInput) {
    searchInput.addEventListener('focus', () => renderSearchDropdown(searchInput.value));
    searchInput.addEventListener('input', (e) => {
      handleFurnitureSearch(e.target.value);
      renderSearchDropdown(e.target.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        hideSearchDropdown();
        clearFurnitureSearch();
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        submitFurnitureSearch();
      }
    });
  }

  // Cart Drawer open/close
  if (cartBtn) cartBtn.addEventListener('click', openCart);
  if (closeCartBtn) closeCartBtn.addEventListener('click', closeCart);
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCart);

  // Quick View Modal close
  if (closeQuickViewBtn) closeQuickViewBtn.addEventListener('click', closeQuickView);
  if (quickViewBackdrop) quickViewBackdrop.addEventListener('click', closeQuickView);

  // Checkout modal open/close & submit
  if (checkoutBtn) checkoutBtn.addEventListener('click', openCheckoutModal);
  if (closeCheckoutBtn) closeCheckoutBtn.addEventListener('click', closeCheckoutModal);
  if (checkoutBackdrop) checkoutBackdrop.addEventListener('click', closeCheckoutModal);
  if (checkoutForm) checkoutForm.addEventListener('submit', handleCheckoutSubmit);
}

// Payment & Receipt State
let currentPaymentMethod = 'cbe';
let uploadedReceiptData = null;

function selectPaymentMethod(method) {
  currentPaymentMethod = method;
  const cbeBtn = document.getElementById('pay-cbe-btn');
  const telebirrBtn = document.getElementById('pay-telebirr-btn');
  const cbeBox = document.getElementById('cbe-details-box');
  const telebirrBox = document.getElementById('telebirr-details-box');

  const ON = 'p-3.5 rounded-xl border-2 text-left transition flex flex-col justify-between border-amber-800 bg-amber-50 text-stone-900';
  const OFF = 'p-3.5 rounded-xl border-2 text-left transition flex flex-col justify-between border-stone-200 hover:border-stone-400 text-stone-800 bg-white';
  const btnHTML = (name, sub, on) => `
    <div class="flex items-center justify-between w-full mb-1">
      <span class="text-xs font-bold uppercase tracking-wider">${name}</span>
      <i data-lucide="${on ? 'check-circle' : 'circle'}" class="w-4 h-4 ${on ? 'text-amber-800' : 'text-stone-300'}"></i>
    </div>
    <span class="text-[11px] text-stone-500">${sub}</span>
  `;

  const isCbe = method === 'cbe';
  if (cbeBtn) {
    cbeBtn.className = isCbe ? ON : OFF;
    cbeBtn.innerHTML = btnHTML('CBE Bank', 'Commercial Bank of Ethiopia', isCbe);
  }
  if (telebirrBtn) {
    telebirrBtn.className = isCbe ? OFF : ON;
    telebirrBtn.innerHTML = btnHTML('Telebirr', 'Ethio Telecom Mobile Money', !isCbe);
  }
  if (cbeBox) cbeBox.classList.toggle('hidden', !isCbe);
  if (telebirrBox) telebirrBox.classList.toggle('hidden', isCbe);
  setupIcons();
}

function copyToClipboard(text, btnElement) {
  navigator.clipboard.writeText(text).then(() => {
    if (btnElement) {
      const originalHTML = btnElement.innerHTML;
      btnElement.innerHTML = `<i data-lucide="check" class="w-3 h-3 text-emerald-600"></i> <span class="text-emerald-700">Copied!</span>`;
      setupIcons();
      setTimeout(() => {
        btnElement.innerHTML = originalHTML;
        setupIcons();
      }, 2000);
    }
    showToast(`Copied ${text} to clipboard.`);
  }).catch(() => {
    prompt('Copy account number:', text);
  });
}

function handleReceiptUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(event) {
    uploadedReceiptData = {
      name: file.name,
      dataUrl: event.target.result
    };
    const previewImg = document.getElementById('receipt-preview-img');
    const previewContainer = document.getElementById('receipt-preview-container');
    const promptEl = document.getElementById('receipt-prompt');
    const nameEl = document.getElementById('receipt-file-name');

    if (previewImg) previewImg.src = event.target.result;
    if (nameEl) nameEl.textContent = file.name;
    if (promptEl) promptEl.classList.add('hidden');
    if (previewContainer) previewContainer.classList.remove('hidden');
    showToast('Payment screenshot attached!');
    setupIcons();
  };
  reader.readAsDataURL(file);
}

function removeReceipt(e) {
  if (e) e.stopPropagation();
  uploadedReceiptData = null;
  const fileInput = document.getElementById('receipt-file-input');
  const previewContainer = document.getElementById('receipt-preview-container');
  const promptEl = document.getElementById('receipt-prompt');

  if (fileInput) fileInput.value = '';
  if (previewContainer) previewContainer.classList.add('hidden');
  if (promptEl) promptEl.classList.remove('hidden');
  setupIcons();
}

// Modal Controls
let pendingCheckoutAfterAuth = false;
let isGuestCheckout = false;

function getSignedInCustomer() {
  return currentCustomer || (window.MokeCloud && typeof MokeCloud.getCurrentUser === 'function' ? MokeCloud.getCurrentUser() : null);
}

function continueAsGuest() {
  isGuestCheckout = true;
  setPendingCheckout(false);
  closeAuthModal();
  if (state.cart.length > 0) {
    setTimeout(() => openCheckoutModal(), 150);
  }
}

function setPendingCheckout(active) {
  pendingCheckoutAfterAuth = active;
  try {
    if (active) sessionStorage.setItem('moke_pending_checkout', '1');
    else sessionStorage.removeItem('moke_pending_checkout');
  } catch (e) {}
}

function hasPendingCheckout() {
  if (pendingCheckoutAfterAuth) return true;
  try { return sessionStorage.getItem('moke_pending_checkout') === '1'; } catch (e) { return false; }
}

function resumePendingCheckout() {
  if (!hasPendingCheckout() || !getSignedInCustomer()) return;
  setPendingCheckout(false);
  closeAuthModal();
  if (state.cart.length > 0) {
    setTimeout(() => openCheckoutModal(), 150);
  }
}

function openCheckoutModal() {
  if (state.cart.length === 0) {
    showToast(_t('cart.empty', 'Your shopping cart is currently empty.'));
    return;
  }

  const user = getSignedInCustomer();
  if (!user && !isGuestCheckout) {
    setPendingCheckout(true);
    closeCart();
    showToast('Please sign in or continue as guest to place your order.');
    openAuthModal('login');
    return;
  }
  
  closeCart();
  
  const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  
  if (checkoutItemCount) checkoutItemCount.textContent = totalCount === 1 ? `1 ${_t('cart.item1', 'item')}` : `${totalCount} ${_t('cart.items', 'items')}`;
  if (checkoutTotalVal) checkoutTotalVal.textContent = `${subtotal.toLocaleString()} ${_t('word.birr', 'Birr')}`;
  if (checkoutDeliveryText) {
    checkoutDeliveryText.textContent = _t('cart.freeDel', 'Free delivery on all orders');
  }

  const nameInput = document.getElementById('cust-name');
  if (nameInput && !nameInput.value.trim() && user && user.displayName) {
    nameInput.value = user.displayName;
  }
  const emailWrap = document.getElementById('cust-email-wrap');
  const emailInput = document.getElementById('cust-email');
  if (user) {
    if (emailWrap) emailWrap.classList.add('hidden');
    if (emailInput) {
      emailInput.required = false;
      emailInput.value = user.email || '';
    }
  } else {
    if (emailWrap) emailWrap.classList.remove('hidden');
    if (emailInput) {
      emailInput.required = true;
    }
  }
  
  if (checkoutModal) checkoutModal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  setupIcons();
}

function closeCheckoutModal() {
  if (checkoutModal) checkoutModal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

// Instant Telegram Order Alert
const TELEGRAM_BOT_TOKEN = '9071933156:AAERyqitbDOUJ8YFWD0cOiJ4_ojYlVW3ULY';
const TELEGRAM_CHAT_ID = '5414934283';

function notifyTelegramNewOrder(order, orderId) {
  try {
    const itemsText = (order.items || [])
      .map(i => `• ${i.quantity}x ${i.name}${i.color ? ` (${i.color})` : ''} — ${(i.price * i.quantity).toLocaleString()} Birr`)
      .join('\n');

    const lines = [
      '🛋️ *NEW MOKE FURNITURE ORDER*',
      `Order: #${String(orderId || '').slice(0, 8)}`,
      '',
      `👤 *Customer:* ${order.customerName}`,
      `📞 *Phone:* ${order.customerPhone}`,
      order.customerEmail ? `📧 *Email:* ${order.customerEmail}` : '',
      `📍 *Address:* ${order.customerAddress}`,
      order.notes ? `📝 *Notes:* ${order.notes}` : '',
      '',
      '📦 *Items:*',
      itemsText,
      '',
      `💰 *Total:* ${(order.subtotal || 0).toLocaleString()} Birr`,
      `🏦 *Payment:* ${order.paymentMethod}`,
      '',
      '👉 Verify receipt in Moke Studio:',
      'https://zonenate79-coder.github.io/test-moke-furniture/builder.html'
    ].filter(Boolean);

    fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: lines.join('\n'),
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      })
    }).catch(err => console.warn('Telegram notify note:', err));
  } catch (e) {
    console.warn('Telegram notify skipped:', e);
  }
}

// Direct In-Site Order & Cloud Receipt Verification (No Telegram needed)
async function handleCheckoutSubmit(e) {
  e.preventDefault();

  const user = getSignedInCustomer();
  if (!user && !isGuestCheckout) {
    setPendingCheckout(true);
    closeCheckoutModal();
    showToast('Please sign in or continue as guest to complete your order.');
    openAuthModal('login');
    return;
  }
  
  const nameInput = document.getElementById('cust-name');
  const emailInput = document.getElementById('cust-email');
  const phoneInput = document.getElementById('cust-phone');
  const addressInput = document.getElementById('cust-address');
  const notesInput = document.getElementById('cust-notes');
  const submitBtn = document.getElementById('checkout-submit-btn');

  const name = nameInput ? nameInput.value.trim() : '';
  const email = (emailInput ? emailInput.value.trim() : '') || (user ? user.email : '');
  const phone = phoneInput ? phoneInput.value.trim() : '';
  const address = addressInput ? addressInput.value.trim() : '';
  const notes = notesInput ? notesInput.value.trim() : '';
  
  if (!name || !email || !phone || !address) {
    alert('Please fill in your name, email, phone number, and delivery address.');
    return;
  }

  // Phone must be numbers only and start with 09
  if (!/^09\d{8,9}$/.test(phone)) {
    alert('⚠️ Phone number must start with 09 and contain only numbers (e.g. 0911234567).');
    if (phoneInput) { phoneInput.focus(); phoneInput.style.borderColor = '#ef4444'; }
    return;
  }
  if (phoneInput) phoneInput.style.borderColor = '';

  if (!uploadedReceiptData) {
    alert('⚠️ You must upload your payment screenshot before submitting. Please take a screenshot of your transfer and upload it.');
    const dropzone = document.getElementById('screenshot-dropzone');
    if (dropzone) {
      dropzone.style.borderColor = '#ef4444';
      dropzone.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => { dropzone.style.borderColor = ''; }, 3000);
    }
    return;
  }

  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> Submitting your order...`;
    setupIcons();
  }

  try {
    // 1. Shrink the receipt so it is saved inside the order
    let receiptUrl = '';
    if (window.MokeCloud && typeof MokeCloud.prepareReceipt === 'function') {
      receiptUrl = await MokeCloud.prepareReceipt(uploadedReceiptData.dataUrl);
    } else {
      throw new Error('Receipt upload is not available right now. Please refresh the page and try again.');
    }

    // 2. Prepare Order Object
    const orderPayload = {
      customerName: name,
      customerPhone: phone,
      customerAddress: address,
      notes: notes,
      customerEmail: email,
      userId: user ? user.uid : null,
      isGuest: !user,
      paymentMethod: currentPaymentMethod === 'cbe' ? 'CBE Bank' : 'Telebirr',
      paymentAccount: currentPaymentMethod === 'cbe' ? '1000412895347' : '0911223344',
      receiptUrl: receiptUrl || '',
      receiptName: uploadedReceiptData.name || 'Transfer_Screenshot.jpg',
      items: state.cart.map(i => ({ name: i.name, color: i.color, price: i.price, quantity: i.quantity, image: i.image })),
      subtotal: subtotal,
      status: 'pending',
      statusNote: 'Payment screenshot received. Studio team is verifying.'
    };

    // 3. Save to Firebase Cloud
    let orderId = null;
    if (window.MokeCloud && typeof MokeCloud.createCloudOrder === 'function') {
      orderId = await MokeCloud.createCloudOrder(orderPayload);
      if (!orderId) {
        throw new Error('We could not save your order. Please check your connection and try again.');
      }
    }
    if (!orderId) {
      orderId = 'ord_' + Date.now();
    }

    // 4. Send instant Telegram notification to Admin (non-blocking)
    notifyTelegramNewOrder(orderPayload, orderId);

    // 5. Save order ID to localStorage for this device & reveal Orders tracking button
    saveCustomerOrderId(orderId);
    updateOrdersButtonVisibility(true);

    // Also sync to local DB if available
    if (window.MokeDB) {
      MokeDB.createOrder({ ...orderPayload, id: orderId });
    }

    // Clear cart and reset receipt
    state.cart = [];
    saveCart();
    updateCartUI();
    closeCheckoutModal();
    removeReceipt();

    showToast('🎉 Order placed successfully! Studio verifying payment...');

    // Automatically open Customer Orders Modal so they immediately see their transaction & pending status
    setTimeout(() => {
      openOrdersModal();
    }, 400);

  } catch (err) {
    console.error('Checkout error:', err);
    alert('Error submitting order: ' + (err.message || err));
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i> Place Order`;
      setupIcons();
    }
  }
}

// =========================================================================
// CUSTOMER AUTHENTICATION (Firebase Auth)
// =========================================================================
let currentCustomer = null;

function initCustomerAuth() {
  if (window.MokeCloud && typeof MokeCloud.onAuthChange === 'function') {
    MokeCloud.onAuthChange((user) => {
      currentCustomer = user;
      updateAuthUI();
      if (user) {
        loadCustomerOrders();
        resumePendingCheckout();
      }
    });

    // Handle return from mobile Google redirect sign-in
    if (typeof MokeCloud.handleRedirectLogin === 'function') {
      MokeCloud.handleRedirectLogin((user) => {
        if (user) {
          currentCustomer = user;
          updateAuthUI();
          loadCustomerOrders();
          showToast('Signed in with Google!');
          resumePendingCheckout();
        }
      });
    }
  } else {
    updateAuthUI();
  }
}

function _t(key, fallback) {
  return (window.MokeI18N && typeof window.MokeI18N.t === 'function') ? window.MokeI18N.t(key, fallback) : fallback;
}

function updateAuthUI() {
  const container = document.getElementById('auth-header-container');
  const mobileAuthBtn = document.getElementById('mobile-auth-btn');

  if (!container) return;

  if (currentCustomer) {
    // Option 2: Clean & Minimalist — No name displayed on screen, discreet Log Out in corner
    container.innerHTML = `
      <button onclick="handleCustomerSignOut()" class="hidden md:flex h-9 text-[11px] font-semibold uppercase tracking-wider text-stone-700 hover:text-stone-950 px-3.5 rounded-full border border-stone-300/80 bg-white/80 hover:bg-white transition items-center gap-1.5 shadow-sm" title="Log Out">
        <i data-lucide="log-out" class="w-3.5 h-3.5 text-stone-400"></i>
        <span>${_t('nav.logout', 'Log Out')}</span>
      </button>
    `;
    if (mobileAuthBtn) {
      mobileAuthBtn.innerHTML = `<i data-lucide="log-out" class="w-4 h-4 text-stone-400"></i> ${_t('nav.logout', 'Log Out')}`;
      mobileAuthBtn.className = "text-left flex items-center gap-2 text-stone-400 hover:text-white font-medium";
      mobileAuthBtn.onclick = () => { toggleMobileMenu(); handleCustomerSignOut(); };
    }
  } else {
    container.innerHTML = `
      <button id="auth-btn" onclick="openAuthModal('login')" class="h-9 text-[11px] font-semibold uppercase tracking-wider text-stone-700 hover:text-stone-950 px-3 sm:px-3.5 rounded-full border border-stone-300/80 bg-white/80 hover:bg-white transition flex items-center gap-1.5 shadow-sm">
        <i data-lucide="user" class="w-3.5 h-3.5"></i>
        <span>${_t('nav.login', 'Log In')}</span>
      </button>
    `;
    if (mobileAuthBtn) {
      mobileAuthBtn.innerHTML = `<i data-lucide="user" class="w-4 h-4"></i> ${_t('nav.loginSignup', 'Log In / Sign Up')}`;
      mobileAuthBtn.className = "text-left flex items-center gap-2 text-amber-400 hover:text-amber-300 font-semibold";
      mobileAuthBtn.onclick = () => { toggleMobileMenu(); openAuthModal('login'); };
    }
  }
  setupIcons();
}

function openAuthModal(view = 'login') {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.remove('hidden');
  switchAuthView(view);
  document.body.classList.add('overflow-hidden');
  setupIcons();
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
  if (!getSignedInCustomer()) {
    setPendingCheckout(false);
  }
}

function openLegalModal(type) {
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  if (!modal || !titleEl || !bodyEl) return;

  if (type === 'privacy') {
    titleEl.textContent = _t('legal.privacyTitle', 'Privacy Policy');
    bodyEl.textContent = _t('legal.privacyBody', 'Moke Furniture collects only the details needed to process and deliver your order.');
  } else {
    titleEl.textContent = _t('legal.termsTitle', 'Terms of Service');
    bodyEl.textContent = _t('legal.termsBody', 'All orders are confirmed once full payment via CBE Bank or Telebirr is verified.');
  }
  modal.classList.remove('hidden');
  setupIcons();
}

function closeLegalModal() {
  const modal = document.getElementById('legal-modal');
  if (modal) modal.classList.add('hidden');
}

function switchAuthView(view) {
  const loginView = document.getElementById('auth-login-view');
  const signupView = document.getElementById('auth-signup-view');
  const forgotView = document.getElementById('auth-forgot-view');
  const heading = document.getElementById('auth-modal-heading');
  const sub = document.getElementById('auth-modal-sub');
  const tabs = document.getElementById('auth-mode-tabs');
  const tabLogin = document.getElementById('auth-tab-login');
  const tabSignup = document.getElementById('auth-tab-signup');
  const guestWrap = document.getElementById('auth-guest-wrap');
  
  if (loginView) loginView.classList.add('hidden');
  if (signupView) signupView.classList.add('hidden');
  if (forgotView) forgotView.classList.add('hidden');
  if (guestWrap) guestWrap.classList.toggle('hidden', view !== 'login');

  const activeCls = 'py-2 rounded-lg text-xs font-semibold uppercase tracking-wider bg-white text-stone-900 shadow-sm transition';
  const idleCls = 'py-2 rounded-lg text-xs font-semibold uppercase tracking-wider text-white/75 hover:text-white transition';

  if (view === 'login' && loginView) {
    loginView.classList.remove('hidden');
    if (tabs) tabs.classList.remove('hidden');
    if (tabLogin) tabLogin.className = activeCls;
    if (tabSignup) tabSignup.className = idleCls;
    if (heading) heading.textContent = _t('auth.welcome', 'Welcome Back');
    if (sub) sub.textContent = _t('auth.loginSub', 'Sign in to place orders and track delivery.');
  } else if (view === 'signup' && signupView) {
    signupView.classList.remove('hidden');
    if (tabs) tabs.classList.remove('hidden');
    if (tabLogin) tabLogin.className = idleCls;
    if (tabSignup) tabSignup.className = activeCls;
    if (heading) heading.textContent = _t('auth.signupTitle', 'Create Account');
    if (sub) sub.textContent = _t('auth.signupSub', 'Join Moke Furniture for easy ordering & tracking.');
  } else if (view === 'forgot' && forgotView) {
    forgotView.classList.remove('hidden');
    if (tabs) tabs.classList.add('hidden');
    if (heading) heading.textContent = _t('auth.forgotTitle', 'Reset Password');
    if (sub) sub.textContent = _t('auth.forgotSub', "Enter your email and we'll send a reset link.");
  }
  setupIcons();
}

function toggleAuthPass(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPass = input.type === 'password';
  input.type = isPass ? 'text' : 'password';
  if (btn) {
    btn.innerHTML = `<i data-lucide="${isPass ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
    setupIcons();
  }
}

async function handleCustomerLogin(e) {
  e.preventDefault();
  const email = document.getElementById('login-email')?.value.trim();
  const password = document.getElementById('login-password')?.value;
  const errEl = document.getElementById('login-error-msg');
  const btn = document.getElementById('login-submit-btn');

  if (errEl) errEl.classList.add('hidden');
  if (!password || password.length < 8) {
    if (errEl) {
      errEl.textContent = _t('auth.passErr', 'Password must be at least 8 characters.');
      errEl.classList.remove('hidden');
    }
    return;
  }
  if (btn) btn.disabled = true;

  try {
    if (!window.MokeCloud) throw new Error('Cloud services initializing, please retry.');
    await MokeCloud.signIn(email, password);
    closeAuthModal();
    showToast('Welcome back to Moke Furniture!');
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message || 'Login failed. Please check your credentials.';
      errEl.classList.remove('hidden');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleCustomerSignup(e) {
  e.preventDefault();
  const name = document.getElementById('signup-name')?.value.trim();
  const email = document.getElementById('signup-email')?.value.trim();
  const password = document.getElementById('signup-password')?.value;
  const agreeBox = document.getElementById('signup-agree');
  const errEl = document.getElementById('signup-error-msg');
  const btn = document.getElementById('signup-submit-btn');

  if (errEl) errEl.classList.add('hidden');
  if (!password || password.length < 8) {
    if (errEl) {
      errEl.textContent = _t('auth.passErr', 'Password must be at least 8 characters.');
      errEl.classList.remove('hidden');
    }
    return;
  }
  if (agreeBox && !agreeBox.checked) {
    if (errEl) {
      errEl.textContent = _t('auth.agreeErr', 'Please agree to the Terms of Service and Privacy Policy.');
      errEl.classList.remove('hidden');
    }
    return;
  }
  if (btn) btn.disabled = true;

  try {
    if (!window.MokeCloud) throw new Error('Cloud services initializing, please retry.');
    await MokeCloud.signUp(email, password, name);
    closeAuthModal();
    showToast(`Welcome, ${name || 'friend'}! Your account is ready.`);
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message || 'Signup failed. Please try again.';
      errEl.classList.remove('hidden');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleCustomerGoogleLogin() {
  try {
    if (!window.MokeCloud) throw new Error('Cloud services initializing, please retry.');
    await MokeCloud.signInWithGoogle();
    closeAuthModal();
    showToast('Signed in with Google!');
  } catch (err) {
    if (err.code === 'auth/popup-closed-by-user') return; // User closed popup, no error needed
    alert(err.message || 'Google sign-in was cancelled or failed.');
  }
}

async function handleCustomerResetPassword(e) {
  e.preventDefault();
  const email = document.getElementById('forgot-email')?.value.trim();
  const msgEl = document.getElementById('forgot-msg');
  const btn = document.getElementById('forgot-submit-btn');

  if (!email) return;
  if (btn) btn.disabled = true;

  try {
    if (!window.MokeCloud) throw new Error('Cloud services initializing.');
    await MokeCloud.sendPasswordReset(email);
    if (msgEl) {
      msgEl.className = 'text-xs p-2.5 rounded-xl text-center bg-emerald-50 text-emerald-700 border border-emerald-200 block';
      msgEl.textContent = 'Password reset email sent! Check your inbox.';
    }
  } catch (err) {
    if (msgEl) {
      msgEl.className = 'text-xs p-2.5 rounded-xl text-center bg-red-50 text-red-600 border border-red-200 block';
      msgEl.textContent = err.message || 'Could not send reset email.';
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleCustomerSignOut() {
  if (window.MokeCloud) {
    await MokeCloud.signOut();
  }
  showToast('Signed out successfully.');
}

// =========================================================================
// CUSTOMER ORDER TRACKING & LIVE VERIFICATION
// =========================================================================
let myOrdersListener = null;

function getSavedOrderIds() {
  try {
    return JSON.parse(localStorage.getItem('moke_customer_order_ids') || '[]');
  } catch (e) {
    return [];
  }
}

function saveCustomerOrderId(id) {
  const ids = getSavedOrderIds();
  if (!ids.includes(id)) {
    ids.unshift(id);
    localStorage.setItem('moke_customer_order_ids', JSON.stringify(ids));
  }
}

function openOrdersModal() {
  const modal = document.getElementById('customer-orders-modal');
  if (modal) modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  loadCustomerOrders();
  setupIcons();
}

function closeOrdersModal() {
  const modal = document.getElementById('customer-orders-modal');
  if (modal) modal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function initCustomerOrdersTracker() {
  loadCustomerOrders();
}

function updateOrdersButtonVisibility(hasOrders) {
  const deskBtn = document.getElementById('orders-btn');
  const mobBtn = document.getElementById('mobile-orders-btn');
  if (deskBtn) {
    deskBtn.classList.toggle('md:flex', Boolean(hasOrders));
  }
  if (mobBtn) {
    mobBtn.classList.toggle('hidden', !hasOrders);
    mobBtn.classList.toggle('flex', Boolean(hasOrders));
  }
}

function loadCustomerOrders() {
  const container = document.getElementById('customer-orders-list');
  const badge = document.getElementById('orders-badge');
  if (!container) return;

  const savedIds = getSavedOrderIds();
  const customerEmail = currentCustomer ? currentCustomer.email : null;

  if (typeof firebase === 'undefined' || !firebase.firestore) {
    // Offline or fallback to localStorage MokeDB
    const localOrders = (window.MokeDB ? MokeDB.getOrders() : []).filter(o => {
      return savedIds.includes(o.id) || (customerEmail && o.customerEmail === customerEmail);
    });
    updateOrdersButtonVisibility(localOrders.length > 0);
    renderCustomerOrdersList(localOrders);
    return;
  }

  const db = firebase.firestore();

  if (myOrdersListener) myOrdersListener();

  const unsubs = [];
  const byId = {};
  const byUid = {};
  const byEmail = {};

  const emit = () => {
    // Always include local saved transactions (critical for Guests and offline resilience)
    const localMap = {};
    if (window.MokeDB) {
      MokeDB.getOrders().forEach(o => {
        if (savedIds.includes(o.id) || (customerEmail && o.customerEmail === customerEmail)) {
          localMap[o.id] = o;
        }
      });
    }
    const merged = customerEmail
      ? { ...localMap, ...byId, ...byEmail, ...byUid }
      : { ...localMap, ...byId };
    const list = Object.values(merged);
    const hasPending = list.some(o => o.status === 'pending');

    updateOrdersButtonVisibility(list.length > 0);

    if (badge) {
      if (hasPending) badge.classList.remove('hidden');
      else badge.classList.add('hidden');
    }

    list.sort((x, y) => new Date(y.createdAt || 0) - new Date(x.createdAt || 0));
    window._myOrdersById = merged;
    renderCustomerOrdersList(list);
  };

  const fill = (target) => (snapshot) => {
    Object.keys(target).forEach(k => delete target[k]);
    snapshot.forEach(doc => { target[doc.id] = { id: doc.id, ...doc.data() }; });
    emit();
  };
  const warn = (err) => console.warn('Orders listener notice:', err);

  // Orders placed from this device
  savedIds.forEach(id => {
    unsubs.push(db.collection('orders').doc(id).onSnapshot((doc) => {
      if (doc.exists) byId[id] = { id: doc.id, ...doc.data() };
      else delete byId[id];
      emit();
    }, warn));
  });

  // Orders linked to the signed-in account
  if (currentCustomer && currentCustomer.uid) {
    unsubs.push(db.collection('orders').where('userId', '==', currentCustomer.uid).onSnapshot(fill(byUid), warn));
  }
  if (customerEmail) {
    unsubs.push(db.collection('orders').where('customerEmail', '==', customerEmail).onSnapshot(fill(byEmail), warn));
  }

  myOrdersListener = () => unsubs.forEach(u => { try { u(); } catch (e) {} });
  emit();
}

// Show a customer's own receipt in a simple full-screen viewer
function openReceiptViewer(orderId) {
  const o = (window._myOrdersById || {})[orderId];
  if (!o || !o.receiptUrl) return;

  const overlay = document.createElement('div');
  overlay.className = 'fixed inset-0 z-[60] bg-stone-900/80 backdrop-blur-sm flex items-center justify-center p-4';

  const wrap = document.createElement('div');
  wrap.className = 'relative max-w-lg w-full';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close receipt');
  closeBtn.className = 'absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-stone-900 shadow-lg text-lg leading-none flex items-center justify-center';
  closeBtn.textContent = '\u00d7';

  const img = document.createElement('img');
  img.alt = 'Payment receipt';
  img.className = 'w-full max-h-[85vh] object-contain rounded-xl bg-white';
  img.src = o.receiptUrl;

  wrap.appendChild(closeBtn);
  wrap.appendChild(img);
  overlay.appendChild(wrap);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target === closeBtn) overlay.remove();
  });
  document.body.appendChild(overlay);
}

function renderCustomerOrdersList(orders) {
  const container = document.getElementById('customer-orders-list');
  if (!container) return;

  if (!orders || orders.length === 0) {
    container.innerHTML = `
      <div class="text-center py-12 px-4 bg-stone-50 rounded-2xl border border-stone-200">
        <i data-lucide="package-open" class="w-12 h-12 text-stone-300 mx-auto mb-3"></i>
        <h4 class="text-xl font-serif text-stone-900">No orders yet</h4>
        <p class="text-xs text-stone-500 mt-1 max-w-sm mx-auto">When you order handcrafted pieces and upload your payment proof, you can track studio approval here in real time.</p>
      </div>
    `;
    setupIcons();
    return;
  }

  container.innerHTML = orders.map(order => {
    const isApproved = order.status === 'approved';
    const isRejected = order.status === 'rejected';
    const isPending = !isApproved && !isRejected;

    let statusBadge = '';
    let statusBanner = '';

    if (isPending) {
      statusBadge = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-amber-100 text-amber-900">
        <span class="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse"></span> Pending verification
      </span>`;
      statusBanner = `
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
          <i data-lucide="clock" class="w-4 h-4 text-amber-700 shrink-0 mt-0.5"></i>
          <div>
            <strong class="font-semibold">Receipt received</strong>
            <p class="text-[11px] text-amber-800 mt-0.5">We are checking your transfer. This page updates automatically once your order is confirmed.</p>
          </div>
        </div>
      `;
    } else if (isApproved) {
      statusBadge = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-emerald-100 text-emerald-800">
        <i data-lucide="check" class="w-3 h-3"></i> Confirmed
      </span>`;
      statusBanner = `
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-950 flex items-start gap-2.5">
          <i data-lucide="check-circle" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i>
          <div>
            <strong class="font-semibold text-emerald-900">Order confirmed</strong>
            <p class="text-[11px] text-emerald-800 mt-0.5">${order.statusNote || 'We will contact you soon on your phone to arrange delivery.'}</p>
          </div>
        </div>
      `;
    } else {
      statusBadge = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-red-100 text-red-800">
        <i data-lucide="x" class="w-3 h-3"></i> Not verified
      </span>`;
      statusBanner = `
        <div class="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-950 flex items-start gap-2.5">
          <i data-lucide="alert-triangle" class="w-4 h-4 text-red-600 shrink-0 mt-0.5"></i>
          <div>
            <strong class="font-semibold text-red-900">Payment could not be verified</strong>
            <p class="text-[11px] text-red-800 mt-0.5">${order.statusNote || 'We could not confirm your transfer. Please check it and contact our team.'}</p>
          </div>
        </div>
      `;
    }

    // Progress steps: Placed -> Payment check -> Confirmed
    const stepDone = 'bg-stone-900 text-white';
    const stepNow = 'bg-amber-700 text-white ring-4 ring-amber-100';
    const stepOff = 'bg-stone-200 text-stone-400';
    const s1 = stepDone;
    const s2 = isPending ? stepNow : (isApproved ? stepDone : 'bg-red-600 text-white');
    const s3 = isApproved ? stepDone : stepOff;
    const line2 = isApproved ? 'bg-stone-900' : 'bg-stone-200';
    const steps = `
      <div class="flex items-center">
        <div class="flex flex-col items-center gap-1 w-16">
          <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${s1}">1</span>
          <span class="text-[10px] text-stone-500">Placed</span>
        </div>
        <div class="flex-1 h-0.5 -mt-4 ${isPending || isApproved || isRejected ? 'bg-stone-900' : 'bg-stone-200'}"></div>
        <div class="flex flex-col items-center gap-1 w-16">
          <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${s2}">2</span>
          <span class="text-[10px] text-stone-500">Payment</span>
        </div>
        <div class="flex-1 h-0.5 -mt-4 ${line2}"></div>
        <div class="flex flex-col items-center gap-1 w-16">
          <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold ${s3}">3</span>
          <span class="text-[10px] text-stone-500">Confirmed</span>
        </div>
      </div>
    `;

    const itemsList = (order.items || []).map(i => `
      <div class="flex items-center justify-between text-sm py-2">
        <span class="text-stone-700">${i.quantity} &times; ${i.name} <span class="text-stone-400">(${i.color || 'Standard'})</span></span>
        <span class="font-medium text-stone-900 whitespace-nowrap ml-3">${(i.price * i.quantity).toLocaleString()} Birr</span>
      </div>
    `).join('');

    const formattedDate = order.createdAt ? new Date(order.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Recent';

    return `
      <div class="p-5 bg-white rounded-2xl border border-stone-200 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-[10px] text-stone-400 uppercase tracking-widest font-semibold block">Order #${order.id.slice(0, 8)}</span>
            <span class="text-xs text-stone-500">${formattedDate}</span>
          </div>
          <div>${statusBadge}</div>
        </div>

        ${steps}

        ${statusBanner}

        <div>
          <div class="text-[10px] text-stone-400 uppercase tracking-widest font-semibold mb-1">Pieces ordered</div>
          <div class="divide-y divide-stone-100">${itemsList}</div>
          <div class="flex justify-between items-baseline pt-3 mt-1 border-t border-stone-200">
            <span class="text-sm font-semibold text-stone-900">Total</span>
            <span class="text-lg font-semibold text-stone-900">${(order.subtotal || 0).toLocaleString()} Birr</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between text-xs text-stone-600 gap-2">
          <div>
            <span class="font-medium text-stone-800">Paid by:</span> ${order.paymentMethod || 'Bank transfer'}
          </div>
          ${order.receiptUrl ? `
            <button type="button" onclick="openReceiptViewer('${order.id}')" class="inline-flex items-center gap-1 text-amber-800 hover:underline font-medium">
              <i data-lucide="image" class="w-3.5 h-3.5"></i> View receipt
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  setupIcons();
}

// Option B: Set Section Filter (e.g. sofas -> leather)
function setSectionFilter(category, filterValue) {
  if (!sectionState[category]) return;

  sectionState[category].filter = filterValue;
  sectionState[category].isExpanded = false; // reset to 3 items when filter changes

  // Update chip styles for this section
  const chips = document.querySelectorAll(`.${category}-chip`);
  chips.forEach(chip => {
    chip.classList.remove('bg-stone-900', 'text-white', 'border-stone-900');
    chip.classList.add('bg-white', 'text-stone-700', 'border-stone-200');
  });

  const activeChip = Array.from(chips).find(c => c.getAttribute('onclick')?.includes(`'${filterValue}'`));
  if (activeChip) {
    activeChip.classList.remove('bg-white', 'text-stone-700', 'border-stone-200');
    activeChip.classList.add('bg-stone-900', 'text-white', 'border-stone-900');
  }

  renderSection(category);
}

// Toggle Section Expand / Collapse
function toggleSectionExpand(category) {
  if (!sectionState[category]) return;

  sectionState[category].isExpanded = !sectionState[category].isExpanded;
  renderSection(category);

  // If collapsed, smoothly scroll back to the section title
  if (!sectionState[category].isExpanded) {
    const sectionEl = document.getElementById(category);
    if (sectionEl) {
      sectionEl.scrollIntoView({ behavior: 'smooth' });
    }
  }
}

const PRICE_SLIDER_MIN = 5000;
const PRICE_SLIDER_MAX = 100000;

function getPriceBounds() {
  const minEl = document.getElementById('search-filter-price-min');
  const maxEl = document.getElementById('search-filter-price-max');
  const minVal = minEl ? Number(minEl.value) : PRICE_SLIDER_MIN;
  const maxVal = maxEl ? Number(maxEl.value) : PRICE_SLIDER_MAX;
  const min = minVal > PRICE_SLIDER_MIN ? minVal : null;
  const max = maxVal < PRICE_SLIDER_MAX ? maxVal : null;
  return { min, max, minVal, maxVal, active: min !== null || max !== null };
}

function syncPriceSliderUI() {
  const minEl = document.getElementById('search-filter-price-min');
  const maxEl = document.getElementById('search-filter-price-max');
  const fillEl = document.getElementById('price-slider-fill');
  const dispEl = document.getElementById('price-range-display');
  if (!minEl || !maxEl) return;

  const minVal = Number(minEl.value);
  const maxVal = Number(maxEl.value);
  const span = PRICE_SLIDER_MAX - PRICE_SLIDER_MIN;
  const leftPct = ((minVal - PRICE_SLIDER_MIN) / span) * 100;
  const rightPct = ((PRICE_SLIDER_MAX - maxVal) / span) * 100;

  if (fillEl) {
    fillEl.style.left = leftPct + '%';
    fillEl.style.right = rightPct + '%';
  }
  if (dispEl) {
    const maxStr = maxVal >= PRICE_SLIDER_MAX ? '100,000+' : maxVal.toLocaleString();
    dispEl.textContent = `${minVal.toLocaleString()} – ${maxStr}`;
  }
}

function onPriceSliderInput(which) {
  const minEl = document.getElementById('search-filter-price-min');
  const maxEl = document.getElementById('search-filter-price-max');
  if (!minEl || !maxEl) return;

  let minVal = Number(minEl.value);
  let maxVal = Number(maxEl.value);
  const gap = 1000;

  if (minVal > maxVal - gap) {
    if (which === 'min') {
      minVal = Math.max(PRICE_SLIDER_MIN, maxVal - gap);
      minEl.value = String(minVal);
    } else {
      maxVal = Math.min(PRICE_SLIDER_MAX, minVal + gap);
      maxEl.value = String(maxVal);
    }
  }
  syncPriceSliderUI();
  handleFurnitureSearch();
}

function renderAllSections() {
  activeProducts = getCatalogProducts();
  renderSection('sofas');
  renderSection('chairs');
  renderSection('tables');
  const searchInput = document.getElementById('furniture-search-input');
  const catFilter = document.getElementById('search-filter-category')?.value || 'all';
  const priceBounds = getPriceBounds();
  const sortFilter = document.getElementById('search-filter-sort')?.value || 'featured';
  if ((searchInput && searchInput.value.trim()) || catFilter !== 'all' || priceBounds.active || sortFilter !== 'featured') {
    handleFurnitureSearch(searchInput ? searchInput.value : '');
  }
}

const BROKEN_IMAGE_MAP = {
  'images/custom-sofa-paw.jpg': 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
  'images/custom-chair-nordic.jpg': 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1580481077195-c228c4074751?auto=format&fit=crop&w=800&q=80': 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1519947486511-46149fa0a25a?auto=format&fit=crop&w=800&q=80': 'https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=800&q=80'
};

function resolvePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const t = url.trim();
  return BROKEN_IMAGE_MAP[t] || t;
}

function getProductPhotos(product) {
  if (!product) return [];
  const extras = Array.isArray(product.images) ? product.images : [];
  const base = [product.image, ...extras]
    .map(resolvePhotoUrl)
    .filter((u, idx, arr) => u && arr.indexOf(u) === idx);
  if (base.length <= 1 && typeof productsData !== 'undefined') {
    const seed = productsData.find(x => x.id === product.id);
    if (seed && Array.isArray(seed.images) && seed.images.length > 1) {
      return [product.image || seed.image, ...seed.images]
        .map(resolvePhotoUrl)
        .filter((u, idx, arr) => u && arr.indexOf(u) === idx);
    }
  }
  return base;
}

function renderProductCard(product) {
  const discount = product.originalPrice ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : null;

  return `
    <div class="group flex flex-col bg-white rounded-xl sm:rounded-2xl overflow-hidden border border-stone-200/80 hover:border-stone-400 transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
      <!-- Image Container -->
      <div class="relative w-full aspect-[4/3] bg-stone-100 overflow-hidden cursor-pointer" onclick="openQuickView('${product.id}', 0)">
        <img 
          src="${resolvePhotoUrl(product.image)}" 
          alt="${escapeHtml(product.name)}" 
          loading="lazy"
          class="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
        />
        
        <!-- Badges -->
        <div class="absolute top-2 left-2 sm:top-3.5 sm:left-3.5 flex flex-col gap-1 z-10">
          ${product.tag ? `
            <span class="px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-medium tracking-wide uppercase bg-white/95 backdrop-blur-sm text-stone-900 rounded-full shadow-sm">
              ${escapeHtml(product.tag)}
            </span>
          ` : ''}
          ${discount ? `
            <span class="px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-semibold tracking-wide uppercase bg-amber-800 text-white rounded-full shadow-sm w-fit">
              ${_t('word.save', 'Save')} ${discount}%
            </span>
          ` : ''}
        </div>

        <!-- Quick View Hover Button (Desktop Only) -->
        <div class="hidden sm:flex absolute inset-x-4 bottom-4 z-10 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 gap-2">
          <button 
            onclick="event.stopPropagation(); openQuickView('${product.id}', 0)"
            class="flex-1 py-2.5 px-4 bg-white/95 hover:bg-white text-stone-900 text-xs font-medium uppercase tracking-wider rounded-xl backdrop-blur-sm shadow-md transition flex items-center justify-center gap-1.5">
            <i data-lucide="eye" class="w-3.5 h-3.5"></i> ${_t('qv.quickView', 'Quick View')}
          </button>
          <button 
            onclick="event.stopPropagation(); quickAddToCart('${product.id}', this)"
            class="p-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl shadow-md transition" 
            title="Add to Bag">
            <i data-lucide="shopping-bag" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <!-- Content (Clean & Shrunk) -->
      <div class="p-2.5 sm:p-4 flex flex-col flex-grow justify-between">
        <div>
          <!-- Title -->
          <h3 
            onclick="openQuickView('${product.id}', 0)"
            class="font-serif text-xs sm:text-base text-stone-900 font-normal leading-tight sm:leading-snug hover:text-amber-900 transition cursor-pointer mb-1 line-clamp-1">
            ${escapeHtml(product.name)}
          </h3>
          ${product.sofaConfig === '4piece' ? `<p class="text-[9px] sm:text-[11px] font-medium text-amber-800 mb-1 truncate">${_t('qv.setBadge', 'Full 4-Piece Set (3+2+1+1)')}</p>` : ''}
        </div>

        <!-- Bottom Row: Clean Price + Web App Only (+) Button -->
        <div class="pt-1.5 sm:pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
          <div class="flex items-baseline gap-1.5 sm:gap-2 min-w-0 flex-wrap">
            <span class="text-xs sm:text-base font-semibold text-stone-900">${product.price.toLocaleString()} ${_t('word.birr', 'Birr')}</span>
            ${product.originalPrice ? `
              <span class="text-[10px] sm:text-xs text-stone-400 line-through">${product.originalPrice.toLocaleString()} ${_t('word.birr', 'Birr')}</span>
            ` : ''}
          </div>
          <button
            type="button"
            onclick="event.stopPropagation(); quickAddToCart('${product.id}', this)"
            class="flex sm:hidden shrink-0 w-7 h-7 rounded-full bg-stone-900 hover:bg-amber-800 active:scale-90 text-white items-center justify-center shadow-sm transition"
            title="Add to Cart"
            aria-label="Add ${escapeHtml(product.name)} to cart">
            <i data-lucide="plus" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// SMART SEARCH: Recent Searches, Live Suggestions & Typo Tolerance
// =========================================================================
const RECENT_SEARCHES_KEY = 'moke_recent_searches';

function normalizeSearchStr(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u1200-\u137F\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistance(a, b) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 2) return 99;
  const dp = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    let minRow = dp[i][0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < minRow) minRow = val;
    }
    if (minRow > 2) return 99;
  }
  return dp[la][lb];
}

function scoreFurnitureMatch(product, rawQuery) {
  const q = normalizeSearchStr(rawQuery);
  if (!q) return { score: 1, fuzzy: false };

  const nameNorm = normalizeSearchStr(product.name);
  const fullNorm = normalizeSearchStr([product.name, product.category, product.material, product.tag, product.filterTag, product.description].filter(Boolean).join(' '));

  // Direct substring match (highest priority)
  if (nameNorm.startsWith(q)) return { score: 120, fuzzy: false };
  if (nameNorm.includes(q)) return { score: 100, fuzzy: false };
  if (fullNorm.includes(q)) return { score: 80, fuzzy: false };

  // Token + Typo-forgiving match
  const qTokens = q.split(' ').filter(t => t.length >= 2);
  if (qTokens.length === 0) return { score: 0, fuzzy: false };

  const nameWords = nameNorm.split(' ').filter(Boolean);
  const fullWords = fullNorm.split(' ').filter(Boolean);

  let totalScore = 0;
  let usedFuzzy = false;

  for (const tok of qTokens) {
    let bestTok = 0;
    let tokFuzzy = false;
    const maxDist = tok.length >= 6 ? 2 : (tok.length >= 3 ? 1 : 0);

    for (const w of fullWords) {
      if (w === tok) { bestTok = Math.max(bestTok, nameWords.includes(w) ? 45 : 30); break; }
      if (w.startsWith(tok)) { bestTok = Math.max(bestTok, nameWords.includes(w) ? 38 : 24); continue; }
      if (tok.startsWith(w) && w.length >= 3) { bestTok = Math.max(bestTok, 22); continue; }
      if (maxDist > 0) {
        const d = editDistance(tok, w);
        if (d <= maxDist) {
          const pts = (d === 1 ? 20 : 12) + (nameWords.includes(w) ? 8 : 0);
          if (pts > bestTok) {
            bestTok = pts;
            tokFuzzy = true;
          }
        }
      }
    }
    if (bestTok === 0) return { score: 0, fuzzy: false };
    totalScore += bestTok;
    if (tokFuzzy) usedFuzzy = true;
  }

  return { score: totalScore, fuzzy: usedFuzzy };
}

function getRecentSearches() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(s => typeof s === 'string' && s.trim()) : [];
  } catch (e) {
    return [];
  }
}

function saveRecentSearch(term) {
  const clean = String(term || '').trim();
  if (clean.length < 2) return;
  const list = getRecentSearches().filter(x => x.toLowerCase() !== clean.toLowerCase());
  list.unshift(clean);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list.slice(0, 6)));
  } catch (e) {}
}

function removeRecentSearch(term, ev) {
  if (ev) ev.stopPropagation();
  const list = getRecentSearches().filter(x => x.toLowerCase() !== String(term || '').toLowerCase());
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  } catch (e) {}
  const input = document.getElementById('furniture-search-input');
  renderSearchDropdown(input ? input.value : '');
}

function clearAllRecentSearches(ev) {
  if (ev) ev.stopPropagation();
  try { localStorage.removeItem(RECENT_SEARCHES_KEY); } catch (e) {}
  const input = document.getElementById('furniture-search-input');
  renderSearchDropdown(input ? input.value : '');
}

function applySearchSuggestion(term) {
  const input = document.getElementById('furniture-search-input');
  if (input) input.value = term;
  saveRecentSearch(term);
  hideSearchDropdown();
  handleFurnitureSearch(term);
  const res = document.getElementById('furniture-search-results');
  if (res) res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideSearchDropdown() {
  const dd = document.getElementById('furniture-search-dropdown');
  if (dd) dd.classList.add('hidden');
}

function renderSearchDropdown(rawQuery) {
  const dd = document.getElementById('furniture-search-dropdown');
  if (!dd) return;
  const query = String(rawQuery || '').trim();
  const recent = getRecentSearches();

  if (!query) {
    if (recent.length === 0) {
      // Show helpful quick chips when no history yet
      const starters = ['Sofas', 'Bouclé', 'Velvet', 'Dining Table', 'Oak Chair'];
      dd.innerHTML = `
        <div class="p-3.5 sm:p-4">
          <p class="text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-2">${_t('search.popular', 'Popular Searches')}</p>
          <div class="flex flex-wrap gap-1.5">
            ${starters.map(s => `<button type="button" onclick="applySearchSuggestion('${escapeHtml(s)}')" class="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-xs font-medium text-stone-700 transition flex items-center gap-1"><i data-lucide="search" class="w-3 h-3 text-stone-400"></i> ${escapeHtml(s)}</button>`).join('')}
          </div>
        </div>
      `;
    } else {
      dd.innerHTML = `
        <div class="p-3.5 sm:p-4">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[10px] font-semibold uppercase tracking-wider text-stone-400">${_t('search.recent', 'Recent Searches')}</span>
            <button type="button" onclick="clearAllRecentSearches(event)" class="text-[11px] font-medium text-amber-800 hover:underline">${_t('search.clearHistory', 'Clear')}</button>
          </div>
          <div class="space-y-1">
            ${recent.map(term => `
              <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-stone-100/80 transition cursor-pointer" onclick="applySearchSuggestion('${escapeHtml(term).replace(/'/g, "\\'")}')">
                <span class="flex items-center gap-2 text-xs text-stone-700 min-w-0 truncate">
                  <i data-lucide="clock" class="w-3.5 h-3.5 text-stone-400 shrink-0"></i>
                  <span class="truncate">${escapeHtml(term)}</span>
                </span>
                <button type="button" onclick="removeRecentSearch('${escapeHtml(term).replace(/'/g, "\\'")}', event)" class="p-1 text-stone-400 hover:text-stone-800 rounded-full" aria-label="Remove search history item">
                  <i data-lucide="x" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    dd.classList.remove('hidden');
    setupIcons();
    return;
  }

  // Suggestions while typing (exact + typo-tolerant)
  const scored = activeProducts
    .filter(p => p.hidden !== true)
    .map(p => ({ p, ...scoreFurnitureMatch(p, query) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const keywordPool = ['Sofas', 'Chairs', 'Tables', 'Velvet', 'Bouclé', 'Leather', 'Linen', 'Walnut', 'White Oak', 'Travertine', 'Full 4-Piece Set'];
  const kwMatches = keywordPool.filter(kw => {
    const kn = normalizeSearchStr(kw);
    const qn = normalizeSearchStr(query);
    return kn.includes(qn) || (qn.length >= 3 && editDistance(qn, kn.split(' ')[0]) <= 1);
  }).slice(0, 3);

  if (scored.length === 0 && kwMatches.length === 0) {
    dd.classList.add('hidden');
    return;
  }

  dd.innerHTML = `
    <div class="p-2.5 sm:p-3 space-y-2">
      ${kwMatches.length ? `
        <div class="flex flex-wrap gap-1.5 px-1.5 pt-0.5">
          ${kwMatches.map(kw => `<button type="button" onclick="applySearchSuggestion('${escapeHtml(kw)}')" class="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 text-[11px] font-medium transition flex items-center gap-1"><i data-lucide="search" class="w-3 h-3"></i> ${escapeHtml(kw)}</button>`).join('')}
        </div>
      ` : ''}
      ${scored.length ? `
        <div class="divide-y divide-stone-100">
          ${scored.map(({ p, fuzzy }) => `
            <button type="button" onclick="hideSearchDropdown(); saveRecentSearch('${escapeHtml(p.name).replace(/'/g, "\\'")}'); openQuickView('${p.id}', 0);" class="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-stone-50 transition text-left">
              <img src="${resolvePhotoUrl(p.image)}" alt="" class="w-10 h-10 rounded-lg object-cover bg-stone-100 shrink-0" />
              <div class="min-w-0 flex-1">
                <p class="font-serif text-sm text-stone-900 truncate">${escapeHtml(p.name)}</p>
                <p class="text-[11px] text-stone-500 truncate">${_t('cat.' + p.category, p.category)}${fuzzy ? ' · closest match' : ''}</p>
              </div>
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
  dd.classList.remove('hidden');
  setupIcons();
}

function handleFurnitureSearch(rawQuery) {
  const inputEl = document.getElementById('furniture-search-input');
  const queryText = rawQuery !== undefined ? String(rawQuery) : (inputEl ? inputEl.value : '');
  const query = queryText.trim().toLowerCase();

  const category = document.getElementById('search-filter-category')?.value || 'all';
  const priceBounds = getPriceBounds();
  const sortBy = document.getElementById('search-filter-sort')?.value || 'featured';

  const resultsWrap = document.getElementById('furniture-search-results');
  const gridEl = document.getElementById('furniture-search-grid');
  const countEl = document.getElementById('furniture-search-count');
  const clearBtn = document.getElementById('furniture-search-clear');
  const textClearBtn = document.getElementById('furniture-search-text-clear');
  const chipsEl = document.getElementById('furniture-active-chips');
  if (!resultsWrap || !gridEl) return;

  const hasActiveFilter = Boolean(query) || category !== 'all' || priceBounds.active || sortBy !== 'featured';
  updateSearchFilterBadge();

  if (textClearBtn) textClearBtn.classList.toggle('hidden', !query);
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !hasActiveFilter);
    clearBtn.classList.toggle('inline-flex', hasActiveFilter);
  }

  if (!hasActiveFilter) {
    resultsWrap.classList.add('hidden');
    gridEl.innerHTML = '';
    if (chipsEl) chipsEl.innerHTML = '';
    return;
  }

  resultsWrap.classList.remove('hidden');

  if (chipsEl) {
    const chips = [];
    if (query) {
      chips.push(`<button type="button" onclick="clearSearchTextOnly()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-900 text-white text-[11px] font-medium hover:bg-amber-800 transition">"${escapeHtml(queryText.trim())}" <i data-lucide="x" class="w-3 h-3"></i></button>`);
    }
    if (category !== 'all') {
      const catEl = document.getElementById('search-filter-category');
      const catLabel = catEl ? catEl.options[catEl.selectedIndex].text : category;
      chips.push(`<button type="button" onclick="resetSingleFilter('category')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium hover:bg-amber-100 transition">${escapeHtml(catLabel)} <i data-lucide="x" class="w-3 h-3"></i></button>`);
    }
    if (priceBounds.active) {
      const unit = _t('word.birr', 'Birr');
      const priceLabel = (priceBounds.min !== null && priceBounds.max !== null)
        ? `${priceBounds.min.toLocaleString()} – ${priceBounds.max.toLocaleString()} ${unit}`
        : (priceBounds.min !== null ? `From ${priceBounds.min.toLocaleString()} ${unit}` : `Up to ${priceBounds.max.toLocaleString()} ${unit}`);
      chips.push(`<button type="button" onclick="resetSingleFilter('price')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium hover:bg-amber-100 transition">${escapeHtml(priceLabel)} <i data-lucide="x" class="w-3 h-3"></i></button>`);
    }
    if (sortBy !== 'featured') {
      const sortEl = document.getElementById('search-filter-sort');
      const sortLabel = sortEl ? sortEl.options[sortEl.selectedIndex].text : sortBy;
      chips.push(`<button type="button" onclick="resetSingleFilter('sort')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-medium hover:bg-stone-200 transition">${escapeHtml(sortLabel)} <i data-lucide="x" class="w-3 h-3"></i></button>`);
    }
    chipsEl.innerHTML = chips.join('');
  }

  let hasFuzzyOnly = false;
  let scoredMatches = activeProducts
    .filter(p => {
      if (p.hidden === true) return false;
      if (category !== 'all' && p.category !== category) return false;

      const price = Number(p.price) || 0;
      if (priceBounds.min !== null && price < priceBounds.min) return false;
      if (priceBounds.max !== null && price > priceBounds.max) return false;
      return true;
    })
    .map(p => {
      if (!query) return { product: p, score: 1, fuzzy: false };
      const res = scoreFurnitureMatch(p, query);
      return { product: p, score: res.score, fuzzy: res.fuzzy };
    })
    .filter(item => item.score > 0);

  if (query && scoredMatches.length > 0 && scoredMatches.every(m => m.fuzzy)) {
    hasFuzzyOnly = true;
  }

  if (query && sortBy === 'featured') {
    scoredMatches.sort((a, b) => b.score - a.score);
  }

  let matches = scoredMatches.map(m => m.product);

  if (sortBy === 'price-asc') {
    matches = [...matches].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  } else if (sortBy === 'price-desc') {
    matches = [...matches].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  } else if (sortBy === 'rating') {
    matches = [...matches].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  }

  if (countEl) {
    const label = query ? ` for "${queryText.trim()}"` : '';
    const fuzzyNote = hasFuzzyOnly ? ' (closest match)' : '';
    countEl.textContent = `${matches.length} ${matches.length === 1 ? 'piece' : 'pieces'} found${label}${fuzzyNote}`;
  }

  if (matches.length === 0) {
    gridEl.innerHTML = `
      <div class="col-span-full py-10 text-center bg-white rounded-2xl border border-stone-200">
        <p class="font-serif text-xl text-stone-800 mb-1">No matching furniture found</p>
        <p class="text-xs text-stone-500">Try adjusting your search or filters.</p>
      </div>
    `;
  } else {
    gridEl.innerHTML = matches.map(renderProductCard).join('');
  }
  setupIcons();
}

function submitFurnitureSearch() {
  const input = document.getElementById('furniture-search-input');
  const category = document.getElementById('search-filter-category')?.value || 'all';
  const priceBounds = getPriceBounds();
  const sortBy = document.getElementById('search-filter-sort')?.value || 'featured';
  const val = input ? input.value.trim() : '';

  if (!val && category === 'all' && !priceBounds.active && sortBy === 'featured') {
    if (input) input.focus();
    return;
  }
  if (val) saveRecentSearch(val);
  hideSearchDropdown();
  handleFurnitureSearch(val);
  const res = document.getElementById('furniture-search-results');
  if (res) res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function toggleSearchFilterPanel(forceState) {
  const panel = document.getElementById('search-filter-panel');
  const btn = document.getElementById('search-filter-toggle');
  if (!panel) return;
  const shouldOpen = typeof forceState === 'boolean' ? forceState : panel.classList.contains('hidden');
  if (shouldOpen) hideSearchDropdown();
  panel.classList.toggle('hidden', !shouldOpen);
  if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
}

function updateSearchFilterBadge() {
  const badge = document.getElementById('search-filter-badge');
  const btn = document.getElementById('search-filter-toggle');
  if (!badge) return;
  const category = document.getElementById('search-filter-category')?.value || 'all';
  const priceBounds = getPriceBounds();
  const sortBy = document.getElementById('search-filter-sort')?.value || 'featured';
  const count = (category !== 'all' ? 1 : 0) + (priceBounds.active ? 1 : 0) + (sortBy !== 'featured' ? 1 : 0);

  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
  if (btn) {
    btn.classList.toggle('bg-amber-50', count > 0);
    btn.classList.toggle('text-amber-900', count > 0);
    btn.classList.toggle('bg-stone-100', count === 0);
    btn.classList.toggle('text-stone-700', count === 0);
  }
}

document.addEventListener('click', (e) => {
  const panel = document.getElementById('search-filter-panel');
  const btn = document.getElementById('search-filter-toggle');
  if (panel && !panel.classList.contains('hidden') && !panel.contains(e.target) && (!btn || !btn.contains(e.target))) {
    toggleSearchFilterPanel(false);
  }
  const dd = document.getElementById('furniture-search-dropdown');
  const input = document.getElementById('furniture-search-input');
  if (dd && !dd.classList.contains('hidden') && !dd.contains(e.target) && (!input || !input.contains(e.target))) {
    hideSearchDropdown();
  }
});

function clearSearchTextOnly() {
  const input = document.getElementById('furniture-search-input');
  if (input) {
    input.value = '';
    input.focus();
  }
  handleFurnitureSearch('');
}

function resetSingleFilter(type) {
  if (type === 'category') {
    const el = document.getElementById('search-filter-category');
    if (el) el.value = 'all';
  } else if (type === 'price') {
    const minEl = document.getElementById('search-filter-price-min');
    const maxEl = document.getElementById('search-filter-price-max');
    if (minEl) minEl.value = String(PRICE_SLIDER_MIN);
    if (maxEl) maxEl.value = String(PRICE_SLIDER_MAX);
    syncPriceSliderUI();
  } else if (type === 'sort') {
    const el = document.getElementById('search-filter-sort');
    if (el) el.value = 'featured';
  }
  handleFurnitureSearch();
}

function clearFurnitureSearch() {
  const input = document.getElementById('furniture-search-input');
  const catEl = document.getElementById('search-filter-category');
  const minEl = document.getElementById('search-filter-price-min');
  const maxEl = document.getElementById('search-filter-price-max');
  const sortEl = document.getElementById('search-filter-sort');
  if (catEl) catEl.value = 'all';
  if (minEl) minEl.value = String(PRICE_SLIDER_MIN);
  if (maxEl) maxEl.value = String(PRICE_SLIDER_MAX);
  syncPriceSliderUI();
  if (sortEl) sortEl.value = 'featured';
  if (input) {
    input.value = '';
    input.focus();
  }
  handleFurnitureSearch('');
}

// Render Single Section
function renderSection(category) {
  const gridEl = document.getElementById(`${category}-grid`);
  const seeMoreEl = document.getElementById(`${category}-see-more`);
  if (!gridEl) return;

  const currentFilter = sectionState[category].filter;
  const isExpanded = sectionState[category].isExpanded;
  const limit = sectionState[category].limit;

  // Always pull from activeProducts (includes custom added/modified pieces)
  // Filter out hidden products
  const items = activeProducts.filter(p => {
    if (p.category !== category) return false;
    if (p.hidden === true) return false;
    if (currentFilter === 'all') return true;
    return p.filterTag === currentFilter;
  });

  if (items.length === 0) {
    gridEl.innerHTML = `
      <div class="col-span-full py-12 text-center text-stone-400">
        <p class="font-serif text-lg text-stone-700 mb-1">${_t('empty.material', 'No pieces found in this material')}</p>
        <button onclick="setSectionFilter('${category}', 'all')" class="text-xs uppercase tracking-wider text-amber-900 font-semibold underline mt-2">
          ${_t('empty.viewAll', 'View all')} ${_t('cat.' + category, category)}
        </button>
      </div>
    `;
    if (seeMoreEl) seeMoreEl.innerHTML = '';
    setupIcons();
    return;
  }

  // Slice if not expanded
  const displayed = isExpanded ? items : items.slice(0, limit);

  gridEl.innerHTML = displayed.map(renderProductCard).join('');

  // Update See More Container
  if (seeMoreEl) {
    if (items.length > limit) {
      if (!isExpanded) {
        const remaining = items.length - limit;
        seeMoreEl.innerHTML = `
          <div class="flex flex-col items-center gap-2 pt-2">
            <button 
              onclick="toggleSectionExpand('${category}')" 
              class="px-8 py-3.5 bg-stone-900 hover:bg-stone-800 text-white rounded-full text-xs font-semibold uppercase tracking-widest transition-all duration-300 shadow-md hover:shadow-xl hover:-translate-y-0.5 inline-flex items-center gap-2.5">
              <span>${_t('btn.seeMore', 'See More')}</span>
              <i data-lucide="chevron-down" class="w-4 h-4"></i>
            </button>
          </div>
        `;
      } else {
        seeMoreEl.innerHTML = `
          <div class="flex flex-col items-center gap-2 pt-2">
            <button 
              onclick="toggleSectionExpand('${category}')" 
              class="px-8 py-3 bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 rounded-full text-xs font-semibold uppercase tracking-widest transition-all inline-flex items-center gap-2.5">
              <span>${_t('btn.showLess', 'Show Less')}</span>
              <i data-lucide="chevron-up" class="w-4 h-4"></i>
            </button>
          </div>
        `;
      }
    } else {
      seeMoreEl.innerHTML = '';
    }
  }

  setupIcons();
}

// Quick View Modal
function escapeHtml(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Text that older versions of the admin filled in automatically; treated as "empty"
const LEGACY_DESCRIPTION = /^Handcrafted .+ constructed with pure architectural form and sustainable FSC-certified joinery\.?$/i;
function cleanText(v, blanks) {
  const t = String(v == null ? '' : v).trim();
  if (!t) return '';
  if ((blanks || []).some(b => b.toLowerCase() === t.toLowerCase())) return '';
  return t;
}

function parseProductDimensionCols(dimStr, seatStr) {
  const cols = [];
  const rawDim = cleanText(dimStr, ['Custom Dimensions']);
  const rawSeat = cleanText(seatStr, ['Standard']);
  if (rawDim) {
    const m = rawDim.match(/^(?:Ø\s*)?(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)(?:\s*[×xX]\s*(\d+(?:\.\d+)?))?\s*([a-zA-Z]+)?$/);
    if (m) {
      const unit = m[4] ? ' ' + m[4] : ' cm';
      if (m[3]) {
        cols.push([_t('qv.width', 'Width'), m[1] + unit]);
        cols.push([_t('qv.depth', 'Depth'), m[2] + unit]);
        cols.push([_t('qv.height', 'Height'), m[3] + unit]);
      } else {
        cols.push([rawDim.startsWith('Ø') ? _t('qv.diameter', 'Diameter') : _t('qv.width', 'Width'), m[1] + unit]);
        cols.push([_t('qv.height', 'Height'), m[2] + unit]);
      }
    } else {
      cols.push([_t('qv.dimensions', 'Dimensions'), rawDim]);
    }
  }
  if (rawSeat) {
    cols.push([_t('qv.seatShort', 'Seat height'), rawSeat]);
  }
  return cols;
}

function openQuickView(productId, initialSlide = 0) {
  const product = activeProducts.find(p => p.id === productId);
  if (!product) return;

  state.activeQuickView = product;
  state.selectedColorIndex = 0;
  state.quickViewQty = 1;
  state.quickViewSlide = initialSlide || 0;
  state.quickViewDetailsOpen = false;

  renderQuickViewModal();
  quickViewModal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  setupIcons();

  if (state.quickViewSlide > 0) {
    requestAnimationFrame(() => {
      const track = document.getElementById('qv-slider-track');
      if (track) track.scrollLeft = state.quickViewSlide * (track.clientWidth || 1);
    });
  }
  syncQuickViewScrollMode();
}

function closeQuickView() {
  closeImageViewer();
  quickViewModal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

function scrollQuickViewSlider(dir) {
  const track = document.getElementById('qv-slider-track');
  if (!track) return;
  const w = track.clientWidth || 1;
  const maxIdx = track.children.length - 1;
  const curIdx = Math.round(track.scrollLeft / w);
  const nextIdx = Math.max(0, Math.min(maxIdx, curIdx + dir));
  state.quickViewSlide = nextIdx;
  track.scrollTo({ left: nextIdx * w, behavior: 'smooth' });
}

function goToQuickViewSlide(idx) {
  const track = document.getElementById('qv-slider-track');
  if (!track) return;
  state.quickViewSlide = idx;
  track.scrollTo({ left: idx * (track.clientWidth || 1), behavior: 'smooth' });
}

function updateQuickViewDots(track) {
  const w = track.clientWidth || 1;
  const idx = Math.round(track.scrollLeft / w);
  state.quickViewSlide = idx;
  document.querySelectorAll('#qv-slider-dots button').forEach((dot, i) => {
    dot.classList.toggle('bg-white', i === idx);
    dot.classList.toggle('w-4', i === idx);
    dot.classList.toggle('bg-white/55', i !== idx);
    dot.classList.toggle('w-1.5', i !== idx);
  });
}

function syncQuickViewScrollMode() {
  const panel = quickViewModal ? quickViewModal.querySelector('.moke-modal-panel') : null;
  if (!panel) return;
  if (state.quickViewDetailsOpen) {
    panel.classList.remove('overflow-hidden');
    panel.classList.add('overflow-y-auto');
  } else {
    panel.classList.add('overflow-hidden');
    panel.classList.remove('overflow-y-auto');
    panel.scrollTop = 0;
  }
}

function toggleQuickViewDetails() {
  state.quickViewDetailsOpen = !state.quickViewDetailsOpen;
  const body = document.getElementById('qv-details-body');
  const chev = document.getElementById('qv-details-chevron');
  if (body) body.classList.toggle('hidden', !state.quickViewDetailsOpen);
  if (chev) chev.classList.toggle('rotate-180', state.quickViewDetailsOpen);
  syncQuickViewScrollMode();
}

function renderQuickViewModal() {
  const product = state.activeQuickView;
  if (!product) return;

  const discount = product.originalPrice ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : null;
  const photos = getProductPhotos(product);
  const hasGallery = photos.length > 1;
  const _tr = (s) => (window.MokeI18N && typeof window.MokeI18N.translateText === 'function') ? window.MokeI18N.translateText(s) : s;

  // Only show what the admin actually entered
  const rawDesc = cleanText(product.description);
  const isAm = window.MokeI18N && window.MokeI18N.lang === 'am';
  const amBuiltIn = (isAm && window.MokeI18N.descAm) ? window.MokeI18N.descAm[product.id] : '';
  const desc = LEGACY_DESCRIPTION.test(rawDesc) ? '' : (isAm ? (product.descriptionAm || amBuiltIn || _tr(rawDesc)) : rawDesc);
  const is4pc = product.category === 'sofas' && product.sofaConfig === '4piece';
  const setDim = product.setDimensions || {};
  const hasSetDims = is4pc && (cleanText(setDim.s3) || cleanText(setDim.s2) || cleanText(setDim.s1));
  const specs = (hasSetDims ? [
    [_t('qv.seat3', '3-Seater'), cleanText(setDim.s3)],
    [_t('qv.seat2', '2-Seater'), cleanText(setDim.s2)],
    [_t('qv.seat1', '1-Seater (×2)'), cleanText(setDim.s1)],
    [_t('qv.seat', 'Seat / Clearance'), cleanText(product.seatHeight, ['Standard'])],
    [_t('qv.material', 'Material'), cleanText(product.material, ['Solid Timber & Fabric'])],
    [_t('qv.weight', 'Weight'), cleanText(product.weight, ['35 kg'])]
  ] : [
    [_t('qv.dimensions', 'Dimensions'), cleanText(product.dimensions, ['Custom Dimensions'])],
    [_t('qv.seat', 'Seat / Clearance'), cleanText(product.seatHeight, ['Standard'])],
    [_t('qv.material', 'Material'), cleanText(product.material, ['Solid Timber & Fabric'])],
    [_t('qv.weight', 'Weight'), cleanText(product.weight, ['35 kg'])]
  ]).filter(s => s[1]);

  const hasColors = Array.isArray(product.colors) && product.colors.length > 0;
  const colorNames = Array.isArray(product.colorNames) ? product.colorNames : [];

  quickViewContent.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-8">
      <!-- Media Column (Swipe sideways inside Quick View, fixed vertically) -->
      <div class="flex flex-col gap-2 sm:gap-3">
        <div class="relative w-full h-48 sm:h-auto sm:aspect-square rounded-2xl overflow-hidden bg-stone-100 border border-stone-200">
          <div
            id="qv-slider-track"
            onscroll="updateQuickViewDots(this)"
            class="flex w-full h-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory no-scrollbar scroll-smooth touch-pan-x">
            ${photos.map((src, i) => `
              <button type="button" onclick="if (window.innerWidth >= 640) openImageViewer(${i})" class="group relative block w-full h-full shrink-0 snap-center cursor-default sm:cursor-zoom-in focus:outline-none" aria-label="Product photo ${i + 1}">
                <img src="${src}" alt="${escapeHtml(product.name)}" class="w-full h-full object-cover transition duration-500 sm:group-hover:scale-[1.03]" />
              </button>
            `).join('')}
          </div>
          ${product.tag ? `<span class="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider bg-white/95 backdrop-blur-md rounded-full text-stone-900 shadow">${escapeHtml(product.tag)}</span>` : ''}
          ${hasGallery ? `
            <button type="button" onclick="scrollQuickViewSlider(-1)" class="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-900 shadow-md items-center justify-center transition z-10" aria-label="Previous photo">
              <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <button type="button" onclick="scrollQuickViewSlider(1)" class="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-900 shadow-md items-center justify-center transition z-10" aria-label="Next photo">
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
            <div id="qv-slider-dots" class="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 backdrop-blur-sm z-10">
              ${photos.map((_, i) => `
                <button type="button" onclick="goToQuickViewSlide(${i})" class="h-1.5 rounded-full transition-all duration-300 ${i === state.quickViewSlide ? 'w-4 bg-white' : 'w-1.5 bg-white/55'}" aria-label="Slide ${i + 1}"></button>
              `).join('')}
            </div>
          ` : ''}
          <button type="button" onclick="openImageViewer(state.quickViewSlide)" class="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white backdrop-blur text-[10px] font-semibold uppercase tracking-wider text-stone-800 shadow flex items-center gap-1.5 z-10">
            <i data-lucide="maximize-2" class="w-3 h-3"></i> ${_t('iv.view', 'View')}
          </button>
        </div>

        ${specs.length ? `
        <div class="grid grid-cols-2 gap-2 sm:gap-3 text-xs bg-stone-50 p-2.5 sm:p-4 rounded-xl border border-stone-200">
          ${specs.map(([label, value]) => `
            <div class="min-w-0">
              <span class="text-stone-400 block font-medium uppercase text-[9px] sm:text-[10px] tracking-wider">${label}</span>
              <span class="text-stone-800 font-medium text-[11px] sm:text-sm break-words">${escapeHtml(value)}</span>
            </div>
          `).join('')}
        </div>
        ` : ''}
      </div>

      <!-- Details Column -->
      <div class="flex flex-col justify-between">
        <div>
          <!-- Clean Breadcrumb + Full 4-Piece Set Badge -->
          <div class="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-0.5 sm:mb-1">
            <span class="uppercase tracking-widest text-[10px] sm:text-[11px] font-semibold text-stone-400">${_t('qv.collection', 'Moke Collection')} / ${_t('cat.' + product.category, product.category)}</span>
            ${is4pc ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[9px] sm:text-[10px] font-bold uppercase tracking-wide">${_t('qv.setBadge', 'Full 4-Piece Set (3+2+1+1)')}</span>` : ''}
          </div>

          <!-- Title -->
          <h2 class="font-serif text-lg sm:text-2xl lg:text-3xl text-stone-900 font-normal mb-1 sm:mb-2 line-clamp-1 sm:line-clamp-none">${escapeHtml(product.name)}</h2>
          
          <!-- Price -->
          <div class="flex items-baseline gap-2 sm:gap-3 mb-2 sm:mb-4">
            <span class="text-lg sm:text-2xl font-semibold text-stone-900">${product.price.toLocaleString()} ${_t('word.birr', 'Birr')}</span>
            ${product.originalPrice ? `
              <span class="text-xs sm:text-sm text-stone-400 line-through">${product.originalPrice.toLocaleString()} ${_t('word.birr', 'Birr')}</span>
              <span class="text-[10px] sm:text-xs font-bold text-amber-800 uppercase tracking-wide bg-amber-50 px-2 py-0.5 rounded-full">${_t('word.save', 'Save')} ${discount}%</span>
            ` : ''}
          </div>

          <div class="mb-2.5 sm:mb-5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-medium text-stone-700">
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900">
              <i data-lucide="truck" class="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600"></i> ${_t('qv.freeDel', 'Free Delivery & Assembly')}
            </span>
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900">
              <i data-lucide="shield-check" class="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600"></i> ${_t('qv.warranty', '2-Year Frame Guarantee')}
            </span>
          </div>

          <!-- Description: Desktop shows full text; Web App (mobile) shows collapsible arrow-down toggle -->
          ${desc ? `
          <div class="hidden sm:block text-stone-600 text-sm leading-relaxed mb-6 pb-6 border-b border-stone-200">
            ${escapeHtml(desc).replace(/\n/g, '<br>')}
          </div>
          <div class="sm:hidden border-t border-stone-100">
            <button type="button" onclick="toggleQuickViewDetails()" class="w-full py-2 flex items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-stone-700 hover:text-amber-900 transition">
              <span class="flex items-center gap-1.5">
                <i data-lucide="list" class="w-3.5 h-3.5 text-stone-400"></i>
                <span data-i18n="qv.details">${_t('qv.details', 'Description')}</span>
              </span>
              <i id="qv-details-chevron" data-lucide="chevron-down" class="w-4 h-4 text-stone-400 transition-transform duration-200 ${state.quickViewDetailsOpen ? 'rotate-180' : ''}"></i>
            </button>
            <div id="qv-details-body" class="${state.quickViewDetailsOpen ? '' : 'hidden'} pb-2.5 text-xs text-stone-600 leading-relaxed">
              ${escapeHtml(desc).replace(/\n/g, '<br>')}
            </div>
          </div>
          ` : '<div class="hidden sm:block mb-6 border-b border-stone-200"></div>'}

          <!-- Finish / Upholstery Selector -->
          ${hasColors ? `
          <div class="mb-3 sm:mb-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
            <div class="flex justify-between items-center text-xs mb-1.5 sm:mb-2.5">
              <span class="font-semibold text-stone-800 uppercase tracking-wider text-[10px] sm:text-[11px]">${_t('qv.finish', 'Finish / Upholstery:')}</span>
              <span id="qv-selected-color-name" class="text-stone-600 font-medium">${escapeHtml(colorNames[state.selectedColorIndex] || 'Standard')}</span>
            </div>
            <div class="flex items-center gap-2.5 sm:gap-3">
              ${product.colors.map((color, idx) => `
                <button 
                  onclick="selectQuickViewColor(${idx})"
                  class="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 transition-all p-0.5 ${idx === state.selectedColorIndex ? 'border-stone-900 scale-110 shadow-sm' : 'border-stone-200 hover:border-stone-400'}"
                  title="${escapeHtml(colorNames[idx] || '')}">
                  <span class="w-full h-full block rounded-full" style="background-color: ${color};"></span>
                </button>
              `).join('')}
            </div>
          </div>
          ` : ''}
        </div>

        <!-- Quantity & Add to Cart -->
        <div class="pt-2.5 sm:pt-4 border-t border-stone-200 flex items-center gap-2.5 sm:gap-3">
          <div class="flex items-center border border-stone-300 rounded-xl bg-white overflow-hidden">
            <button onclick="updateQty(-1)" class="px-3 sm:px-3.5 py-2.5 sm:py-3 hover:bg-stone-100 text-stone-600 text-sm font-semibold transition">-</button>
            <span id="qv-qty" class="w-8 sm:w-10 text-center font-medium text-sm text-stone-900">${state.quickViewQty}</span>
            <button onclick="updateQty(1)" class="px-3 sm:px-3.5 py-2.5 sm:py-3 hover:bg-stone-100 text-stone-600 text-sm font-semibold transition">+</button>
          </div>
          <button 
            onclick="addQuickViewToCart()"
            class="flex-1 py-3 sm:py-3.5 px-4 sm:px-6 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-medium text-xs tracking-wider uppercase shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2">
            <i data-lucide="shopping-bag" class="w-4 h-4"></i>
            ${_t('qv.addBag', 'Add to Cart')} • ${(product.price * state.quickViewQty).toLocaleString()} ${_t('word.birr', 'Birr')}
          </button>
        </div>
      </div>
    </div>
  `;

  if (state.quickViewSlide > 0) {
    requestAnimationFrame(() => {
      const track = document.getElementById('qv-slider-track');
      if (track) track.scrollLeft = state.quickViewSlide * (track.clientWidth || 1);
    });
  }
  syncQuickViewScrollMode();
}

// ---------- Full-screen photo viewer (tap the photo in a product) ----------
let _ivApi = null;

function closeImageViewer() {
  const v = document.getElementById('image-viewer');
  if (v) v.remove();
  _ivApi = null;
  document.removeEventListener('keydown', imageViewerKey, true);
}

function imageViewerKey(e) {
  if (e.key === 'Escape') {
    e.stopImmediatePropagation();
    e.preventDefault();
    closeImageViewer();
  } else if (_ivApi && (e.key === '+' || e.key === '=')) {
    e.preventDefault();
    _ivApi.step(1);
  } else if (_ivApi && (e.key === '-' || e.key === '_')) {
    e.preventDefault();
    _ivApi.step(-1);
  } else if (_ivApi && e.key === '0') {
    e.preventDefault();
    _ivApi.fit();
  }
}

function openImageViewer(startIdx = 0) {
  const product = state.activeQuickView;
  const photos = getProductPhotos(product);
  if (!product || photos.length === 0) return;
  closeImageViewer();

  let currentPhotoIdx = Math.max(0, Math.min(photos.length - 1, Number(startIdx) || 0));

  const overlay = document.createElement('div');
  overlay.id = 'image-viewer';
  overlay.className = 'fixed inset-0 z-[70] bg-stone-950 flex flex-col';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Photo viewer');
  overlay.innerHTML = `
    <div class="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 text-white bg-gradient-to-b from-black/70 to-transparent" style="padding-top: max(1rem, env(safe-area-inset-top));">
      <div class="min-w-0">
        <p class="text-[10px] uppercase tracking-[0.25em] text-amber-300 mb-0.5 truncate">${_t('qv.collection', 'Moke Collection')} / <span id="iv-cat"></span>${photos.length > 1 ? ` · <span id="iv-counter">${currentPhotoIdx + 1} / ${photos.length}</span>` : ''}</p>
        <p id="iv-title" class="font-serif text-xl sm:text-2xl truncate"></p>
      </div>
      <button type="button" id="iv-close" class="shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition" aria-label="Close photo">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>

    <div class="relative flex-1 flex overflow-hidden">
      ${photos.length > 1 ? `
        <button type="button" id="iv-prev" class="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 flex items-center justify-center transition" aria-label="Previous photo">&lsaquo;</button>
        <button type="button" id="iv-next" class="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 flex items-center justify-center transition" aria-label="Next photo">&rsaquo;</button>
      ` : ''}
      <div id="iv-stage" class="flex-1 overflow-hidden flex p-2 sm:p-6 select-none" style="touch-action: pan-x;">
        <img id="iv-img" alt="" draggable="false" class="m-auto max-w-full max-h-full object-contain rounded-lg cursor-zoom-in" />
      </div>
    </div>

    <div class="absolute left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-black/65 backdrop-blur-md rounded-full p-1 text-white shadow-2xl border border-white/10" style="bottom: calc(5.75rem + env(safe-area-inset-bottom));">
      <button type="button" id="iv-out" class="w-9 h-9 rounded-full hover:bg-white/15 text-xl leading-none transition" aria-label="Zoom out">&minus;</button>
      <span id="iv-pct" class="w-12 text-center text-xs font-semibold tabular-nums">100%</span>
      <button type="button" id="iv-in" class="w-9 h-9 rounded-full hover:bg-white/15 text-xl leading-none transition" aria-label="Zoom in">+</button>
      <button type="button" id="iv-fit" class="ml-1 px-3.5 h-9 rounded-full hover:bg-white/15 text-[11px] font-semibold uppercase tracking-wider transition">${_t('iv.fit', 'Fit')}</button>
    </div>

    <div class="relative z-10 bg-stone-900 border-t border-white/10 px-5 sm:px-8 py-4 flex items-center justify-between gap-4" style="padding-bottom: max(1rem, env(safe-area-inset-bottom));">
      <div class="min-w-0 text-white">
        <p id="iv-price" class="text-lg font-semibold leading-tight"></p>
        <p id="iv-color" class="text-[11px] text-white/50 truncate mt-0.5"></p>
      </div>
      <button type="button" id="iv-add" class="shrink-0 px-6 sm:px-8 py-3 bg-amber-700 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold uppercase tracking-widest transition">${_t('qv.addBag', 'Add to Cart')}</button>
    </div>
  `;
  document.body.appendChild(overlay);

  const $ = (id) => overlay.querySelector(id);
  const img = $('#iv-img');
  const stage = $('#iv-stage');
  const pct = $('#iv-pct');

  $('#iv-cat').textContent = _t('cat.' + product.category, product.category || '');
  $('#iv-title').textContent = product.name || '';
  $('#iv-price').textContent = `${(product.price || 0).toLocaleString()} ${_t('word.birr', 'Birr')}`;
  const colorName = product.colorNames ? product.colorNames[state.selectedColorIndex] : '';
  $('#iv-color').textContent = colorName ? `${_t('iv.selected', 'Selected:')} ${colorName}` : '';
  img.alt = product.name || 'Product photo';
  img.src = photos[currentPhotoIdx];

  const switchViewerPhoto = (delta) => {
    if (photos.length <= 1) return;
    currentPhotoIdx = (currentPhotoIdx + delta + photos.length) % photos.length;
    img.src = photos[currentPhotoIdx];
    const ctr = $('#iv-counter');
    if (ctr) ctr.textContent = `${currentPhotoIdx + 1} / ${photos.length}`;
    if (_ivApi) _ivApi.fit();
  };
  const prevBtn = $('#iv-prev');
  const nextBtn = $('#iv-next');
  if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); switchViewerPhoto(-1); });
  if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); switchViewerPhoto(1); });

  let swipeStartX = null;
  stage.addEventListener('touchstart', (e) => {
    if (scale === 1 && e.touches.length === 1) swipeStartX = e.touches[0].clientX;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (scale !== 1 || swipeStartX === null || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 45) switchViewerPhoto(dx < 0 ? 1 : -1);
  }, { passive: true });

  const MAX = 4, STEP = 0.75;
  let scale = 1;
  let drag = null;
  let moved = false;

  const focusPoint = () => {
    if (scale === 1 || !img.offsetWidth) return [0.5, 0.5];
    const fx = (stage.scrollLeft + stage.clientWidth / 2) / img.offsetWidth;
    const fy = (stage.scrollTop + stage.clientHeight / 2) / img.offsetHeight;
    return [Math.min(1, Math.max(0, fx)), Math.min(1, Math.max(0, fy))];
  };

  const setScale = (next, fx, fy) => {
    scale = Math.min(MAX, Math.max(1, next));
    pct.textContent = Math.round(scale * 100) + '%';
    if (scale === 1) {
      stage.classList.remove('overflow-auto');
      stage.classList.add('overflow-hidden');
      stage.style.touchAction = 'pan-x';
      img.style.maxWidth = '';
      img.style.maxHeight = '';
      img.style.width = '';
      img.style.height = '';
      img.classList.add('cursor-zoom-in');
      img.classList.remove('cursor-grab');
    } else {
      stage.classList.remove('overflow-hidden');
      stage.classList.add('overflow-auto');
      stage.style.touchAction = 'pan-x pan-y pinch-zoom';
      img.style.maxWidth = 'none';
      img.style.maxHeight = 'none';
      img.style.width = (scale * 100) + '%';
      img.style.height = 'auto';
      img.classList.remove('cursor-zoom-in');
      img.classList.add('cursor-grab');
      requestAnimationFrame(() => {
        stage.scrollLeft = fx * img.offsetWidth - stage.clientWidth / 2;
        stage.scrollTop = fy * img.offsetHeight - stage.clientHeight / 2;
      });
    }
  };

  _ivApi = {
    step: (dir) => { const [fx, fy] = focusPoint(); setScale(scale + dir * STEP, fx, fy); },
    fit: () => setScale(1, 0.5, 0.5)
  };

  $('#iv-in').addEventListener('click', () => _ivApi.step(1));
  $('#iv-out').addEventListener('click', () => _ivApi.step(-1));
  $('#iv-fit').addEventListener('click', () => _ivApi.fit());
  $('#iv-close').addEventListener('click', closeImageViewer);
  $('#iv-add').addEventListener('click', () => addQuickViewToCart());

  // click toggles zoom at the clicked spot (ignored after a drag)
  img.addEventListener('click', (e) => {
    e.stopPropagation();
    if (moved) { moved = false; return; }
    if (scale === 1) {
      const rect = img.getBoundingClientRect();
      setScale(2.5, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    } else {
      setScale(1, 0.5, 0.5);
    }
  });

  // mouse drag to move around when zoomed (touch uses normal scrolling)
  img.addEventListener('pointerdown', (e) => {
    if (scale <= 1 || e.pointerType === 'touch') return;
    drag = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    moved = false;
    img.setPointerCapture(e.pointerId);
    img.style.cursor = 'grabbing';
  });
  img.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    stage.scrollLeft = drag.left - dx;
    stage.scrollTop = drag.top - dy;
  });
  const endDrag = () => { if (drag) { drag = null; img.style.cursor = ''; } };
  img.addEventListener('pointerup', endDrag);
  img.addEventListener('pointercancel', endDrag);

  // trackpad pinch / Ctrl + wheel zoom
  stage.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const [fx, fy] = focusPoint();
    setScale(scale * (e.deltaY < 0 ? 1.12 : 0.89), fx, fy);
  }, { passive: false });

  // clicking the dark area (when not zoomed) closes the viewer
  stage.addEventListener('click', () => { if (scale === 1) closeImageViewer(); });

  document.addEventListener('keydown', imageViewerKey, true);
  $('#iv-close').focus();
}

function selectQuickViewColor(idx) {
  state.selectedColorIndex = idx;
  const product = state.activeQuickView;
  const label = document.getElementById('qv-selected-color-name');
  if (label && product) {
    label.textContent = (product.colorNames && product.colorNames[idx]) || 'Standard';
  }
  renderQuickViewModal();
  setupIcons();
}

function updateQty(delta) {
  state.quickViewQty = Math.max(1, state.quickViewQty + delta);
  const qtyEl = document.getElementById('qv-qty');
  if (qtyEl) qtyEl.textContent = state.quickViewQty;
  renderQuickViewModal();
  setupIcons();
}

function addQuickViewToCart() {
  if (!state.activeQuickView) return;
  const product = state.activeQuickView;
  const selectedColor = (product.colorNames && product.colorNames[state.selectedColorIndex]) || 'Standard';

  addToCart({
    id: product.id,
    name: product.name,
    price: product.price,
    image: product.image,
    color: selectedColor,
    quantity: state.quickViewQty
  });

  closeQuickView();
  openCart();
}

function buyNowFromQuickView() {
  if (!state.activeQuickView) return;
  const product = state.activeQuickView;
  const selectedColor = (product.colorNames && product.colorNames[state.selectedColorIndex]) || 'Standard';

  addToCart({
    id: product.id,
    name: product.name,
    price: product.price,
    image: product.image,
    color: selectedColor,
    quantity: state.quickViewQty
  });

  closeQuickView();
  openCheckoutModal();
}

function quickAddToCart(productId, btnEl) {
  const product = activeProducts.find(p => p.id === productId);
  if (!product) return;

  addToCart({
    id: product.id,
    name: product.name,
    price: product.price,
    image: product.image,
    color: (product.colorNames && product.colorNames[0]) || 'Standard',
    quantity: 1
  });

  if (btnEl) {
    btnEl.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i>`;
    btnEl.classList.add('bg-emerald-700');
    setupIcons();
    setTimeout(() => {
      if (document.body.contains(btnEl)) {
        btnEl.innerHTML = `<i data-lucide="plus" class="w-4 h-4"></i>`;
        btnEl.classList.remove('bg-emerald-700');
        setupIcons();
      }
    }, 900);
  }

  showToast(`"${product.name}" — ${_t('cart.added', 'Added to your cart.')}`);
}

// Cart System
function addToCart(item) {
  const existing = state.cart.find(i => i.id === item.id && i.color === item.color);
  if (existing) {
    existing.quantity += item.quantity;
  } else {
    state.cart.push(item);
  }

  saveCart();
  updateCartUI();
}

function removeFromCart(index) {
  state.cart.splice(index, 1);
  saveCart();
  updateCartUI();
}

function updateCartItemQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    state.cart.splice(index, 1);
  }
  saveCart();
  updateCartUI();
}

function saveCart() {
  localStorage.setItem('moke_cart', JSON.stringify(state.cart));
}

function updateCartUI() {
  const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  if (cartBadge) {
    cartBadge.textContent = totalCount;
    cartBadge.classList.toggle('opacity-0', totalCount === 0);
  }

  const countLabel = document.getElementById('cart-count-label');
  if (countLabel) countLabel.textContent = totalCount === 1 ? `1 ${_t('cart.item1', 'item')}` : `${totalCount} ${_t('cart.items', 'items')}`;

  if (cartSubtotalEl) cartSubtotalEl.textContent = `${subtotal.toLocaleString()} ${_t('word.birr', 'Birr')}`;
  if (cartTotalEl) cartTotalEl.textContent = `${subtotal.toLocaleString()} ${_t('word.birr', 'Birr')}`;

  // Free delivery — always free for Moke
  if (freeShippingProgress && freeShippingText) {
    freeShippingProgress.style.width = `100%`;
    freeShippingText.innerHTML = `<strong>${_t('cart.freeDel', 'Free delivery on all orders')}</strong>`;
  }

  // Render items
  if (cartItemsContainer) {
    if (state.cart.length === 0) {
      cartItemsContainer.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center px-6 py-10">
          <div class="w-20 h-20 rounded-full bg-white border border-stone-200 flex items-center justify-center mb-5 text-stone-400">
            <i data-lucide="shopping-cart" class="w-9 h-9"></i>
          </div>
          <p class="font-serif text-2xl text-stone-900 mb-1.5">${_t('cart.emptyTitle', 'Your cart is empty')}</p>
          <p class="text-sm text-stone-500 max-w-xs mb-7">${_t('cart.emptyDesc', 'Explore our sofas, chairs and tables and add your favorite pieces.')}</p>
          <button onclick="closeCart()" class="px-6 py-3 bg-stone-900 text-white rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-amber-800 transition-colors duration-300">
            ${_t('cart.continue', 'Continue Browsing')}
          </button>
        </div>
      `;
    } else {
      cartItemsContainer.innerHTML = state.cart.map((item, idx) => `
        <div class="flex gap-4 p-3 bg-white rounded-2xl border border-stone-200">
          <img src="${resolvePhotoUrl(item.image)}" alt="${escapeHtml(item.name)}" class="w-24 h-24 rounded-xl object-cover bg-stone-100 shrink-0" />
          <div class="flex flex-col justify-between flex-grow min-w-0">
            <div>
              <div class="flex justify-between items-start gap-2">
                <h4 class="font-serif text-base leading-snug text-stone-900 line-clamp-2">${item.name}</h4>
                <button onclick="removeFromCart(${idx})" class="text-stone-400 hover:text-red-600 transition p-1 -mr-1 shrink-0" aria-label="Remove ${item.name}">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
              <p class="text-xs text-stone-500 mt-0.5">${item.color || ''}</p>
            </div>
            <div class="flex justify-between items-center mt-2">
              <div class="flex items-center gap-1 bg-stone-100 rounded-full p-0.5">
                <button onclick="updateCartItemQty(${idx}, -1)" class="w-7 h-7 rounded-full hover:bg-white text-stone-700 text-sm font-semibold transition" aria-label="Decrease quantity">&minus;</button>
                <span class="w-6 text-center font-semibold text-xs text-stone-900">${item.quantity}</span>
                <button onclick="updateCartItemQty(${idx}, 1)" class="w-7 h-7 rounded-full hover:bg-white text-stone-700 text-sm font-semibold transition" aria-label="Increase quantity">+</button>
              </div>
              <div class="text-right">
                <span class="font-semibold text-stone-900 text-sm block">${(item.price * item.quantity).toLocaleString()} ${_t('word.birr', 'Birr')}</span>
                ${item.quantity > 1 ? `<span class="text-[11px] text-stone-400">${item.price.toLocaleString()} ${_t('cart.each', 'each')}</span>` : ''}
              </div>
            </div>
          </div>
        </div>
      `).join('');
    }
  }

  setupIcons();
}

function openCart() {
  if (cartDrawer) {
    cartDrawer.classList.remove('translate-x-full');
    cartBackdrop.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }
}

function closeCart() {
  if (cartDrawer) {
    cartDrawer.classList.add('translate-x-full');
    cartBackdrop.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }
}

// Toast System
function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('opacity-0', 'translate-y-4');
  toastEl.classList.add('opacity-100', 'translate-y-0');

  setTimeout(() => {
    toastEl.classList.remove('opacity-100', 'translate-y-0');
    toastEl.classList.add('opacity-0', 'translate-y-4');
  }, 2800);
}


// =====================================================================
// SITE SETTINGS: contact, location and delivery info (edited in the admin)
// =====================================================================
const SITE_DEFAULTS = {
  phone: '+251966464039',
  whatsapp: '+251966464039',
  telegram: '',
  instagram: '',
  tiktok: '',
  facebook: '',
  twitter: '',
  address: 'Bishoftu, Ethiopia',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Bishoftu%2C+Ethiopia',
  hours: 'Mon - Sat: 8:00 AM - 6:00 PM',
  deliveryAreas: 'Bishoftu, Addis Ababa and Adama',
  deliveryTimes: 'Deliveries start at 8:00 AM, Monday to Saturday',
  deliveryNote: 'After your payment is verified, we call you to agree on the delivery day and time.'
};

function siteEtDigits(v) {
  let d = String(v || '').replace(/[^\d]/g, '');
  if (d.length === 10 && d.startsWith('0')) d = '251' + d.slice(1); // local format -> international
  return d;
}

function siteLinks(s) {
  const phone = siteEtDigits(s.phone);
  const wa = siteEtDigits(s.whatsapp);
  const tg = String(s.telegram || '').replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)?@?/i, '').replace(/[^A-Za-z0-9_]/g, '');
  const ig = String(s.instagram || '').replace(/^(https?:\/\/)?(www\.)?(instagram\.com\/)?@?/i, '').replace(/[^A-Za-z0-9_.]/g, '');
  const tk = String(s.tiktok || '').replace(/^(https?:\/\/)?(www\.)?(tiktok\.com\/)?@?/i, '').replace(/[^A-Za-z0-9_.]/g, '');
  const tw = String(s.twitter || '').replace(/^(https?:\/\/)?(www\.)?(twitter\.com\/|x\.com\/)?@?/i, '').replace(/[^A-Za-z0-9_]/g, '');
  const fbRaw = String(s.facebook || '').trim();
  const fbSlug = fbRaw.replace(/^@/, '').replace(/[^A-Za-z0-9.\-]/g, '');
  const fb = /^https:\/\/(www\.|m\.)?(facebook|fb)\.com\//i.test(fbRaw) ? fbRaw : (fbSlug ? 'https://facebook.com/' + fbSlug : '');
  const maps = /^https:\/\//i.test(String(s.mapsUrl || '').trim()) ? String(s.mapsUrl).trim() : '';
  return {
    call: phone ? 'tel:+' + phone : '',
    whatsapp: wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Hello Moke Furniture, I have a question.') : '',
    telegram: tg ? 'https://t.me/' + tg : '',
    instagram: ig ? 'https://instagram.com/' + ig : '',
    tiktok: tk ? 'https://www.tiktok.com/@' + tk : '',
    facebook: fb,
    twitter: tw ? 'https://x.com/' + tw : '',
    maps: maps
  };
}

function applySiteSettings(overrides) {
  if (overrides) {
    try { localStorage.setItem('moke_site_settings', JSON.stringify(overrides)); } catch (e) {}
  }
  const s = { ...SITE_DEFAULTS, ...(overrides || {}) };
  const links = siteLinks(s);

  document.querySelectorAll('[data-site-text]').forEach(el => {
    const value = String(s[el.getAttribute('data-site-text')] || '').trim();
    el.textContent = value;
    const wrap = el.closest('[data-site-wrap]');
    if (wrap) wrap.classList.toggle('hidden', !value);
  });

  document.querySelectorAll('[data-site-link]').forEach(el => {
    const href = links[el.getAttribute('data-site-link')];
    const wrap = el.closest('[data-site-wrap]') || el;
    if (href) {
      el.setAttribute('href', href);
      wrap.classList.remove('hidden');
    } else {
      el.removeAttribute('href');
      wrap.classList.add('hidden');
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('moke_site_settings') || 'null'); } catch (e) {}
  applySiteSettings(cached);
  if (window.MokeCloud && typeof MokeCloud.onSiteSettings === 'function') {
    MokeCloud.onSiteSettings(applySiteSettings);
  }
});
