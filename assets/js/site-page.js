(async function () {
  const body = document.body;
  const requested = (body.dataset.sections || '').split(/\s+/).filter(Boolean);
  const page = body.dataset.page || '';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const response = await fetch('index.html');
  if (!response.ok) throw new Error('Unable to load shared site content.');
  const source = new DOMParser().parseFromString(await response.text(), 'text/html');

  const copyInto = (targetId, selector) => {
    const target = document.getElementById(targetId);
    const item = source.querySelector(selector);
    if (target && item) target.replaceChildren(item.cloneNode(true));
  };

  copyInto('site-header', '.nav');
  copyInto('site-drawer', '.drawer');
  copyInto('site-footer', '.footer');
  copyInto('site-mobile-cta', '.mobile-cta');

  const main = document.getElementById('pageContent');
  main.replaceChildren();
  requested.forEach((name) => {
    const section = source.querySelector('.' + name);
    if (section) main.appendChild(section.cloneNode(true));
  });

  const pageLinks = {
    menu: ['menu.html', 'menu.html#order'],
    about: ['about.html'],
    space: ['space.html', 'space.html#events'],
    visit: ['visit.html', 'visit.html#faq']
  };
  document.querySelectorAll('.nav-links a').forEach((link) => {
    const matches = (pageLinks[page] || []).some((href) => link.getAttribute('href') === href);
    link.classList.toggle('active', matches);
  });

  const scrollToSection = (target) => {
    window.scrollTo({
      top: target.getBoundingClientRect().top + window.scrollY - 64,
      behavior: reducedMotion ? 'auto' : 'smooth'
    });
  };

  const nav = document.getElementById('nav');
  const setNav = () => nav && nav.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', setNav, { passive: true });
  setNav();

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      event.preventDefault();
      scrollToSection(target);
    });
  });

  const hamburger = document.getElementById('hamburger');
  const drawer = document.getElementById('drawer');
  const setDrawerOpen = (open) => {
    if (!hamburger || !drawer) return;
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    body.classList.toggle('drawer-open', open);
    if (open) drawer.querySelector('a').focus();
  };
  if (hamburger && drawer) {
    hamburger.addEventListener('click', () => setDrawerOpen(!drawer.classList.contains('open')));
    drawer.querySelectorAll('[data-close]').forEach((link) => link.addEventListener('click', () => setDrawerOpen(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && drawer.classList.contains('open')) {
        setDrawerOpen(false);
        hamburger.focus();
      }
    });
  }

  if (reducedMotion || !('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal').forEach((item) => item.classList.add('in'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -60px 0px', threshold: 0.05 });
    document.querySelectorAll('.reveal').forEach((item) => observer.observe(item));
  }

  const moodGrid = document.getElementById('moodGrid');
  if (moodGrid) {
    const setMood = (card) => {
      moodGrid.querySelectorAll('.mood-card').forEach((item) => {
        item.classList.remove('active');
        item.setAttribute('aria-pressed', 'false');
      });
      card.classList.add('active');
      card.setAttribute('aria-pressed', 'true');
    };
    moodGrid.querySelectorAll('.mood-card').forEach((card) => {
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', 'Select ' + card.querySelector('h3').textContent.trim() + ' mood');
      card.addEventListener('mouseenter', () => setMood(card));
      card.addEventListener('click', () => setMood(card));
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setMood(card);
        }
      });
    });
    setMood(moodGrid.querySelector('.mood-card'));
  }

  const drinkSelect = document.getElementById('drinkSel');
  const order = document.getElementById('order');
  const orderState = { size: 'M', milk: 'Regular', syrup: 'None' };
  const cartItems = [];
  const sizeLabel = (size) => size === 'S' ? 'Small' : size === 'L' ? 'Large' : 'Medium';
  const buildDrink = () => {
    if (!drinkSelect) return;
    const values = (drinkSelect.value || '').split('|');
    let price = parseFloat(values[1] || '0');
    if (orderState.size === 'L') price += 0.60;
    if (orderState.size === 'S') price -= 0.40;
    if (orderState.syrup !== 'None') price += 0.40;
    return {
      name: values[0],
      size: orderState.size,
      milk: orderState.milk,
      syrup: orderState.syrup,
      price: Math.max(price, 0),
      qty: 1
    };
  };
  const renderCart = () => {
    if (!drinkSelect) return;
    const list = document.getElementById('cartList');
    const empty = document.getElementById('cartEmpty');
    list.replaceChildren();
    empty.classList.toggle('hidden', cartItems.length > 0);
    cartItems.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'cart-line';
      row.innerHTML =
        '<div class="top"><span class="name"></span><span class="line-price"></span></div>' +
        '<div class="mods"></div>' +
        '<div class="actions">' +
          '<button type="button" class="qty-btn" data-cart-action="minus" aria-label="Decrease quantity">-</button>' +
          '<span class="qty"></span>' +
          '<button type="button" class="qty-btn" data-cart-action="plus" aria-label="Increase quantity">+</button>' +
          '<button type="button" class="remove-btn" data-cart-action="remove">Remove</button>' +
        '</div>';
      row.dataset.index = String(index);
      row.querySelector('.name').textContent = item.name;
      row.querySelector('.line-price').textContent = '$' + (item.price * item.qty).toFixed(2);
      row.querySelector('.mods').textContent = sizeLabel(item.size) + ' / ' + item.milk + ' / ' + item.syrup;
      row.querySelector('.qty').textContent = String(item.qty);
      list.appendChild(row);
    });
    const pickupValue = document.getElementById('pickupTime').value;
    const pickup = pickupValue.startsWith('As soon') ? '~12 min' : pickupValue.replace('In ', '');
    document.getElementById('sumPickup').textContent = pickup;
    document.getElementById('sumETA').textContent = pickup;
    const total = cartItems.reduce((amount, item) => amount + item.price * item.qty, 0);
    document.getElementById('sumTotal').textContent = '$' + total.toFixed(2);
  };
  const addCurrentDrink = () => {
    const drink = buildDrink();
    if (!drink) return;
    const existing = cartItems.find((item) =>
      item.name === drink.name && item.size === drink.size &&
      item.milk === drink.milk && item.syrup === drink.syrup
    );
    if (existing) existing.qty += 1;
    else cartItems.push(drink);
    const empty = document.getElementById('cartEmpty');
    empty.classList.remove('error');
    empty.querySelector('p').textContent = 'Build a drink and add it to start your order.';
    renderCart();
  };
  const addToOrder = (control) => {
    if (!drinkSelect) {
      window.location.href = 'menu.html?drink=' + encodeURIComponent(control.dataset.add) + '#order';
      return;
    }
    const name = control.dataset.add;
    const price = parseFloat(control.dataset.price || '0');
    let option = Array.from(drinkSelect.options).find((item) => item.text === name);
    if (!option) {
      option = document.createElement('option');
      option.value = name + '|' + price.toFixed(2);
      option.text = name;
      drinkSelect.add(option);
    }
    drinkSelect.value = option.value;
    addCurrentDrink();
    if (control.tagName !== 'A' && order) scrollToSection(order);
  };
  document.querySelectorAll('[data-add]').forEach((control) => {
    if (!control.matches('a, button')) {
      control.tabIndex = 0;
      control.setAttribute('role', 'button');
      control.setAttribute('aria-label', 'Add ' + control.dataset.add + ' to order');
    }
    control.addEventListener('click', () => addToOrder(control));
    if (!control.matches('a, button')) {
      control.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          addToOrder(control);
        }
      });
    }
  });

  const filterTabs = document.getElementById('filterTabs');
  if (filterTabs) {
    filterTabs.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => {
        filterTabs.querySelectorAll('button').forEach((item) => item.classList.remove('active'));
        button.classList.add('active');
        const filter = button.dataset.filter;
        let shown = 0;
        document.querySelectorAll('.m-item').forEach((item) => {
          const visible = filter === 'all' || (item.dataset.tags || '').split(',').includes(filter);
          item.style.display = visible ? '' : 'none';
          if (visible) shown++;
        });
        document.querySelectorAll('.menu-grid').forEach((grid) => {
          const anyVisible = Array.from(grid.querySelectorAll('.m-item')).some((item) => item.style.display !== 'none');
          grid.style.display = anyVisible ? '' : 'none';
          if (grid.previousElementSibling.classList.contains('menu-cat')) {
            grid.previousElementSibling.style.display = anyVisible ? '' : 'none';
          }
        });
        document.getElementById('menuEmpty').classList.toggle('show', shown === 0);
        document.getElementById('menuCount').textContent = filter === 'all' ? '- Showing all' : '- ' + shown + ' items / ' + filter;
      });
    });
  }

  if (drinkSelect) {
    document.querySelectorAll('.chips').forEach((group) => {
      group.querySelectorAll('.opt').forEach((option) => option.addEventListener('click', () => {
        group.querySelectorAll('.opt').forEach((item) => item.classList.remove('active'));
        option.classList.add('active');
        orderState[group.dataset.group] = option.dataset.value;
      }));
    });
    document.getElementById('addDrink').addEventListener('click', addCurrentDrink);
    document.getElementById('cartList').addEventListener('click', (event) => {
      const action = event.target.closest('[data-cart-action]');
      if (!action) return;
      const itemIndex = Number(action.closest('.cart-line').dataset.index);
      if (action.dataset.cartAction === 'plus') cartItems[itemIndex].qty += 1;
      if (action.dataset.cartAction === 'minus') {
        cartItems[itemIndex].qty -= 1;
        if (cartItems[itemIndex].qty === 0) cartItems.splice(itemIndex, 1);
      }
      if (action.dataset.cartAction === 'remove') cartItems.splice(itemIndex, 1);
      renderCart();
    });
    document.getElementById('pickupTime').addEventListener('change', renderCart);
    const pickedDrink = new URLSearchParams(window.location.search).get('drink');
    if (pickedDrink) {
      const match = Array.from(drinkSelect.options).find((item) => item.text === pickedDrink);
      if (match) drinkSelect.value = match.value;
      addCurrentDrink();
    }
    renderCart();
    document.getElementById('orderForm').addEventListener('submit', (event) => {
      event.preventDefault();
      if (!cartItems.length) {
        const empty = document.getElementById('cartEmpty');
        empty.classList.add('error');
        empty.querySelector('p').textContent = 'Add at least one drink before placing your order.';
        document.getElementById('addDrink').focus();
        return;
      }
      document.getElementById('successName').textContent = document.getElementById('custName').value.trim();
      const cups = cartItems.reduce((quantity, item) => quantity + item.qty, 0);
      document.getElementById('successCount').textContent = cups === 1 ? 'Your drink is' : 'Your ' + cups + ' drinks are';
      document.getElementById('orderSuccess').classList.add('show');
    });
  }

  const bookingForm = document.getElementById('bookingForm');
  if (bookingForm) {
    const bookingDate = document.getElementById('evDate');
    bookingDate.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    bookingForm.addEventListener('submit', (event) => {
      event.preventDefault();
      document.getElementById('bookingSuccess').classList.add('show');
    });
  }

  const newsForm = document.getElementById('newsForm');
  if (newsForm) {
    newsForm.addEventListener('submit', (event) => {
      event.preventDefault();
      document.getElementById('newsSuccess').classList.add('show');
      document.getElementById('newsEmail').value = '';
    });
  }

  if (window.location.hash) {
    const destination = document.querySelector(window.location.hash);
    if (destination) requestAnimationFrame(() => scrollToSection(destination));
  }
})().catch((error) => {
  document.getElementById('pageContent').innerHTML = '<div class="subpage-loading">This page could not be loaded.</div>';
  console.error(error);
});
