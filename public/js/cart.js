/**
 * GreenUp – Carrinho de Compras (localStorage)
 * Usado por: greenup.html, produto.html, cart.html, checkout.html
 */
(function (w) {
  'use strict';

  var STORAGE_KEY = 'greenup_cart';

  /* ── helpers ─────────────────────────────────────────── */
  function load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch (e) { return []; }
  }
  function save(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
  function formatBRL(n) {
    return 'R$ ' + n.toFixed(2).replace('.', ',');
  }

  /* ── public API ──────────────────────────────────────── */
  var Cart = {
    getItems: load,

    add: function (product) {
      /* product = { id, name, price (number), img } */
      var items = load();
      var existing = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === product.id) { existing = items[i]; break; }
      }
      if (existing) {
        existing.qty += 1;
      } else {
        items.push({ id: product.id, name: product.name, price: product.price, img: product.img, qty: 1 });
      }
      save(items);
      Cart.updateHeaderBadge();
      Cart.showToast(' ' + product.name + '  adicionado ao carrinho!');
    },

    remove: function (id) {
      var items = load().filter(function (it) { return it.id !== id; });
      save(items);
      Cart.updateHeaderBadge();
    },

    setQty: function (id, qty) {
      var items = load();
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) {
          items[i].qty = Math.max(1, qty);
          break;
        }
      }
      save(items);
      Cart.updateHeaderBadge();
    },

    total: function () {
      return load().reduce(function (s, it) { return s + it.price * it.qty; }, 0);
    },

    count: function () {
      return load().reduce(function (s, it) { return s + it.qty; }, 0);
    },

    /* Update every .total-count badge in the header */
    updateHeaderBadge: function () {
      var cnt = Cart.count();
      document.querySelectorAll('.total-count').forEach(function (el) { el.textContent = cnt; });
      /* also refresh the mini-cart dropdown if present */
      Cart.renderMiniCart();
    },

    /* Render the mini-cart dropdown (header) */
    renderMiniCart: function () {
      var list = document.querySelector('.shopping-list');
      var totalAmountEl = document.querySelector('.shopping-item .total-amount');
      var headerSpan = document.querySelector('.dropdown-cart-header span');
      if (!list) return;
      var items = load();
      list.innerHTML = '';
      if (items.length === 0) {
        list.innerHTML = '<li style="padding:12px 0; color:#888; text-align:center;">Carrinho vazio</li>';
      } else {
        items.forEach(function (it) {
          var li = document.createElement('li');
          li.innerHTML =
            '<a href="#" class="remove cart-remove-btn" data-id="' + it.id + '" title="Remover"><i class="fa fa-remove"></i></a>' +
            '<a class="cart-img" href="#"><img src="' + it.img + '" alt="' + it.name + '" style="width:70px;height:70px;object-fit:cover;"></a>' +
            '<h4><a href="#">' + it.name + '</a></h4>' +
            '<p class="quantity">' + it.qty + 'x - <span class="amount">' + formatBRL(it.price) + '</span></p>';
          list.appendChild(li);
        });
      }
      if (totalAmountEl) totalAmountEl.textContent = formatBRL(Cart.total());
      if (headerSpan) headerSpan.textContent = Cart.count() + ' ' + (Cart.count() === 1 ? 'Item' : 'Itens');

      /* bind remove buttons */
      list.querySelectorAll('.cart-remove-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          Cart.remove(btn.getAttribute('data-id'));
        });
      });
    },

    /* Simple toast notification */
    showToast: function (msg) {
      var toast = document.getElementById('greenup-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'greenup-toast';
        toast.style.cssText = [
          'position:fixed', 'bottom:30px', 'right:30px', 'z-index:99999',
          'background:#2e7d32', 'color:#fff', 'padding:14px 24px',
          'border-radius:10px', 'font-size:14px', 'font-weight:600',
          'box-shadow:0 4px 20px rgba(0,0,0,.25)', 'transition:opacity .4s',
          'opacity:0', 'pointer-events:none'
        ].join(';');
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.style.opacity = '1';
      clearTimeout(toast._t);
      toast._t = setTimeout(function () { toast.style.opacity = '0'; }, 3000);
    },

    /* Wire up all [data-cart-add] buttons on the page */
    bindAddButtons: function () {
      document.querySelectorAll('[data-cart-add]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          Cart.add({
            id:    btn.getAttribute('data-id'),
            name:  btn.getAttribute('data-name'),
            price: parseFloat(btn.getAttribute('data-price')),
            img:   btn.getAttribute('data-img') || 'images/no-img.png'
          });
        });
      });
    }
  };

  w.GreenUpCart = Cart;

  /* Auto-init on DOM ready */
  document.addEventListener('DOMContentLoaded', function () {
    Cart.updateHeaderBadge();
    Cart.bindAddButtons();
  });
})(window);
