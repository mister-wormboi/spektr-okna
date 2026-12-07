(() => {
  const panel = document.querySelector('[data-quick-estimate]');
  if (!panel) return;

  const steps = [...panel.querySelectorAll('[data-quick-step]')];
  const result = panel.querySelector('[data-quick-result]');
  const back = panel.querySelector('[data-quick-back]');
  const next = panel.querySelector('[data-quick-next]');
  const reset = panel.querySelector('[data-quick-reset]');
  const status = panel.querySelector('[data-quick-status]');
  const progress = panel.querySelector('progress');
  const stepLabel = panel.querySelector('[data-quick-step-label]');
  const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

  const estimates = {
    windows: { categories: ['windows'], link: 'catalog/okna/' },
    balconies: { categories: ['balconies'], link: 'catalog/?category=balconies', note: 'Цена указана для холодного остекления. Тёплое остекление рассчитывается отдельно.' },
    doors: { categories: ['doors'], link: 'catalog/?category=doors', note: 'Цена за одну балконную дверь. Для входных и межкомнатных дверей это не ориентир.' },
    house: { categories: ['windows'], link: 'catalog/okna/', note: 'Цена за квадратный метр пластикового окна. Стоимость остекления всего дома зависит от площади и числа проёмов.' },
    other: { categories: ['gates', 'ceilings', 'blinds'], link: 'catalog/', note: 'Это примеры цен по разным категориям. Для общего расчёта выберите подходящее изделие.' },
  };
  const priorities = {
    budget: 'Начните с базовой комплектации и сравните, какие опции нужны для вашего помещения.',
    warmth: 'Для тепла и тишины сравните стеклопакеты и варианты монтажа для вашего проёма.',
    looks: 'Для внешнего вида сравните цвет профиля и варианты отделки.',
    comfort: 'Для максимального комфорта сравните теплоизоляцию, звукоизоляцию и способы открывания.',
    advice: 'Начните со сравнения комплектаций в каталоге.',
  };

  let current = 0;
  let pricesRequest;
  let loading = false;
  const selected = index => steps[index].querySelector('input:checked');

  function loadPrices() {
    if (window.SPEKTR_PRICE_GUIDES) return Promise.resolve(window.SPEKTR_PRICE_GUIDES);
    if (!pricesRequest) {
      pricesRequest = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = panel.dataset.pricesSrc;
        script.onload = () => {
          if (window.SPEKTR_PRICE_GUIDES) resolve(window.SPEKTR_PRICE_GUIDES);
          else reject(new Error('Missing catalog prices'));
        };
        script.onerror = () => reject(new Error('Could not load catalog prices'));
        document.head.append(script);
      }).catch(error => {
        pricesRequest = undefined;
        throw error;
      });
    }
    return pricesRequest;
  }

  function showStep(index, moveFocus = true) {
    current = index;
    const complete = index === steps.length;
    steps.forEach((step, stepIndex) => { step.hidden = stepIndex !== index; });
    result.hidden = !complete;
    back.hidden = index === 0;
    next.hidden = complete;
    next.disabled = complete || !selected(index);
    next.textContent = index === steps.length - 1 ? 'Показать цену' : 'Продолжить';
    reset.hidden = !complete;
    progress.value = index + 1;
    stepLabel.textContent = 'Шаг ' + (index + 1) + ' из ' + progress.max;
    status.hidden = true;
    if (moveFocus) (complete ? result.querySelector('h3') : steps[index].querySelector('legend')).focus();
  }

  function renderResult(prices) {
    const answers = steps.map((_, index) => selected(index));
    const [product, , priority] = answers.map(answer => answer.value);
    const estimate = estimates[product];
    const quotes = estimate.categories.map(category => prices[category]);
    if (quotes.some(quote => !quote?.title || !quote.unit || !Number.isFinite(quote.amount) || quote.amount <= 0)) {
      throw new Error('Invalid catalog prices');
    }

    panel.querySelector('[data-quick-answers]').replaceChildren(...answers.map(answer => {
      const row = document.createElement('li');
      row.textContent = answer.closest('label').textContent.trim();
      return row;
    }));
    panel.querySelector('[data-quick-prices]').replaceChildren(...quotes.map(quote => {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = quote.title;
      const price = document.createElement('strong');
      price.textContent = 'от ' + money.format(quote.amount) + ' ₽ / ' + quote.unit;
      row.append(name, price);
      return row;
    }));

    const example = panel.querySelector('[data-quick-example]');
    example.hidden = true;
    if (product === 'windows' && typeof calculateWindow === 'function') {
      const upgraded = priority === 'warmth' || priority === 'comfort';
      const profileWidth = upgraded ? 70 : 58;
      const chambers = upgraded ? 2 : 1;
      const calculation = calculateWindow({
        width: 1300, height: 1400, sashes: 2, opening: 1, profile: 'Prowins', profileWidth, chambers,
      });
      example.textContent = 'Пример окна 1300 × 1400 мм с одной открывающейся створкой, профиль Prowins ' +
        profileWidth + ' мм, ' + (upgraded ? 'двухкамерный' : 'однокамерный') +
        ' стеклопакет — ' + money.format(calculation.price) + ' ₽.';
      example.hidden = false;
    }

    panel.querySelector('[data-quick-advice]').textContent = [estimate.note, priorities[priority]].filter(Boolean).join(' ');
    panel.querySelector('[data-quick-details]').href = estimate.link;
  }

  panel.addEventListener('change', () => {
    if (!loading && current < steps.length) next.disabled = !selected(current);
  });
  next.addEventListener('click', async () => {
    if (loading || current >= steps.length || !selected(current)) return;
    if (current < steps.length - 1) {
      showStep(current + 1);
      return;
    }
    loading = true;
    next.disabled = true;
    back.disabled = true;
    status.textContent = 'Загружаем цены из каталога…';
    status.hidden = false;
    try {
      renderResult(await loadPrices());
      showStep(steps.length);
    } catch {
      status.textContent = 'Не удалось загрузить цены. Попробуйте ещё раз или откройте каталог.';
      next.disabled = false;
    } finally {
      loading = false;
      back.disabled = false;
    }
  });
  back.addEventListener('click', () => { if (!loading && current > 0) showStep(current - 1); });
  reset.addEventListener('click', () => {
    panel.querySelectorAll('input:checked').forEach(answer => { answer.checked = false; });
    showStep(0);
  });

  showStep(0, false);
  panel.hidden = false;
})();
