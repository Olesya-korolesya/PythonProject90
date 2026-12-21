const API_BASE = '/api';
const FASTAPI_URL = 'http://127.0.0.1:8001';

const state = {
  mode: 'all',
  categoryId: null,
  categoryName: '',
  page: 1,
  pageSize: 10,
  filters: { min_price: '', max_price: '', in_stock: '' }
};

let cart = JSON.parse(localStorage.getItem('shop_cart') || '[]');
let activeDiscount = parseInt(localStorage.getItem('retro_discount') || '0');
let selectedDetailSize = 'M';

// --- 1. Настройка музыки и танца баннера ---
const bgMusic = new Audio('/static/sounds/DJ Bobo - Somebody dance with me.mp3');
bgMusic.volume = 0.3;
bgMusic.loop = true;

const fallbackDetailSound = new Audio('/static/sounds/Эйс оф Бейс - All That She Wants.mp3');
fallbackDetailSound.volume = 0.5;

let currentProductSound = null;
let isMusicMutedByUser = false;

function setBannerDancing(isPlaying) {
  const banner = document.getElementById('disco-banner');
  if (banner) {
    banner.classList.toggle('is-playing', isPlaying);
  }
}

bgMusic.addEventListener('play', function() { setBannerDancing(true); });
bgMusic.addEventListener('pause', function() {
  if (!currentProductSound || currentProductSound.paused) {
    setBannerDancing(false);
  }
});

function startBgMusic() {
  if (isMusicMutedByUser) return;
  if (currentProductSound && !currentProductSound.paused) return;

  bgMusic.play().then(function() {
    document.removeEventListener('click', startBgMusic);
    document.removeEventListener('keydown', startBgMusic);
  }).catch(function() {
    console.log('Ожидаем клик пользователя для запуска музыки...');
  });
}

window.addEventListener('DOMContentLoaded', startBgMusic);
document.addEventListener('click', startBgMusic);
document.addEventListener('keydown', startBgMusic);

function toggleBgMusic() {
  const btn = document.getElementById('music-toggle');
  if (bgMusic.paused) {
    isMusicMutedByUser = false;
    bgMusic.play().catch(function() {});
    if (btn) btn.textContent = '🔊 Музыка';
  } else {
    isMusicMutedByUser = true;
    bgMusic.pause();
    if (btn) btn.textContent = '🔇 Без звука';
  }
}

// --- 2. Вспомогательные функции ---
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, function(m) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m];
  });
}

// --- 3. Загрузка данных и отрисовка ---
async function loadProducts() {
  const params = new URLSearchParams({
    page: state.page,
    page_size: state.pageSize
  });
  let endpoint = API_BASE + '/blog/';
  const sidebar = document.getElementById('filter-sidebar');

  if (state.mode === 'popular') {
    endpoint = API_BASE + '/blog/popular/';
    if (sidebar) sidebar.style.display = 'block';
  } else if (state.mode === 'category') {
    endpoint = API_BASE + '/categories/' + state.categoryId + '/products/';
    if (sidebar) sidebar.style.display = 'none';
  } else {
    if (sidebar) sidebar.style.display = 'block';
  }

  if (state.mode !== 'category') {
    if (state.filters.min_price) params.append('min_price', state.filters.min_price);
    if (state.filters.max_price) params.append('max_price', state.filters.max_price);
    if (state.filters.in_stock !== '') params.append('in_stock', state.filters.in_stock);
  }

  const searchInput = document.getElementById('productSearchInput');
  if (searchInput && searchInput.value.trim()) {
    params.append('search', searchInput.value.trim());
  }

  try {
    const res = await fetch(endpoint + '?' + params.toString());
    if (!res.ok) throw new Error('Ошибка загрузки данных');
    const data = await res.json();
    renderProducts(data);
  } catch (err) {
    const grid = document.getElementById('products-grid');
    if (grid) {
      grid.innerHTML = '<p style="color:var(--danger)">' + escapeHtml(err.message) + '</p>';
    }
  }
}

function renderProducts(data) {
  const grid = document.getElementById('products-grid');
  const results = data.results || data;
  const count = data.count !== undefined ? data.count : results.length;

  document.getElementById('total-count').textContent = 'Найдено товаров: ' + count;
  document.getElementById('page-info').textContent = 'Страница ' + state.page;
  document.getElementById('prev-btn').disabled = !data.previous;
  document.getElementById('next-btn').disabled = !data.next;

  if (!results.length) {
    grid.innerHTML = '<p style="color:var(--muted)">Товары не найдены.</p>';
    return;
  }

  grid.innerHTML = results.map(function(item) {
    const imgHtml = item.static_image
      ? '<img src="' + escapeHtml(item.static_image) + '" alt="' + escapeHtml(item.name) + '" style="width:100%; height:130px; object-fit:contain; background:#f8fafc; border-radius:6px; margin-bottom:10px; cursor:pointer;" onclick="openDetailModal(' + item.id + ')">'
      : '<div style="width:100%; height:130px; background:#f1f5f9; border-radius:6px; margin-bottom:10px; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:13px;">Нет фото</div>';

    const catHtml = item.category
      ? '<span class="category-link" onclick="selectCategory(' + item.category.id + ', \'' + escapeHtml(item.category.name) + '\')">' + escapeHtml(item.category.name) + '</span>'
      : '<span></span>';

    const popHtml = item.is_popular ? '<span class="badge-popular">Популярное</span>' : '';
    const stockClass = item.in_stock ? 'in' : 'out';
    const stockText = item.in_stock ? '● В наличии' : '○ Нет в наличии';

    const safeName = escapeHtml(item.name);
    const disabledAttr = item.in_stock ? '' : 'disabled style="opacity:0.5; cursor:not-allowed;"';

    return '<div class="card">' +
      '<div>' +
        imgHtml +
        '<div class="card-header">' + catHtml + popHtml + '</div>' +
        '<div class="card-title" onclick="openDetailModal(' + item.id + ')">' + safeName + '</div>' +
        '<div class="price">' + Number(item.price).toLocaleString('ru-RU') + ' ₽</div>' +
        '<div class="stock ' + stockClass + '">' + stockText + '</div>' +
      '</div>' +
      '<div class="card-actions">' +
        '<button class="btn" style="flex:1" onclick="openDetailModal(' + item.id + ')">Подробнее</button>' +
        '<button class="btn btn-primary" onclick="addToCart(' + item.id + ', \'' + safeName + '\', ' + Number(item.price) + ', \'M\')" ' + disabledAttr + '>🛒 В корзину</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

// --- 4. Логика корзины ---
function saveCart() {
  localStorage.setItem('shop_cart', JSON.stringify(cart));
  activeDiscount = 0;
  localStorage.removeItem('retro_discount');
  updateCartCount();
}

function updateCartCount() {
  const totalItems = cart.reduce(function(sum, item) {
    return sum + item.qty;
  }, 0);
  const badge = document.getElementById('cart-count');
  if (badge) badge.textContent = totalItems;
}

function addToCart(id, name, price, size) {
  const selectedSize = size || 'M';
  const existing = cart.find(function(item) {
    return item.id === id && item.size === selectedSize;
  });

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: id, name: name, price: Number(price), size: selectedSize, qty: 1 });
  }

  saveCart();
}

function changeCartQty(id, size, delta) {
  const index = cart.findIndex(function(item) {
    return item.id === id && item.size === size;
  });
  if (index === -1) return;

  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }

  saveCart();
  renderCart();
}

function removeFromCart(id, size) {
  cart = cart.filter(function(item) {
    return !(item.id === id && item.size === size);
  });
  saveCart();
  renderCart();
}

function openCartModal() {
  renderCart();
  document.getElementById('cart-modal').classList.add('open');
}

function renderCart() {
  const body = document.getElementById('cart-body');
  const totalEl = document.getElementById('cart-total');

  if (!cart.length) {
    body.innerHTML = '<p style="color:var(--muted); padding:16px 0;">Ваша корзина пуста.</p>';
    totalEl.textContent = 'Итого: 0 ₽';
    return;
  }

  let totalSum = 0;

  body.innerHTML = cart.map(function(item) {
    const itemSum = item.price * item.qty;
    totalSum += itemSum;
    const itemSize = item.size || 'M';

    return '<div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #e2e8f0; gap:10px;">' +
      '<div style="flex:1;">' +
        '<div style="font-weight:600; font-size:14px;">' + escapeHtml(item.name) + ' <span style="color:var(--muted); font-weight:normal;">(Размер: ' + escapeHtml(itemSize) + ')</span></div>' +
        '<div style="font-size:13px; color:var(--muted);">' + item.price.toLocaleString('ru-RU') + ' ₽ × ' + item.qty + ' шт. = <strong>' + itemSum.toLocaleString('ru-RU') + ' ₽</strong></div>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:6px;">' +
        '<button class="btn" style="padding:2px 8px;" onclick="changeCartQty(' + item.id + ', \'' + escapeHtml(itemSize) + '\', -1)">−</button>' +
        '<span style="min-width:20px; text-align:center;">' + item.qty + '</span>' +
        '<button class="btn" style="padding:2px 8px;" onclick="changeCartQty(' + item.id + ', \'' + escapeHtml(itemSize) + '\', 1)">+</button>' +
        '<button class="btn btn-danger" style="padding:2px 8px;" onclick="removeFromCart(' + item.id + ', \'' + escapeHtml(itemSize) + '\')">✕</button>' +
      '</div>' +
    '</div>';
  }).join('');

  const finalSum = Math.max(0, totalSum - activeDiscount);
  if (activeDiscount > 0) {
    totalEl.innerHTML = 'Итого: <s>' + totalSum.toLocaleString('ru-RU') + ' ₽</s> ' +
      finalSum.toLocaleString('ru-RU') + ' ₽ <span style="color:#16a34a; font-size:13px;">(скидка -' + activeDiscount.toLocaleString('ru-RU') + ' ₽)</span>';
  } else {
    totalEl.textContent = 'Итого: ' + totalSum.toLocaleString('ru-RU') + ' ₽';
  }
}

function checkoutCart() {
  if (!cart.length) {
    alert('Корзина пуста!');
    return;
  }
  const totalSum = getCartTotal();
  const finalSum = Math.max(0, totalSum - activeDiscount);
  alert('Спасибо за заказ! Товаров: ' + cart.reduce(function(s, i) { return s + i.qty; }, 0) + ' шт. На сумму: ' + finalSum.toLocaleString('ru-RU') + ' ₽');

  cart = [];
  saveCart();
  closeModal('cart-modal');
}

// --- 5. Модальное окно товара, выбор размера и звук ---
function selectSizeBtn(btn, size) {
  selectedDetailSize = size;
  document.querySelectorAll('.size-pill').forEach(function(el) {
    el.style.background = '#fff';
    el.style.color = '#0f172a';
    el.style.borderColor = '#cbd5e1';
  });
  btn.style.background = '#2563eb';
  btn.style.color = '#fff';
  btn.style.borderColor = '#2563eb';
}

function addFromDetail(id, name, price) {
  addToCart(id, name, price, selectedDetailSize);
  closeModal('detail-modal');
}

async function openDetailModal(id) {
  try {
    const res = await fetch(API_BASE + '/blog/' + id + '/');
    if (!res.ok) throw new Error('Ошибка сервера');
    const item = await res.json();

    if (currentProductSound) {
      currentProductSound.pause();
      currentProductSound.currentTime = 0;
    }

    bgMusic.pause();
    if (item.static_sound) {
      currentProductSound = new Audio(item.static_sound);
      currentProductSound.volume = 0.6;
    } else {
      currentProductSound = fallbackDetailSound;
    }

    currentProductSound.addEventListener('play', function() { setBannerDancing(true); });
    currentProductSound.addEventListener('pause', function() {
      if (bgMusic.paused) setBannerDancing(false);
    });
    currentProductSound.addEventListener('ended', function() {
      if (bgMusic.paused) setBannerDancing(false);
    });

    currentProductSound.play().catch(function(err) {
      console.log('Ошибка воспроизведения мелодии товара:', err);
    });

    document.getElementById('detail-name').textContent = item.name;
    const detailImgHtml = item.static_image
      ? '<img src="' + escapeHtml(item.static_image) + '" alt="' + escapeHtml(item.name) + '" style="width:100%; height:130px; object-fit:contain; background:#f8fafc; border-radius:8px; margin-bottom:14px;">'
      : '';

    const safeName = escapeHtml(item.name);

    const rawSizes = item.sizes && item.sizes.trim() ? item.sizes : 'S, M, L, XL, XXL';
    const sizesList = rawSizes.split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    selectedDetailSize = sizesList.includes('M') ? 'M' : (sizesList[0] || 'M');

    const sizeButtonsHtml = sizesList.map(function(sz) {
      const isActive = sz === selectedDetailSize;
      const bg = isActive ? '#2563eb' : '#fff';
      const color = isActive ? '#fff' : '#0f172a';
      const border = isActive ? '#2563eb' : '#cbd5e1';
      return '<button type="button" class="size-pill" onclick="selectSizeBtn(this, \'' + escapeHtml(sz) + '\')" ' +
        'style="min-width:42px; height:36px; padding:0 10px; border:1px solid ' + border + '; border-radius:6px; background:' + bg + '; color:' + color + '; font-weight:600; cursor:pointer;">' +
        escapeHtml(sz) +
      '</button>';
    }).join('');

    const sizeSelectorHtml = (item.in_stock && sizesList.length)
      ? '<div style="margin-top:14px;">' +
          '<div style="margin-bottom:6px;"><strong>Выберите размер:</strong></div>' +
          '<div style="display:flex; flex-wrap:wrap; gap:8px;">' + sizeButtonsHtml + '</div>' +
        '</div>'
      : '';

    const addBtnHtml = item.in_stock
      ? '<div style="margin-top:16px;"><button class="btn btn-primary" style="width:100%;" onclick="addFromDetail(' + item.id + ', \'' + safeName + '\', ' + Number(item.price) + ')">🛒 Добавить в корзину</button></div>'
      : '';

    document.getElementById('detail-body').innerHTML =
      detailImgHtml +
      '<p style="margin-bottom:8px;"><strong>Категория:</strong> ' + (item.category ? escapeHtml(item.category.name) : '—') + '</p>' +
      '<p style="margin-bottom:8px;"><strong>Цена:</strong> ' + Number(item.price).toLocaleString('ru-RU') + ' ₽</p>' +
      '<p style="margin-bottom:8px;"><strong>Статус:</strong> ' + (item.in_stock ? 'В наличии' : 'Нет в наличии') + (item.is_popular ? ' (Популярный)' : '') + '</p>' +
      '<p style="margin-bottom:8px;"><strong>Дата добавления:</strong> ' + new Date(item.created_at).toLocaleString('ru-RU') + '</p>' +
      '<p style="margin-top:12px;"><strong>Описание:</strong><br>' + escapeHtml(item.description || 'Описание отсутствует.') + '</p>' +
      sizeSelectorHtml +
      addBtnHtml;

    document.getElementById('detail-modal').classList.add('open');
  } catch (e) {
    alert('Не удалось загрузить товар');
  }
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('open');

  if (modalId === 'detail-modal') {
    if (currentProductSound) {
      currentProductSound.pause();
      currentProductSound.currentTime = 0;
      currentProductSound = null;
    }
    if (!isMusicMutedByUser) {
      bgMusic.play().catch(function() {});
    }
  }
}

// --- 6. Фильтры и пагинация ---
function switchMode(mode) {
  state.mode = mode;
  state.categoryId = null;
  state.page = 1;

  document.getElementById('tab-all').classList.toggle('active', mode === 'all');
  document.getElementById('tab-popular').classList.toggle('active', mode === 'popular');
  document.getElementById('category-indicator').style.display = 'none';

  loadProducts();
}

function selectCategory(id, name) {
  state.mode = 'category';
  state.categoryId = id;
  state.categoryName = name;
  state.page = 1;

  document.getElementById('tab-all').classList.remove('active');
  document.getElementById('tab-popular').classList.remove('active');

  const indicator = document.getElementById('category-indicator');
  indicator.textContent = 'Категория: ' + name;
  indicator.style.display = 'inline';

  loadProducts();
}

function applyFilters(e) {
  e.preventDefault();
  state.filters.min_price = document.getElementById('min_price').value;
  state.filters.max_price = document.getElementById('max_price').value;
  state.filters.in_stock = document.getElementById('in_stock').value;
  state.page = 1;
  loadProducts();
}

function resetFilters() {
  document.getElementById('filter-form').reset();
  state.filters = { min_price: '', max_price: '', in_stock: '' };
  state.page = 1;
  loadProducts();
}

function changePage(delta) {
  if (state.page + delta < 1) return;
  state.page += delta;
  loadProducts();
}

function changePageSize(size) {
  state.pageSize = Number(size);
  state.page = 1;
  loadProducts();
}

// --- 7. Ретро-звуки, торг и чек ---
function play8BitBeep(freq = 440, duration = 0.1) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {}
}

function getCartItems() {
  return cart.map(function(item) {
    return {
      name: item.name,
      price: Number(item.price),
      qty: Number(item.qty)
    };
  });
}

function getCartTotal() {
  return cart.reduce(function(sum, item) {
    return sum + Number(item.price) * Number(item.qty);
  }, 0);
}

window.openBargainModal = function() {
  if (!cart.length) {
    alert('Сначала положите товары в корзину, чтобы поторговаться!');
    return;
  }
  play8BitBeep(440, 0.1);
  const totalEl = document.getElementById('modalCartTotal');
  const modalEl = document.getElementById('bargainModal');
  if (totalEl) totalEl.innerText = getCartTotal();
  if (modalEl) modalEl.style.display = 'block';
};

window.closeBargainModal = function() {
  const modalEl = document.getElementById('bargainModal');
  if (modalEl) modalEl.style.display = 'none';
};

function applyBargainSuccess(original, agreedPrice) {
  activeDiscount = Math.max(0, original - agreedPrice);
  localStorage.setItem('retro_discount', activeDiscount);
  renderCart();
}

window.sendBargain = async function() {
  const original = parseInt(document.getElementById('modalCartTotal')?.innerText) || getCartTotal();
  const offered = parseInt(document.getElementById('offeredPriceInput')?.value);
  const replyBox = document.getElementById('sellerReply');

  if (!offered) {
    if (replyBox) replyBox.innerText = 'Напишите цифру, не стесняйтесь!';
    return;
  }

  try {
    const controller = new AbortController();
    setTimeout(function() { controller.abort(); }, 1500);

    const res = await fetch(FASTAPI_URL + '/api/bargain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original_price: original, offered_price: offered }),
      signal: controller.signal
    });
    const data = await res.json();
    if (replyBox) replyBox.innerText = data.reply;

    if (data.status === 'accepted') {
      play8BitBeep(1046, 0.25);
      applyBargainSuccess(original, data.new_price);
    } else {
      play8BitBeep(200, 0.25);
    }
  } catch (err) {
    const discount = ((original - offered) / original) * 100;
    if (offered >= original) {
      if (replyBox) replyBox.innerText = 'Цена и так честная, берите без сдачи!';
    } else if (discount <= 15 && offered > 0) {
      const code = 'SALE90_' + Math.floor(1000 + Math.random() * 9000);
      if (replyBox) {
        replyBox.innerText = 'Ладно, как для своих! Скину ' + Math.round(discount) + '%. Ваш промокод: ' + code;
      }
      applyBargainSuccess(original, offered);
      play8BitBeep(1046, 0.25);
    } else {
      if (replyBox) replyBox.innerText = 'Нет, в минус уйдем. Скинем максимум 10-15%!';
      play8BitBeep(200, 0.25);
    }
  }
};

function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === (name + '=')) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

window.downloadRetroReceipt = async function() {
  play8BitBeep(700, 0.2);
  const items = getCartItems();

  try {
    const response = await fetch('/retro-receipt/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken')
      },
      body: JSON.stringify({
        items: items,
        discount: activeDiscount
      })
    });

    if (!response.ok) throw new Error('Ошибка сервера: ' + response.status);

    const blob = await response.blob();
    const imageUrl = URL.createObjectURL(blob);
    window.open(imageUrl, '_blank');
  } catch (err) {
    alert('Кассовая лента зажевалась! Проверь сервер Django.');
    console.error(err);
  }
};

// --- 8. WebSocket для счетчика и бегущей строки ---
function connectRetroLive() {
  try {
    const ws = new WebSocket('ws://127.0.0.1:8001/ws/retro-live');
    ws.onmessage = function(event) {
      const data = JSON.parse(event.data);
      const onlineEl = document.getElementById('liveOnline');
      const hitsEl = document.getElementById('liveHits');
      const tickerEl = document.getElementById('vhsTickerText');

      if (onlineEl) onlineEl.innerText = data.online;
      if (hitsEl) hitsEl.innerText = data.hits;
      if (tickerEl) tickerEl.innerText = data.ticker;
    };
  } catch (e) {}
}

// --- 9. Инициализация при запуске ---
const searchInput = document.getElementById('productSearchInput');
if (searchInput) {
  searchInput.addEventListener('input', function() {
    state.page = 1;
    loadProducts();
  });
}

document.addEventListener('DOMContentLoaded', connectRetroLive);
updateCartCount();
loadProducts();

(function initOceanAmbientSound() {
    let audioCtx = null;
    let seaGain = null;
    let isSeaPlaying = false;

    function createPinkNoiseBuffer(ctx) {
        const bufferSize = ctx.sampleRate * 4;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
            b6 = white * 0.115926;
        }
        return buffer;
    }

    function initAudioGraph() {
        if (audioCtx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();

        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = createPinkNoiseBuffer(audioCtx);
        noiseSource.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;

        seaGain = audioCtx.createGain();
        seaGain.gain.value = 0.12;

        noiseSource.connect(filter);
        filter.connect(seaGain);
        seaGain.connect(audioCtx.destination);
        noiseSource.start(0);

        setInterval(() => {
            if (!isSeaPlaying || !audioCtx || audioCtx.state !== 'running') return;
            const now = audioCtx.currentTime;
            seaGain.gain.cancelScheduledValues(now);
            seaGain.gain.setValueAtTime(seaGain.gain.value, now);
            seaGain.gain.linearRampToValueAtTime(0.25, now + 3.5);
            seaGain.gain.linearRampToValueAtTime(0.05, now + 7.0);
        }, 7000);
    }

    function startSeaSound() {
        initAudioGraph();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        if (audioCtx.state === 'running' && !isSeaPlaying) {
            const now = audioCtx.currentTime;
            seaGain.gain.cancelScheduledValues(now);
            seaGain.gain.linearRampToValueAtTime(0.15, now + 0.5);
            isSeaPlaying = true;
        }
    }

    function stopSeaSound() {
        if (!isSeaPlaying || !audioCtx || !seaGain) return;
        const now = audioCtx.currentTime;
        seaGain.gain.cancelScheduledValues(now);
        seaGain.gain.linearRampToValueAtTime(0.0001, now + 0.4);
        isSeaPlaying = false;
    }

    function syncSeaWithOtherAudio() {
        const audios = Array.from(document.querySelectorAll('audio, video'));
        const isAnyMusicPlaying = audios.some(el => !el.paused && !el.muted && el.volume > 0);
        const toggleBtn = document.getElementById('music-toggle');
        const isMutedBtn = toggleBtn && toggleBtn.textContent.includes('Без звука');

        if (isAnyMusicPlaying || isMutedBtn) {
            stopSeaSound();
        } else {
            startSeaSound();
        }
    }

    document.addEventListener('click', syncSeaWithOtherAudio);
    document.addEventListener('play', syncSeaWithOtherAudio, true);
    document.addEventListener('pause', syncSeaWithOtherAudio, true);
    document.addEventListener('ended', syncSeaWithOtherAudio, true);
    setInterval(syncSeaWithOtherAudio, 800);
})();
