
/* MOBILE MENU */

const menu = document.querySelector('.menu');
const hamb = document.querySelector('.hamb');

if (hamb && menu) {
  const closeMenu = () => {
    menu.classList.remove('open');
    hamb.setAttribute('aria-expanded', 'false');
  };

  hamb.setAttribute('aria-expanded', 'false');

  hamb.onclick = () => {
    const open = menu.classList.toggle('open');
    hamb.setAttribute('aria-expanded', String(open));
  };

  document.querySelectorAll('.menu a').forEach(a => {
    a.addEventListener('click', closeMenu);
  });

  document.addEventListener('click', e => {
    if (
      menu.classList.contains('open') &&
      !menu.contains(e.target) &&
      e.target !== hamb
    ) {
      closeMenu();
    }
  });
}


/* SUPABASE CUSTOMER REVIEWS */

const reviewClient =
  window.supabase &&
  window.SURYONIC_SUPABASE_URL &&
  window.SURYONIC_SUPABASE_ANON_KEY
    ? window.supabase.createClient(
        window.SURYONIC_SUPABASE_URL,
        window.SURYONIC_SUPABASE_ANON_KEY
      )
    : null;


function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>'"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[c]));
}


async function submitReview(e) {
  e.preventDefault();

  const form = e.target;
  const f = new FormData(form);
  const file = f.get('photo');
  const msg = document.getElementById('reviewMsg');

  if (!reviewClient) {
    if (msg) {
      msg.textContent =
        'Review service unavailable. Please try again later.';
    }
    return;
  }

  const name = String(f.get('name') || '').trim();
  const location = String(f.get('location') || '').trim();
  const rating = Number(f.get('rating'));
  const reviewText = String(f.get('text') || '').trim();

  if (
    !name ||
    !location ||
    !reviewText ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    if (msg) {
      msg.textContent =
        'Please fill all required fields and select a valid rating.';
    }
    return;
  }

  const save = async photo => {
    try {
      if (msg) {
        msg.textContent = 'Submitting your review...';
      }

      const { error } = await reviewClient
        .from('customer_reviews')
        .insert({
          name: name,
          location: location,
          rating: rating,
          review_text: reviewText,
          photo: photo || null,
          status: 'pending'
        });

      if (error) throw error;

      if (msg) {
        msg.innerHTML =
          '<div class="success">Thank you! Your review is submitted. It will appear after admin approval.</div>';
      }

      form.reset();

    } catch (err) {
      console.error('Review submission failed:', err);

      const details = [
        err.message,
        err.details,
        err.hint,
        err.code
      ].filter(Boolean).join(' | ');

      if (msg) {
        msg.innerHTML =
          '<div class="notice">Review submission error: ' +
          escapeHTML(details || 'Unknown error. Please try again.') +
          '</div>';
      }
    }
  };

  if (file && file.size) {

    if (file.size > 1024 * 1024) {
      if (msg) {
        msg.textContent = 'Please upload a photo smaller than 1 MB.';
      }
      return;
    }

    if (!file.type.startsWith('image/')) {
      if (msg) {
        msg.textContent = 'Please select a valid image.';
      }
      return;
    }

    const reader = new FileReader();

    reader.onload = () => save(reader.result);

    reader.onerror = () => {
      if (msg) {
        msg.textContent = 'Photo could not be read.';
      }
    };

    reader.readAsDataURL(file);

  } else {
    save(null);
  }
}


/* SHOW APPROVED REVIEWS */

async function showApprovedReviews() {
  const box = document.getElementById('approvedReviews');

  if (!box) return;

  if (!reviewClient) {
    box.innerHTML =
      '<div class="notice">Reviews are temporarily unavailable.</div>';
    return;
  }

  try {
    const { data, error } = await reviewClient
      .from('customer_reviews')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const reviews = data || [];

    box.innerHTML = reviews.length
      ? reviews.map(r => {
          const stars = Math.min(5, Math.max(0, Number(r.rating) || 0));

          return `
            <div class="card review">
              <div class="stars">
                ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}
              </div>
              <b>${escapeHTML(r.name)}</b>
              <div class="small">${escapeHTML(r.location)}</div>
              ${
                r.photo
                  ? `<img class="review-photo"
                      src="${escapeHTML(r.photo)}"
                      alt="Customer photo"
                      loading="lazy">`
                  : ''
              }
              <p>${escapeHTML(r.review_text)}</p>
            </div>
          `;
        }).join('')
      : '<div class="review-empty"><span class="review-empty-icon">★</span><h3>Be the first to share your experience</h3><p>No customer reviews have been published yet. If you have received service from SURYONIC ENERGY, your honest feedback can help others make an informed decision.</p><a class="btn primary" href="reviews.html">Share Your Experience</a></div>';

  } catch (err) {
    console.error('Loading reviews failed:', err);

    box.innerHTML =
      '<div class="notice">Reviews could not be loaded.</div>';
  }
}

showApprovedReviews();


/* SOLAR CALCULATOR */

function calcSolar() {
  const input = document.getElementById('units');
  const units = Number(input?.value || 0);
  const el = document.getElementById('calcResult');
  if (!el) return;

  if (!Number.isFinite(units) || units <= 0) {
    el.textContent = 'Please enter your monthly electricity units.';
    input?.focus();
    return;
  }

  if (units > 750) {
    el.innerHTML = '<strong>Custom system assessment recommended</strong><br><span class="small">Your monthly usage is above the calculator range. Contact our team for a site and load assessment.</span>';
    const msg = 'Namaste SURYONIC ENERGY, my monthly electricity consumption is ' + Math.round(units) + ' units. Please suggest a suitable solar system and quotation.';
    el.insertAdjacentHTML('beforeend', '<p><a class="btn" target="_blank" rel="noopener" href="https://wa.me/918797711255?text=' + encodeURIComponent(msg) + '">Request Custom Quote on WhatsApp</a></p>');
    return;
  }

  const kw = Math.max(1, Math.ceil(units / 150));
  const packages = {
    1: { price: 80000, area: '10–15 sq. m' },
    2: { price: 150000, area: '15–25 sq. m' },
    3: { price: 215000, area: '20–35 sq. m' },
    4: { price: 260000, area: '25–45 sq. m' },
    5: { price: 300000, area: '30–55 sq. m' }
  };
  const pack = packages[kw];
  const money = n => '₹' + n.toLocaleString('en-IN');
  const message = 'Namaste SURYONIC ENERGY, my monthly electricity consumption is ' + Math.round(units) + ' units. The website suggested ' + kw + ' kW. Please arrange a site assessment and final quotation.';
  el.innerHTML =
    '<div class="card" style="margin-top:14px;text-align:left">' +
    '<div class="eyebrow" style="color:#1f8a5b">YOUR INDICATIVE SOLAR PLAN</div>' +
    '<div class="calc-result">' + kw + ' kW recommended</div>' +
    '<p><strong>Monthly usage:</strong> ' + Math.round(units) + ' units</p>' +
    '<p><strong>Website package price:</strong> ' + money(pack.price) + '</p>' +
    '<p><strong>Indicative roof space:</strong> ' + pack.area + '</p>' +
    '<p class="small">Price is an indicative package price, not a final offer. System sizing, components, roof area, generation and final price must be confirmed after site assessment. Subsidy is not deducted from this price.</p>' +
    '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/918797711255?text=' + encodeURIComponent(message) + '">Get Site Assessment on WhatsApp →</a> ' +
    '<a class="btn outline" href="contact.html">Submit Enquiry</a>' +
    '</div>';
}


/* WEBSITE ANIMATIONS AND FLOATING BUTTONS */

(function () {
  const reduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('img').forEach((img, i) => {
    if (i > 0 && !img.loading) {
      img.loading = 'lazy';
    }
  });

  const targets = document.querySelectorAll(
    'main > section:not(.hero), .grid > .card, .grid4 > .card, .project-card, .price-card, .stat, .contact-box, .review, .brand-strip span'
  );

  targets.forEach((el, i) => {
    el.classList.add('reveal');

    if (i % 5 === 1) el.classList.add('from-left');
    if (i % 5 === 3) el.classList.add('from-right');
  });

  const reveals = document.querySelectorAll('.reveal');

  if (reduced) {
    reveals.forEach(el => el.classList.add('show'));

  } else if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
          io.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.10,
      rootMargin: '0px 0px -35px'
    });

    reveals.forEach(el => io.observe(el));

  } else {
    reveals.forEach(el => el.classList.add('show'));
  }


  /* STAT COUNTERS */

  document.querySelectorAll('.stat b').forEach(el => {
    const raw = el.textContent.trim();
    const m = raw.match(/^(\d+)(.*)$/);

    if (!m) return;

    const target = Number(m[1]);
    const suffix = m[2] || '';

    if (reduced || target === 0) return;

    el.textContent = '0' + suffix;

    let started = false;

    const start = () => {
      if (started) return;
      started = true;

      const duration = 1250;
      const t0 = performance.now();

      const tick = now => {
        const p = Math.min((now - t0) / duration, 1);
        const ease = 1 - Math.pow(1 - p, 3);

        el.textContent =
          Math.round(target * ease) + suffix;

        if (p < 1) requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    };

    if ('IntersectionObserver' in window) {
      const o = new IntersectionObserver(es => {
        if (es.some(x => x.isIntersecting)) {
          start();
          o.disconnect();
        }
      }, { threshold: 0.45 });

      o.observe(el);

    } else {
      start();
    }
  });


  /* NAVIGATION SCROLL */

  let ticking = false;

  const onScroll = () => {
    if (ticking) return;

    ticking = true;

    requestAnimationFrame(() => {
      document.documentElement.classList.toggle(
        'nav-scrolled',
        window.scrollY > 18
      );

      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();


  /* CALL AND WHATSAPP BUTTONS */

  if (
    !location.pathname.endsWith('admin.html') &&
    !document.querySelector('.float')
  ) {
    const call = document.createElement('a');

    call.className = 'float callfloat';
    call.href = 'tel:+918797711255';
    call.setAttribute('aria-label', 'Call Suryonic Energy');
    call.textContent = '☎';

    const wa = document.createElement('a');

    wa.className = 'float';
    wa.href = 'https://wa.me/918797711255';
    wa.target = '_blank';
    wa.rel = 'noopener';
    wa.setAttribute('aria-label', 'WhatsApp Suryonic Energy');
    wa.textContent = '✆';

    document.body.append(call, wa);
  }

})();


/* SUPABASE CUSTOMER ENQUIRY SUBMISSION */

(function () {
  const form = document.getElementById('suryonicEnquiryForm');

  if (!form) return;

  const message = document.getElementById('msg');
  const button = document.getElementById('enquirySubmit');

  form.addEventListener('submit', async e => {
    e.preventDefault();

    if (
      !window.supabase ||
      !window.SURYONIC_SUPABASE_URL ||
      !window.SURYONIC_SUPABASE_ANON_KEY
    ) {
      if (message) {
        message.textContent =
          'Enquiry service unavailable. Please call or WhatsApp +91 8797711255.';
      }
      return;
    }

    const f = new FormData(form);
    const mobile = String(f.get('mobile') || '').trim();

    if (!/^[0-9+() -]{10,16}$/.test(mobile)) {
      if (message) {
        message.textContent = 'Please enter a valid mobile number.';
      }
      return;
    }

    const size = String(f.get('system_size_kw') || '').trim();

    const payload = {
      name: String(f.get('name') || '').trim(),
      mobile: mobile,
      email: String(f.get('email') || '').trim() || null,
      city: String(f.get('city') || '').trim() || null,
      service: String(f.get('service') || '').trim() || null,
      system_size_kw: size ? Number(size) : null,
      message: String(f.get('message') || '').trim(),
      status: 'new'
    };

    if (button) {
      button.disabled = true;
      button.textContent = 'Submitting…';
    }

    try {
      const client = window.supabase.createClient(
        window.SURYONIC_SUPABASE_URL,
        window.SURYONIC_SUPABASE_ANON_KEY
      );

      const { error } = await client
        .from('customer_enquiries')
        .insert(payload);

      if (error) throw error;

      if (message) {
        message.innerHTML =
          '<div class="success">Thank you! Your enquiry has been received. Our team will contact you soon.</div>';
      }

      form.reset();

    } catch (err) {
      console.error('Enquiry submission failed:', err);

      if (message) {
        message.innerHTML =
          '<div class="notice">We could not submit your enquiry. Please call or WhatsApp <a href="https://wa.me/918797711255">+91 8797711255</a>.</div>';
      }

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Submit Enquiry →';
      }
    }
  });

})();
