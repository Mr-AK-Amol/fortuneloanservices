// @ts-nocheck -- preserve the existing, audited DOM-driven form behavior during framework migration.
import applicationPricing from "../../lib/application-pricing.json";
import { amountToWords } from "../amountToWords";

document.addEventListener("contextmenu", event => event.preventDefault());

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  const blockedShortcut =
    event.key === "F12" ||
    (event.ctrlKey && event.shiftKey && ["i", "j", "c", "k"].includes(key)) ||
    (event.ctrlKey && ["u", "s"].includes(key));

  if (blockedShortcut) event.preventDefault();
});

export function initLegacyPage() {
  document.querySelectorAll("form").forEach((form) => {
    form.querySelectorAll("b, sup").forEach((marker) => {
      if (marker.textContent?.trim() === "*") marker.classList.add("required-symbol");
    });
    const walk = document.createTreeWalker(form, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      if (node.textContent?.trim() === "*") textNodes.push(node);
    }
    textNodes.forEach((node) => {
      const marker = document.createElement("span");
      marker.className = "required-symbol";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = "*";
      node.replaceWith(marker);
    });

    form.querySelectorAll("label").forEach((label) => {
      if (form.id === "quickInquiryForm" && !label.querySelector(".qi-label-title")) {
        const control = label.querySelector(":scope > input, :scope > select, :scope > textarea");
        if (control) {
          const title = document.createElement("span");
          title.className = "qi-label-title";
          while (label.firstChild && label.firstChild !== control) {
            title.appendChild(label.firstChild);
          }
          if (title.textContent?.trim()) label.insertBefore(title, control);
        }
      }
      const requiredTextNodes = Array.from(label.childNodes).filter(
        (node): node is Text => node.nodeType === Node.TEXT_NODE && node.textContent?.includes("*") === true
      );
      requiredTextNodes.forEach((node) => {
        const parts = node.textContent?.split("*") || [];
        if (parts.length < 2) return;
        const fragment = document.createDocumentFragment();
        parts.forEach((part, index) => {
          if (part) fragment.appendChild(document.createTextNode(part));
          if (index < parts.length - 1) {
            const marker = document.createElement("span");
            marker.className = "required-symbol";
            marker.setAttribute("aria-hidden", "true");
            marker.textContent = "*";
            fragment.appendChild(marker);
          }
        });
        node.replaceWith(fragment);
      });
    });
  });
  const runtimeFieldMessage = (field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string => {
    const key = `${field.id} ${field.name || ""}`.toLowerCase();
    const value = field.value.trim();
    if (!value) return "";

    if (/(mobile|phone|contact)/.test(key)) {
      const digits = value.replace(/\D/g, "");
      return /^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit mobile number starting with 6–9.";
    }
    if (/(^|[^a-z])(pan(?:no)?|panno)([^a-z0-9]|$)/.test(key)) {
      return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value.toUpperCase())
        ? ""
        : "Enter a valid PAN in format ABCDE1234F.";
    }
    if (/aadhaar|aadhar/.test(key)) {
      return /^\d{12}$/.test(value) ? "" : "Enter a valid 12-digit Aadhaar number.";
    }
    if (/(pincode|pin code|pin)/.test(key)) {
      return /^[1-9]\d{5}$/.test(value) ? "" : "Enter a valid 6-digit PIN code.";
    }
    if (field instanceof HTMLInputElement && field.type === "email") {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+\.[^\s@]*$/.test(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? ""
        : "Enter a valid email address.";
    }
    if (/amount/.test(key) && field instanceof HTMLInputElement && field.type === "number") {
      const amount = Number(value);
      return Number.isFinite(amount) && amount > 0
        ? ""
        : "Enter a valid amount greater than zero.";
    }
    return "";
  };

  const quickInputAlerts = new WeakMap<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, number>();
  const showQuickInputAlert = (field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, message: string) => {
    if (!message || !field.value.trim()) return;
    const existing = quickInputAlerts.get(field);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      if (runtimeFieldMessage(field) !== message) return;
      field.setAttribute("aria-invalid", "true");
      field.closest("label")?.classList.add("field-invalid");
    }, 500);
    quickInputAlerts.set(field, timer);
  };

  const bindRealtimeValidation = (field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
    if (/(mobile|phone|contact)/.test(`${field.id} ${field.name || ""}`.toLowerCase())) {
      field.setAttribute("inputmode", "numeric");
      field.setAttribute("maxlength", "10");
      field.addEventListener("input", () => {
        field.value = field.value.replace(/\D/g, "").slice(0, 10);
      });
    }
    if (/(^|[^a-z])(pan(?:no)?|panno)([^a-z0-9]|$)/.test(`${field.id} ${field.name || ""}`.toLowerCase())) {
      field.setAttribute("maxlength", "10");
      field.addEventListener("input", () => {
        field.value = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
      });
    }
    if (/aadhaar|aadhar/.test(`${field.id} ${field.name || ""}`.toLowerCase())) {
      field.setAttribute("inputmode", "numeric");
      field.setAttribute("maxlength", "12");
      field.addEventListener("input", () => {
        field.value = field.value.replace(/\D/g, "").slice(0, 12);
      });
    }
    if (/(pincode|pin code|pin)/.test(`${field.id} ${field.name || ""}`.toLowerCase())) {
      field.setAttribute("inputmode", "numeric");
      field.setAttribute("maxlength", "6");
      field.addEventListener("input", () => {
        field.value = field.value.replace(/\D/g, "").slice(0, 6);
      });
    }

    let message = field.parentElement?.querySelector<HTMLElement>(".runtime-field-error");
    if (!message) {
      message = document.createElement("small");
      message.className = "runtime-field-error";
      message.setAttribute("aria-live", "polite");
      field.insertAdjacentElement("afterend", message);
    }
    const update = () => {
      const error = runtimeFieldMessage(field);
      field.setCustomValidity(error);
      field.setAttribute("aria-invalid", error ? "true" : "false");
      message.textContent = error;
      if (error) showQuickInputAlert(field, error);
    };
    field.addEventListener("input", update);
    field.addEventListener("blur", () => {
      update();
    });
    update();
  };

  document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "input, select, textarea"
  ).forEach(bindRealtimeValidation);
  const amountInputs = Array.from(document.querySelectorAll<HTMLInputElement>(
    'input[type="number"][name="loanAmount"], input#inqAmount, input#aptAmount, input#loanAmount'
  ));

  amountInputs.forEach((input, index) => {
    const wordsId = `${input.id || `legacyLoanAmount${index + 1}`}Words`;
    let words = document.getElementById(wordsId) as HTMLElement | null;
    if (!words) {
      words = document.createElement('small');
      words.id = wordsId;
      words.className = 'amount-in-words';
      words.setAttribute('aria-live', 'polite');

      const aptField = input.closest('.apt-field');
      if (aptField) {
        const chips = aptField.querySelector('.apt-amount-chips');
        aptField.insertBefore(words, chips);
      } else if (input.parentElement?.classList.contains('form-field')) {
        input.parentElement.appendChild(words);
      } else if (input.parentElement?.tagName === 'LABEL') {
        input.parentElement.appendChild(words);
      } else {
        input.insertAdjacentElement('afterend', words);
      }
    }

    const updateWords = () => {
      const text = amountToWords(input.value);
      words.textContent = text;
      words.hidden = !text;
    };
    input.addEventListener('input', updateWords);
    updateWords();
  });

  const getQuickApplicationPricing=(form)=>{
    const plan=applicationPricing.plans.find(item=>item.id===form.dataset.applicationPlan);
    const selectedAddOnIds=Array.from(form.querySelectorAll("input[data-addon-id]:checked")).map(input=>input.value);
    const selectedAddOns=applicationPricing.addOns.filter(service=>selectedAddOnIds.includes(service.id));
    if(!plan||selectedAddOns.length!==selectedAddOnIds.length||selectedAddOns.some(service=>!service.eligiblePlans.includes(plan.id)))return null;
    return {plan,selectedAddOnIds,selectedAddOns,baseFee:plan.fee+selectedAddOns.reduce((total,service)=>total+service.fee,0)};
  };
  const preloader = document.getElementById("preloader");
  const header = document.getElementById("header");
  const progressBar = document.getElementById("progressBar");
  const backTop = document.getElementById("backTop");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  if (preloader) {
    setTimeout(() => {
      preloader.style.opacity = "0";
      preloader.style.pointerEvents = "none";
      setTimeout(() => preloader.remove(), 650);
    }, 700);
  }

  // Mobile navigation
  if(menuToggle && navLinks){
  menuToggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", open);
    menuToggle.querySelectorAll("span")[0].style.transform = open ? "translateY(7px) rotate(45deg)" : "";
    menuToggle.querySelectorAll("span")[1].style.opacity = open ? "0" : "1";
    menuToggle.querySelectorAll("span")[2].style.transform = open ? "translateY(-7px) rotate(-45deg)" : "";
  });
  navLinks.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.querySelectorAll("span")[0].style.transform = "";
    menuToggle.querySelectorAll("span")[1].style.opacity = "1";
    menuToggle.querySelectorAll("span")[2].style.transform = "";
  }));
  }

  // Scroll UI
  function onScroll(){
    const y = window.scrollY;
    if(header) header.classList.toggle("scrolled", y > 25);
    if(backTop) backTop.classList.toggle("show", y > 500);
    const doc = document.documentElement;
    const progress = (y / (doc.scrollHeight - doc.clientHeight)) * 100;
    if(progressBar) progressBar.style.width = progress + "%";
  }
  window.addEventListener("scroll", onScroll, {passive:true});
  onScroll();
  if(backTop) backTop.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));

  // Reveal animations
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, {threshold:.12});
  document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

  // Animated counters
  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if(!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.target || 0);
      let current = 0;
      const step = Math.max(1, Math.ceil(target / 55));
      const timer = setInterval(() => {
        current += step;
        if(current >= target){ current = target; clearInterval(timer); }
        el.textContent = current.toLocaleString();
      }, 22);
      counterObserver.unobserve(el);
    });
  }, {threshold:.8});
  document.querySelectorAll(".counter").forEach(el => counterObserver.observe(el));

  // Loan category filter — scope to the product grid (not decorative hero cards).
  const filters = document.querySelectorAll(".product-filters .filter");
  const productGrid = document.getElementById("loanGrid");
  const productCards = productGrid ? Array.from(productGrid.querySelectorAll(".product-card")) : [];
  const productCounts = {};
  ["all", "individual", "business", "property", "specialized"].forEach(category => {
    productCounts[category] = category === "all" ? productCards.length : productCards.filter(card => card.dataset.category === category).length;
    document.querySelectorAll(`[data-filter-count="${category}"]`).forEach(el => el.textContent = productCounts[category]);
  });
  const applyProductFilter = category => {
    if (!productGrid) return;
    filters.forEach(button => {
      const active = button.dataset.filter === category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    productCards.forEach((card, index) => {
      const visible = category === "all" || card.dataset.category === category;
      card.hidden = !visible;
      card.classList.toggle("filter-enter", visible);
      if (visible) card.style.animationDelay = `${Math.min(index % 4, 3) * 35}ms`;
    });
  };
  filters.forEach(button => button.addEventListener("click", () => applyProductFilter(button.dataset.filter)));
  if (filters.length) applyProductFilter(document.querySelector(".product-filters .filter.active")?.dataset.filter || "all");

  // Accessible viewport-triggered process timeline.
  const processSection = document.querySelector("#process");
  if (processSection) {
    const activateProcess = () => processSection.classList.add("process-animated");
    if ("IntersectionObserver" in window) {
      const processObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          activateProcess();
          processObserver.disconnect();
        }
      }, { threshold: 0.25 });
      processObserver.observe(processSection);
    } else activateProcess();
  }

  const moreProductsToggle = document.getElementById("moreProductsToggle");
  const moreProducts = document.getElementById("moreProducts");
  if(moreProductsToggle && moreProducts){
    moreProductsToggle.addEventListener("click", () => {
      const expanded = moreProductsToggle.getAttribute("aria-expanded") !== "true";
      moreProductsToggle.setAttribute("aria-expanded", String(expanded));
      moreProducts.hidden = !expanded;
      moreProductsToggle.textContent = expanded ? "Show Less" : "Know More";
    });
  }

  // Animated partner directory: exactly two horizontal rows per active category.
  // Existing partner cards are split across two tracks, then duplicated for seamless looping.
  document.querySelectorAll(".partner-panel .partner-logo-grid").forEach(grid => {
    const cards = Array.from(grid.querySelectorAll(":scope > .partner-logo-card"));
    if (!cards.length) return;
    const marquee = document.createElement("div");
    marquee.className = "partner-marquee";
    [0, 1].forEach(rowIndex => {
      const row = document.createElement("div");
      row.className = "partner-marquee-row" + (rowIndex === 1 ? " partner-marquee-reverse" : "");
      row.style.setProperty("--partner-duration", `${Math.max(24, 30 + cards.length * 1.15 + rowIndex * 5)}s`);
      const track = document.createElement("div");
      track.className = "partner-marquee-track";
      const rowCards = cards.filter((_, index) => index % 2 === rowIndex);
      rowCards.forEach(card => track.appendChild(card));
      rowCards.forEach(card => {
        const clone = card.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.querySelectorAll("a,button").forEach(el => el.setAttribute("tabindex", "-1"));
        track.appendChild(clone);
      });
      row.appendChild(track);
      marquee.appendChild(row);
    });
    grid.replaceWith(marquee);
  });

  // Partner tabs
  const tabs = document.querySelectorAll(".partner-tab");
  const panels = document.querySelectorAll(".partner-panel");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      panels.forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.partner).classList.add("active");
    });
  });

  // Seamless right-to-left lender-logo streams in the hero (inspired by the reference layout).
  // Logo icons use domain favicons; text labels remain readable if a favicon cannot load.
  const bankStreams = document.getElementById("heroBankStreams");
  if (bankStreams) {
    const lenders = [
      { name: "Tata Capital", domain: "tatacapital.com", short: "TATA" },
      { name: "Shriram Finance", domain: "shriramfinance.in", short: "SF" },
      { name: "HDFC Bank", domain: "hdfcbank.com", short: "HDFC" },
      { name: "ICICI Bank", domain: "icicibank.com", short: "ICICI" },
      { name: "Bajaj Finance", domain: "bajajfinserv.in", short: "BAJAJ" },
      { name: "State Bank of India", domain: "sbi.co.in", short: "SBI" },
      { name: "Axis Bank", domain: "axisbank.com", short: "AXIS" },
      { name: "L&T Finance", domain: "ltfinance.com", short: "L&T" },
      { name: "Aditya Birla Finance", domain: "adityabirlacapital.com", short: "AB" },
      { name: "Kotak Mahindra Bank", domain: "kotak.com", short: "KOTAK" },
      { name: "IDFC FIRST Bank", domain: "idfcfirstbank.com", short: "IDFC" },
      { name: "Mahindra Finance", domain: "mahindrafinance.com", short: "MF" },
      { name: "Poonawalla Fincorp", domain: "poonawallafincorp.com", short: "PF" },
      { name: "IndusInd Bank", domain: "indusind.com", short: "INDUS" },
      { name: "Muthoot Finance", domain: "muthootfinance.com", short: "MUTHOOT" },
      { name: "Yes Bank", domain: "yesbank.in", short: "YES" }
    ];
    const makeTrack = (items, laneIndex) => {
      const lane = document.createElement("div");
      lane.className = "bank-stream-lane" + (laneIndex % 2 === 1 ? " bank-stream-reverse" : "");
      lane.style.setProperty("--stream-duration", `${38 + laneIndex * 3}s`);
      const track = document.createElement("div");
      track.className = "bank-stream-track";
      const repeated = [...items, ...items];
      repeated.forEach((lender, i) => {
        const card = document.createElement("div");
        card.className = "bank-stream-card";
        card.setAttribute("aria-hidden", "true");
        const logo = document.createElement("span");
        logo.className = "bank-stream-logo";
        const img = document.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(lender.domain)}&sz=64`;
        img.onerror = () => { img.remove(); logo.textContent = lender.short; };
        logo.appendChild(img);
        const name = document.createElement("span");
        name.className = "bank-stream-name";
        name.textContent = lender.name;
        card.append(logo, name);
        track.appendChild(card);
      });
      lane.appendChild(track);
      bankStreams.appendChild(lane);
    };
    makeTrack(lenders.slice(0, 10), 0);
    makeTrack(lenders.slice(4, 14), 1);
    makeTrack(lenders.slice(2, 12), 2);
    makeTrack(lenders.slice(6, 16), 3);
    makeTrack(lenders.slice(0, 10), 4);
  }

  // Homepage hero carousel (rotation is enabled only when multiple slides exist).
  const heroCarousel = document.getElementById("heroSlides");
  if (heroCarousel) {
    const heroSlides = Array.from(heroCarousel.querySelectorAll("[data-hero-slide]"));
    const heroSection = heroCarousel.closest(".hero");
    const heroPrev = heroSection?.querySelector("[data-hero-prev]");
    const heroNext = heroSection?.querySelector("[data-hero-next]");
    const navratriHero = heroCarousel.querySelector(".navratri-hero");
    const cityCards = Array.from(heroCarousel.querySelectorAll(".city-preview-card"));
    const cityPrevButton = heroCarousel.querySelector("[data-city-prev]");
    const cityNextButton = heroCarousel.querySelector("[data-city-next]");
    let cityRotationTimer = null;
    let activeCityIndex = 0;
    const showCity = index => {
      if (!cityCards.length) return;
      // Strict source-order cycle: each of the 18 city cards appears once, then the cycle restarts at city 1.
      activeCityIndex = ((index % cityCards.length) + cityCards.length) % cityCards.length;
      cityCards.forEach((card, cardIndex) => {
        const active = cardIndex === activeCityIndex;
        card.classList.toggle("is-city-active", active);
        card.setAttribute("aria-hidden", String(!active));
        card.style.zIndex = active ? "2" : "0";
        const image = card.querySelector("img");
        if (image) {
          image.loading = "eager";
          image.decoding = "async";
          image.onerror = () => {
            image.style.display = "none";
            const stage = image.parentElement;
            if (stage) {
              stage.style.background = "linear-gradient(135deg,#eef3f9,#dce6f3)";
              stage.dataset.imageFallback = `${image.alt || "City"} image unavailable`;
            }
          };
        }
      });
    };
    const startCityRotation = () => {
      window.clearInterval(cityRotationTimer);
      showCity(0);
      cityRotationTimer = window.setInterval(() => showCity(activeCityIndex + 1), 3000);
    };
    const stopCityRotation = () => {
      window.clearInterval(cityRotationTimer);
      cityRotationTimer = null;
    };
    let startNavratriAnimation = () => {};
    let stopNavratriAnimation = () => {};
    let activeSlideIndex = heroSlides.findIndex(slide => slide.classList.contains("is-active"));
    let navratriTimers = [];
    let navratriFrame = null;
    let heroRotationTimer = null;

    if (activeSlideIndex < 0) activeSlideIndex = 0;

    if (navratriHero && navratriHero.querySelector(".loan-card") && navratriHero.querySelector("[data-navratri-amount]")) {
      const cards = Array.from(navratriHero.querySelectorAll(".loan-card"));
      const amount = navratriHero.querySelector("[data-navratri-amount]");
      const count = navratriHero.querySelector("[data-navratri-count]");
      const due = navratriHero.querySelector("[data-navratri-due]");
      const center = navratriHero.querySelector(".center-card");
      const centerLabel = navratriHero.querySelector(".center-label");
      const savingNote = navratriHero.querySelector("[data-navratri-saving]");
      const bars = Array.from(navratriHero.querySelectorAll(".bars span"));
      const existingTotal = 65600;
      const singleEmi = 15000;

      const formatINR = value => "₹" + Math.round(value).toLocaleString("en-IN");
      const scheduleNavratri = (callback, delay) => {
        const timer = window.setTimeout(callback, delay);
        navratriTimers.push(timer);
      };
      const clearNavratriAnimation = () => {
        navratriTimers.forEach(window.clearTimeout);
        navratriTimers = [];
        if (navratriFrame !== null) {
          window.cancelAnimationFrame(navratriFrame);
          navratriFrame = null;
        }
      };
      const setExistingState = () => {
        center.classList.remove("single-emi", "amount-settled");
        centerLabel.textContent = "Your EMIs today";
        count.textContent = "5 EMIs";
        due.textContent = "5 due dates";
        savingNote.textContent = "Illustrative comparison only. Actual EMIs vary by lender.";
        bars.forEach(bar => {
          bar.style.opacity = "1";
          bar.style.flex = "1";
        });
      };
      const setSingleState = () => {
        center.classList.add("single-emi", "amount-settled");
        centerLabel.textContent = "One simple EMI";
        count.textContent = "1 EMI";
        due.textContent = "1 due date";
        savingNote.textContent = "Illustration only; EMI and savings vary by lender.";
        bars.forEach((bar, index) => {
          bar.style.opacity = index === 0 ? "1" : ".22";
          bar.style.flex = index === 0 ? "1.6" : "1";
        });
      };
      const resetNavratriAnimation = () => {
        clearNavratriAnimation();
        cards.forEach(card => {
          card.classList.remove("to-background", "from-background", "hidden", "depth-front", "depth-back");
          card.style.transitionDelay = "";
        });
        amount.classList.remove("amount-roll-in", "amount-roll-out", "amount-fade-in", "amount-fade-out");
        amount.textContent = formatINR(existingTotal);
        setExistingState();
      };
      stopNavratriAnimation = resetNavratriAnimation;
      const smoothCount = (from, to, duration, callback) => {
        if (navratriFrame !== null) window.cancelAnimationFrame(navratriFrame);
        amount.classList.remove("amount-roll-in", "amount-roll-out");
        void amount.offsetWidth;
        amount.classList.add("amount-roll-out");
        scheduleNavratri(() => {
          amount.textContent = formatINR(from);
          amount.classList.remove("amount-roll-out");
          amount.classList.add("amount-roll-in");
          const start = performance.now();
          const frame = now => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = progress < .5
              ? 4 * progress * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 3) / 2;
            amount.textContent = formatINR(from + (to - from) * eased);
            if (progress < 1) {
              navratriFrame = window.requestAnimationFrame(frame);
            } else {
              amount.textContent = formatINR(to);
              amount.classList.remove("amount-roll-in");
              navratriFrame = null;
              callback?.();
            }
          };
          navratriFrame = window.requestAnimationFrame(frame);
        }, 160);
      };
      const moveCardsBehind = () => {
        cards.forEach((card, index) => {
          card.classList.remove("from-background", "hidden", "depth-front", "depth-back");
          card.style.transitionDelay = `${index * 18}ms`;
          card.classList.add("to-background");
        });
      };
      const bringCardsForward = () => {
        cards.forEach((card, index) => {
          card.classList.remove("to-background", "hidden", "depth-back");
          card.style.transitionDelay = `${index * 12}ms`;
          card.classList.add("from-background");
        });
        scheduleNavratri(() => {
          cards.forEach(card => {
            card.classList.remove("from-background");
            card.style.transitionDelay = "";
          });
        }, 950);
      };
      startNavratriAnimation = () => {
        resetNavratriAnimation();
        scheduleNavratri(moveCardsBehind, 250);
        scheduleNavratri(() => {
          setSingleState();
          smoothCount(existingTotal, singleEmi, 850);
        }, 1350);
        scheduleNavratri(() => {
          smoothCount(singleEmi, existingTotal, 750, setExistingState);
          bringCardsForward();
        }, 3550);
      };

      amount.textContent = formatINR(existingTotal);
    }

    const scheduleHeroRotation = () => {
      window.clearTimeout(heroRotationTimer);
      if (heroSlides.length < 2) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Swap automatically between hero slides every 15 seconds.
      const dwellTime = 15000;
      heroRotationTimer = window.setTimeout(() => {
        showSlide(activeSlideIndex + 1);
      }, dwellTime);
    };

    const showSlide = index => {
      if (!heroSlides.length) return;
      if (activeSlideIndex === 1 && index % heroSlides.length !== 1) {
        stopNavratriAnimation();
      }
      activeSlideIndex = (index + heroSlides.length) % heroSlides.length;
      if (activeSlideIndex === 1 && cityCards.length) startCityRotation();
      else stopCityRotation();
      heroSlides.forEach((slide, slideIndex) => {
        const isActive = slideIndex === activeSlideIndex;
        slide.classList.toggle("is-active", isActive);
        slide.setAttribute("aria-hidden", String(!isActive));
        slide.inert = !isActive;
      });
      if (activeSlideIndex === 1 && navratriHero) {
        startNavratriAnimation();
      }
      if (heroSection) heroSection.classList.toggle("is-city-slide", activeSlideIndex === 1);
      scheduleHeroRotation();
    };

    if (heroPrev) heroPrev.addEventListener("click", () => showSlide(activeSlideIndex - 1));
    if (heroNext) heroNext.addEventListener("click", () => showSlide(activeSlideIndex + 1));
    heroSection?.addEventListener("click", event => {
      if (!(event.target instanceof Element) || event.target.closest("a, button, input, select, textarea, [role='button'], .hero-carousel-controls")) return;
      const bounds = heroSection.getBoundingClientRect();
      showSlide(event.clientX < bounds.left + bounds.width / 2 ? activeSlideIndex - 1 : activeSlideIndex + 1);
    });
    // Manual navigation changes the active city only; the 3-second interval continues.
    cityPrevButton?.addEventListener("click", () => {
      if (activeSlideIndex === 1) showCity(activeCityIndex - 1);
    });
    cityNextButton?.addEventListener("click", () => {
      if (activeSlideIndex === 1) showCity(activeCityIndex + 1);
    });
    scheduleHeroRotation();
  }

  // Particle field
  const particleWrap = document.getElementById("particles");
  if (particleWrap) {
    for(let i=0;i<42;i++){
      const p = document.createElement("span");
      p.className = "particle";
      p.style.left = Math.random()*100 + "%";
      p.style.top = (45 + Math.random()*55) + "%";
      p.style.animationDuration = (7 + Math.random()*10) + "s";
      p.style.animationDelay = (-Math.random()*10) + "s";
      particleWrap.appendChild(p);
    }
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const quickModal = document.getElementById("quickInquiryModal");
  const quickForm = document.getElementById("quickInquiryForm");
  if (quickModal && quickForm) {
    const planGrid=quickModal.querySelector(".qi-plan-grid");
    if(planGrid)planGrid.innerHTML=applicationPricing.plans.map(plan=>`
      <article class="qi-plan-card qi-plan-${plan.id}">
        <div class="qi-plan-top">${plan.badge?`<span class="qi-plan-popular">${plan.badge}</span>`:""}<span class="qi-plan-tag">${plan.tag}</span></div>
        <h3>${plan.name}</h3>
        <p>${plan.description}</p>
        <ul>${plan.services.map(service=>`<li>${service}</li>`).join("")}</ul>
        <footer class="qi-plan-card-footer">
          <div class="qi-plan-card-price"><small>APPLICATION FEE</small><strong>₹${plan.fee.toLocaleString("en-IN")}</strong></div>
              <button type="button" class="qi-plan-button qi-plan-button-${plan.id}" data-select-plan="${plan.id}" aria-label="Select ${plan.name}">${plan.label} <span aria-hidden="true">↗</span></button>
        </footer>
      </article>`).join("");
    quickForm.querySelector("#qiAddOnServices")?.remove();
    const freeUpgradeTerms=quickModal.querySelector('[data-plan-terms="free"]');
    freeUpgradeTerms?.querySelectorAll("li").forEach(item=>{
      if(item.textContent.includes("Upgrade Options"))item.innerHTML="<strong>Upgrade Options:</strong> Customers may voluntarily select Professional Application for ₹2,999, Premium Application for ₹5,999 or Elite Application for ₹14,999, inclusive of applicable GST and subject to valid promotional discounts. Upgrading is optional and requires separate consent.";
    });
    const quickCard = quickModal.querySelector(".quick-inquiry-card");
    let previousFocus = null;
    const focusableSelector = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";
    const openQuickInquiry = () => {
      previousFocus = document.activeElement;
      quickModal.classList.add("is-open");
      quickModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("quick-inquiry-open");
      quickModal.querySelector("#qiPlanSelector")?.focus?.();
    };
    const closeQuickInquiry = () => {
      quickModal.classList.remove("is-open");
      quickModal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("quick-inquiry-open");
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
    quickModal.querySelector(".quick-inquiry-close")?.addEventListener("click", closeQuickInquiry);
    quickModal.querySelector("[data-close-quick]")?.addEventListener("click", closeQuickInquiry);
    quickModal.querySelector(".quick-inquiry-visit")?.addEventListener("click", closeQuickInquiry);
    quickModal.querySelector("#qiGoWebsite")?.addEventListener("click", closeQuickInquiry);
    const planSelector=quickModal.querySelector("#qiPlanSelector"), planForm=quickModal.querySelector("#quickInquiryForm"), planIntro=quickModal.querySelector("#qiFormIntro"), selectedPlanBar=quickModal.querySelector("#qiSelectedPlanBar");
    const applyPlan=(plan)=>{
      if(!planForm)return;
      const isPaid=plan!=="free";
      const selected=applicationPricing.plans.find(item=>item.id===plan);
      if(!selected)return;
      planForm.dataset.applicationPlan=plan;
      planForm.querySelectorAll("[data-plan-terms]").forEach(section=>{
        section.hidden=section.dataset.planTerms==="free"?plan!=="free":!isPaid;
      });
      planForm.querySelectorAll("[data-terms-plan-name]").forEach(node=>{node.textContent=selected.name;});
      planForm.querySelectorAll("[data-terms-plan-fee]").forEach(node=>{node.textContent=selected.fee.toLocaleString("en-IN");});
      planForm.querySelectorAll("[data-terms-plan-timeline]").forEach(node=>{
        const li=node.closest("li");
        if(selected.timelineDays===null){
          if(li){
            li.dataset.originalTimelineHtml=li.dataset.originalTimelineHtml||li.innerHTML;
            li.innerHTML="<strong>Indicative Processing Timeline:</strong> The Elite Application service engagement period is agreed and confirmed through the dedicated Relationship Manager. Processing remains subject to complete documents, customer eligibility and lender assessment.";
          }
        } else {
          if(li?.dataset.originalTimelineHtml){
            li.innerHTML=li.dataset.originalTimelineHtml;
            delete li.dataset.originalTimelineHtml;
          }
          const restoredNode=li?.querySelector("[data-terms-plan-timeline]");
          if(restoredNode)restoredNode.textContent=String(selected.timelineDays);
        }
      });
      planSelector.hidden=true;
      planForm.hidden=false;
      if(planIntro)planIntro.hidden=false;
      const title=quickModal.querySelector("#quickInquiryTitle");
      if(title)title.hidden=false;
      if(selectedPlanBar){selectedPlanBar.hidden=false;selectedPlanBar.dataset.plan=plan;}
      const label=quickModal.querySelector("#qiSelectedPlanLabel");
      if(label)label.textContent=selected.label;
      const promo=planForm.querySelector(".qi-promo-interest-field");
      if(promo)promo.hidden=!isPaid;
      const promoSelect=planForm.elements.namedItem("promoCodeInterest");
      if(promoSelect){promoSelect.disabled=!isPaid;promoSelect.required=isPaid;promoSelect.value=isPaid?"No":"";}
      const codeField=planForm.querySelector(".qi-promo-code-field");
      if(codeField)codeField.hidden=true;
      const codeInput=planForm.elements.namedItem("promoCode");
      if(codeInput){codeInput.required=false;codeInput.value="";codeInput.disabled=!isPaid;codeInput.setCustomValidity("");}
      const fee=planForm.querySelector("#qiTermsFinalAmount");
      if(fee)fee.textContent=selected.fee.toLocaleString("en-IN");
      if(typeof window.flsSyncPlan==="function")window.flsSyncPlan();
    };
    quickModal.querySelectorAll("[data-select-plan]").forEach(button=>button.addEventListener("click",()=>applyPlan(button.dataset.selectPlan)));
    quickModal.querySelector("#qiChangePlan")?.addEventListener("click",()=>{planForm.hidden=true;if(planIntro)planIntro.hidden=true;const title=quickModal.querySelector("#quickInquiryTitle");if(title)title.hidden=true;if(selectedPlanBar)selectedPlanBar.hidden=true;planSelector.hidden=false;});
    document.addEventListener("keydown", event => {
      if (!quickModal.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        closeQuickInquiry();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(quickModal.querySelectorAll(focusableSelector))
        .filter(element => element.getClientRects().length);
      if (!focusable.length) {
        event.preventDefault();
        quickCard?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    window.setTimeout(openQuickInquiry, preloader ? 1400 : 0);
  }
  if (quickForm) {
    const paymentConsent = document.getElementById("qiPaymentConsent");
    const panInput = quickForm.querySelector('input[name="panNo"]');
    panInput?.addEventListener("input", () => { const pos=panInput.selectionStart; panInput.value=panInput.value.toUpperCase(); if(pos!==null) panInput.setSelectionRange(pos,pos); });
    const finalSubmitButton=document.getElementById("qiFinalSubmit"), paymentStatus=document.getElementById("qiPaymentStatus");
    const paymentStatusSelect=quickForm.elements.namedItem("paymentStatus"), paymentStatusField=quickForm.querySelector(".qi-payment-status-field");
    const promoInterest=quickForm.elements.namedItem("promoCodeInterest"), promoInterestField=quickForm.querySelector(".qi-promo-interest-field"), promoCodeInput=quickForm.elements.namedItem("promoCode"), promoCodeField=quickForm.querySelector(".qi-promo-code-field"), promoCodeStatus=document.getElementById("qiPromoStatus"), promoCodeLabel=document.getElementById("qiPromoLabel");
    const paymentCard=quickForm.querySelector(".qi-payment-inline"), paymentQrWrap=document.getElementById("qiPaymentQrWrap"), paymentTitle=document.getElementById("qiPaymentInlineTitle"), paymentInstructions=document.getElementById("qiPaymentInstructions"), paymentConsentCopy=quickForm.querySelector(".qi-application-consent .quick-inquiry-consent span");
    const gstField=quickForm.querySelector(".qi-gst-field"), companyField=quickForm.querySelector(".qi-company-field"), employmentType=quickForm.elements.namedItem("employmentType"), companyNameField=quickForm.querySelector("#qiCompanyNameField"), companyNameInput=quickForm.elements.namedItem("companyName"), companyNameLabel=quickForm.querySelector("#qiCompanyNameLabel");
    const pinInput=quickForm.elements.namedItem("pincode"), stateInput=quickForm.elements.namedItem("state"), cityInput=quickForm.elements.namedItem("city"), pinStatus=document.getElementById("qiPinStatus");
    const qrImage=document.getElementById("qiDynamicQr"), qrAmountText=document.getElementById("qiQrAmountText");
    const selectedAddOnIds=()=>[];
    const getSelectedPlan=()=>applicationPricing.plans.find(plan=>plan.id===quickForm.dataset.applicationPlan);
    const getSelectedPlanName=()=>getSelectedPlan()?.name||"Application";
    const feeForSelection=()=>getQuickApplicationPricing(quickForm)?.baseFee||0;
    const formatINR=value=>Number(value||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
    let validatedPromo=null, appliedPromo=null, lastPromoInputValue=null, promoVersion=0, promoTimer=null, promoController=null, pinTimer=null, pinController=null;
    const showPromoMessage=(message,kind="")=>{if(!promoCodeStatus)return;promoCodeStatus.textContent=message;promoCodeStatus.classList.toggle("is-error",kind==="error");promoCodeStatus.classList.toggle("is-success",kind==="success");};
    const getAmount=()=>appliedPromo?Number(appliedPromo.finalConsultancyFee):feeForSelection();
    const updateQr=(amount, visible)=>{
      if(!qrImage||!paymentQrWrap)return;
      if(!visible||amount<=0){paymentQrWrap.hidden=true;return;}
      const upi=qrImage.dataset.upiId||"9028346900@rapl";
      const uri=`upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent("Fortune Loan Services")}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent("Consultancy Fee")}`;
      qrImage.src=`https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(uri)}`;
      paymentQrWrap.hidden=false;
      if(qrAmountText)qrAmountText.textContent=`Scan to pay ₹${formatINR(amount)} exactly.`;
    };
    const syncPaymentUI=()=>{
      const fee=feeForSelection(), payable=getAmount(), percent=appliedPromo?.discountPercent||0;
      const mode=promoInterest?.value||"";
      const isFree=fee===0;
      quickForm.querySelectorAll("[data-plan-terms]").forEach(section=>{section.hidden=section.dataset.planTerms==="free"?!isFree:isFree;});
      const promoMode=mode==="Yes"&&!isFree;
      const waitingForPromo=promoMode&&!appliedPromo;
      const paymentReady=isFree||!!mode&&!waitingForPromo;
      quickForm.dataset.baseConsultancyFee=String(fee);quickForm.dataset.finalConsultancyFee=String(payable);quickForm.dataset.discountPercent=String(percent);quickForm.dataset.discountAmount=String(appliedPromo?.discountAmount||0);quickForm.dataset.appliedPromoCode=appliedPromo?.code||"";
      if(paymentCard)paymentCard.hidden=isFree||!paymentReady;
      if(paymentTitle)paymentTitle.innerHTML=waitingForPromo?"Enter your promo code to unlock the discounted payment QR":appliedPromo?`<span class="qi-payment-choice">${percent}% PROMOTIONAL OFFER</span><br><s class="qi-original-fee">Base amount ₹${fee.toLocaleString("en-IN")}</s><br><span class="qi-discount-line">Discount: ${percent}% (−₹${formatINR(appliedPromo.discountAmount)})</span><br><span class="qi-final-fee">Final payable amount: ₹${formatINR(payable)}</span>`:`<span class="qi-payment-choice">STANDARD PAYMENT</span><br><span class="qi-final-fee">Final payable amount: ₹${fee.toLocaleString("en-IN")}</span>`;
      if(paymentInstructions)paymentInstructions.textContent=waitingForPromo?(mode==="Yes"?"Enter the promo code provided by Aamin Khan to verify your discounted consultancy fee.":"Enter the official daily promo code."):payable===0?"No payment is due; QR payment is not required.":appliedPromo?`Promo code verified successfully. Scan the QR code to pay the discounted consultancy fee of ₹${formatINR(payable)}.`:`Scan the QR code to pay the consultancy fee of ₹${formatINR(payable)}.`;
      updateQr(payable,!isFree&&paymentReady&&payable>0);
      const waived=paymentReady&&payable===0&&!!appliedPromo;
      if(paymentStatusField)paymentStatusField.hidden=isFree||!paymentReady||waived;
      if(paymentStatusSelect){paymentStatusSelect.required=!isFree&&paymentReady&&!waived;if(waived)paymentStatusSelect.value="Waived by Promo Code";else if(!paymentReady||paymentStatusSelect.value==="Waived by Promo Code")paymentStatusSelect.value="";}
      const selectedPlanName=getSelectedPlanName();
      if(paymentConsentCopy)paymentConsentCopy.textContent=`I confirm that the information I provide is true, accurate and complete to the best of my knowledge. I authorize Fortune Loan Services to collect, process, store and verify my information for handling my enquiry or application, as applicable. I have read, understood and agree to the ${selectedPlanName} Terms & Conditions and the Privacy Policy. I consent to receive service-related communications, updates, confirmations and notifications through SMS, Email, WhatsApp or RCS. Promotional and marketing communications are optional and are not a condition for submitting this form or receiving the requested service.`;
      const termsFinalAmount=document.getElementById("qiTermsFinalAmount");if(termsFinalAmount)termsFinalAmount.textContent=fee.toLocaleString("en-IN");
    };
    const refreshConditionalFields=()=>{
      const salaried=String(employmentType?.value || "")==="Salaried";
      const employmentSelected=String(employmentType?.value || "").trim()!=="";
      const quickTitle=document.getElementById("quickInquiryTitle");
      if(quickTitle)quickTitle.textContent=salaried?"Salaried Person Details":"Tell us what you need.";
      if(gstField){gstField.hidden=salaried;const control=gstField.querySelector("select");if(control){control.required=!salaried;if(salaried)control.value="";}}
      if(companyField){
        const visibleForEmployment=!salaried&&employmentSelected;
        companyField.hidden=!visibleForEmployment;
        companyField.style.display=visibleForEmployment?"flex":"none";
        companyField.setAttribute("aria-hidden",String(!visibleForEmployment));
        const control=companyField.querySelector("select");
        if(control){
          control.disabled=!visibleForEmployment;
          control.required=visibleForEmployment;
          if(salaried)control.value="";
        }
      }
      if(companyNameField&&companyNameInput){
        companyNameField.hidden=!employmentSelected;
        companyNameField.style.display=employmentSelected?"flex":"none";
        companyNameField.setAttribute("aria-hidden",String(!employmentSelected));
        companyNameInput.disabled=!employmentSelected;
        companyNameInput.required=employmentSelected;
        if(companyNameLabel)companyNameLabel.textContent=salaried?"Company Name *":"Business / Firm Name *";
        companyNameInput.placeholder=salaried?"Enter your company name":"Enter your business / firm name";
        if(!employmentSelected)companyNameInput.value="";
      }
      syncPaymentUI();
    };
    employmentType?.addEventListener("change",refreshConditionalFields);
    employmentType?.addEventListener("input",refreshConditionalFields);
    stateInput?.addEventListener("input",refreshConditionalFields);
    stateInput?.addEventListener("change",refreshConditionalFields);
    const refreshPromoCode=()=>{
      if(!promoInterest||!promoCodeInput||!promoCodeField)return;
      const isFree=feeForSelection()===0;
      if(promoInterestField)promoInterestField.hidden=isFree;
      if(isFree){promoInterest.disabled=true;promoCodeInput.disabled=true;promoInterest.value="";promoCodeInput.value="";promoCodeField.hidden=true;promoCodeInput.required=false;promoCodeInput.setCustomValidity("");validatedPromo=appliedPromo=null;lastPromoInputValue=null;promoVersion++;clearTimeout(promoTimer);promoController?.abort();showPromoMessage("");syncPaymentUI();syncQuickInquiryForm();return;}
      promoInterest.disabled=false;promoCodeInput.disabled=false;
      if(!promoInterest.value)promoInterest.value="No";
      const mode=promoInterest.value;
      const wants=mode==="Yes";
      if(promoCodeLabel)promoCodeLabel.textContent="Promo code";
      if(promoCodeInput)promoCodeInput.placeholder="Enter promo code received from our team";
      promoCodeField.hidden=!wants;
      promoCodeInput.required=wants;
      const code=promoCodeInput.value.trim().toUpperCase();
      if(!wants){promoCodeInput.value="";if(paymentStatusSelect)paymentStatusSelect.value="";promoCodeInput.setCustomValidity("");validatedPromo=appliedPromo=null;lastPromoInputValue=null;promoVersion++;clearTimeout(promoTimer);promoController?.abort();showPromoMessage("");syncPaymentUI();syncQuickInquiryForm();return;}
      if(!code){promoVersion++;clearTimeout(promoTimer);promoController?.abort();promoCodeInput.setCustomValidity("");validatedPromo=appliedPromo=null;lastPromoInputValue="";showPromoMessage("Enter the promo code shared with you to verify it.");syncPaymentUI();syncQuickInquiryForm();return;}
      promoCodeInput.value=code;
      if(code===lastPromoInputValue){syncQuickInquiryForm();return;}
      lastPromoInputValue=code;if(paymentStatusSelect)paymentStatusSelect.value="";promoVersion++;const version=promoVersion;clearTimeout(promoTimer);promoController?.abort();validatedPromo=appliedPromo=null;promoCodeInput.setCustomValidity("");syncPaymentUI();
      const allowedModeFormat=/^FLS\d{8}30$/;
      if(!allowedModeFormat.test(code)){const msg="Invalid promo code for this selection.";promoCodeInput.setCustomValidity(msg);showPromoMessage(msg,"error");syncQuickInquiryForm();return;}
      promoCodeInput.setCustomValidity("Verifying promo code...");showPromoMessage("Verifying today's promo code…");
      promoTimer=window.setTimeout(async()=>{const controller=new AbortController();promoController=controller;try{
        let result={};
        let verificationOk=false;
        // VS Code Live Server and file:// previews do not run the serverless /api route.
        // In local preview only, validate the daily code in the browser so the form can be tested.
        // Deployed sites continue to use the server-side API as the source of truth.
        const isLocalPreview=location.protocol==="file:"||["localhost","127.0.0.1"].includes(location.hostname);
        if(isLocalPreview){
          const dateParts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(new Date());
          const dateValues=Object.fromEntries(dateParts.map(part=>[part.type,part.value]));
          const expectedCode=`FLS${dateValues.day}${dateValues.month}${dateValues.year}30`;
          verificationOk=code===expectedCode;
          const baseFee=feeForSelection();
          const discountAmount=verificationOk?Math.round(baseFee*0.30):0;
          const finalConsultancyFee=baseFee-discountAmount;
          result=verificationOk?{success:true,valid:true,code,discountPercent:30,baseConsultancyFee:baseFee,discountAmount,finalConsultancyFee,paymentWaived:false}:{success:false,valid:false,message:"This promo code is invalid or expired. Please call our Founder & Director for today's code."};
        }else{
          const response=await fetch("/api/validate-promo",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({promoCode:code,promoChoice:mode,applicationPlan:quickForm.dataset.applicationPlan||"professional",selectedAddOnIds:selectedAddOnIds()}),signal:controller.signal});
          result=await response.json().catch(()=>({}));
          verificationOk=response.ok&&result.success===true&&result.valid===true;
        }
        if(version!==promoVersion||code!==promoCodeInput.value.trim().toUpperCase())return;
        if(!verificationOk){const msg=result.message||"Invalid promo code.";promoCodeInput.setCustomValidity(msg);showPromoMessage(msg,"error");syncPaymentUI();syncQuickInquiryForm();return;}
        promoCodeInput.setCustomValidity("");validatedPromo=result;appliedPromo=result;showPromoMessage(`${result.discountPercent}% OFF applied. Discounted consultancy fee: ₹${formatINR(result.finalConsultancyFee)}.` ,"success");syncPaymentUI();syncQuickInquiryForm();
        const selectedPlanName=getSelectedPlanName().toUpperCase();
        const modal=document.createElement("div");modal.className="qi-promo-success-modal";modal.innerHTML=`<div class="qi-promo-success-backdrop"></div><section class="qi-promo-success-card" role="dialog" aria-modal="true"><div class="qi-promo-confetti" aria-hidden="true">${Array.from({length:42},(_,i)=>`<span style="--confetti-x:${(i*37)%100}%;--confetti-color:${["#d6a53c","#0b4b8c","#e66b36","#36a879"][i%4]};--confetti-rotate:${i*29}deg;--confetti-delay:${(i%12)*-.23}s"></span>`).join("")}</div><div class="qi-promo-success-icon">✓</div><h2>🎉 PROMO CODE APPLIED!</h2><p class="qi-promo-success-offer"><strong>${result.discountPercent}% OFF</strong></p><p class="qi-promo-success-copy">${selectedPlanName} FEE – ₹${feeForSelection().toLocaleString("en-IN")}<br>Base amount: ₹${feeForSelection().toLocaleString("en-IN")}<br>Discount: ${result.discountPercent}% (₹${formatINR(result.discountAmount)})<br><strong>Final payable amount: ₹${formatINR(result.finalConsultancyFee)}</strong>${Number(result.finalConsultancyFee)>0?"<br>Pay the discounted amount using the QR code.":"<br>QR payment is not required."}</p><button class="qi-promo-continue" type="button">CONTINUE</button></section>`;document.body.appendChild(modal);document.body.classList.add("qi-promo-open");modal.querySelector(".qi-promo-continue").addEventListener("click",()=>{modal.remove();document.body.classList.remove("qi-promo-open");promoCodeInput.focus();},{once:true});
      }catch(error){if(error.name==="AbortError")return;const msg="Promo code could not be verified. Please try again.";promoCodeInput.setCustomValidity(msg);showPromoMessage(msg,"error");syncPaymentUI();syncQuickInquiryForm();}},350);
    };
    function syncQuickInquiryForm(){
      const agreed=!!paymentConsent?.checked, waived=!!appliedPromo&&Number(appliedPromo.finalConsultancyFee)===0;
      const isFree=feeForSelection()===0;
      const payable=Number(quickForm.dataset.finalConsultancyFee||0);
      const paymentOk=isFree?true:(waived?paymentStatusSelect?.value==="Waived by Promo Code":paymentStatusSelect?.value==="Paid");
      const mode=promoInterest?.value||"";
      const promoReady=isFree|| (mode==="No"? !promoCodeInput?.value.trim() : ((mode==="Yes"||mode==="Aamin Khan")&&!!appliedPromo));
      const valid=quickForm.checkValidity(), submitting=quickForm.dataset.unifiedSubmitting==="true";
      if(finalSubmitButton)finalSubmitButton.disabled=!quickForm.dataset.applicationPlan||!agreed||!paymentOk||!promoReady||!valid||submitting;
      const selectedPlanName=getSelectedPlanName();
      if(paymentStatus){paymentStatus.textContent=isFree?(!agreed?"Agree to the Free Application Terms & Conditions and Privacy Policy to enable submission.":!valid?"Complete all required fields to enable submission.":"Free Application selected. No consultancy payment is required."):!agreed?`Agree to the ${selectedPlanName} Terms & Conditions and Privacy Policy to enable submission.`:!promoReady?"Verify your promo code before submitting.":!paymentOk?(waived?"Your fee is waived.":"Complete payment using the QR code, then mark payment as Paid."):!valid?"Complete all required fields and verify any promo code.":waived?"100% discount applied. No payment is due.":"Payment marked as Paid; it remains subject to manual verification.";}
    }
    const openDailyPromoModal=()=>{
      if(document.querySelector(".qi-daily-promo-modal"))return;
      const modal=document.createElement("div");
      modal.className="qi-promo-success-modal qi-daily-promo-modal";
      modal.innerHTML=`
        <div class="qi-promo-success-backdrop"></div>
        <section class="qi-promo-success-card qi-daily-promo-card" role="dialog" aria-modal="true" aria-labelledby="qiDailyPromoTitle" tabindex="-1">
          <div class="qi-daily-promo-header">
            <a class="qi-daily-promo-brand" href="/" aria-label="Fortune Loan Services home"><img src="assets/fortune-logo.png" alt="Fortune Loan Services"></a>
            <span class="qi-daily-promo-brand-name">FORTUNE LOAN SERVICES</span>
            <button type="button" class="qi-daily-promo-exit" id="qiDailyPromoClose" aria-label="Close promo information">×</button>
          </div>
          <h2 id="qiDailyPromoTitle">Get Your Promo Code</h2>
          <p class="qi-daily-promo-message">To receive your exclusive promo code, please call the number below. <strong>Aamin Khan, Founder &amp; Director</strong>, will personally speak with you and share today's code.</p>
          <div class="qi-daily-promo-contact"><span>Speak directly with</span><strong>Aamin Khan</strong><small>Founder &amp; Director · Fortune Loan Services</small></div>
          <a class="qi-promo-continue qi-daily-promo-call" href="tel:90228346900"><span aria-hidden="true">☎</span> CALL NOW <b>90228346900</b></a>
          <p class="qi-daily-promo-footnote">After speaking with our Founder &amp; Director, enter the code in the Promo Code field in the form.</p>
        </section>`;
      document.body.appendChild(modal);
      document.body.classList.add("qi-promo-open");
      const close=()=>{modal.remove();document.body.classList.remove("qi-promo-open");promoCodeInput?.focus({preventScroll:true});};
      modal.querySelector("#qiDailyPromoClose").addEventListener("click",close);
      modal.querySelector(".qi-promo-success-backdrop").addEventListener("click",close);
      modal.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
      modal.querySelector(".qi-daily-promo-card")?.focus({preventScroll:true});
    };
    promoInterest?.addEventListener("change",()=>{promoCodeInput.value="";if(paymentStatusSelect)paymentStatusSelect.value="";promoCodeInput.setCustomValidity("");lastPromoInputValue=null;refreshPromoCode();if(promoInterest.value==="Yes")openDailyPromoModal();});promoCodeInput?.addEventListener("input",()=>{promoCodeInput.value=promoCodeInput.value.toUpperCase().replace(/[^A-Z0-9-]/g,"");refreshPromoCode();});
    paymentConsent?.addEventListener("change",syncQuickInquiryForm);paymentStatusSelect?.addEventListener("change",syncQuickInquiryForm);
    quickForm.addEventListener("input",syncQuickInquiryForm);quickForm.addEventListener("change",syncQuickInquiryForm);
    quickForm.addEventListener("reset",()=>window.setTimeout(()=>{validatedPromo=appliedPromo=null;lastPromoInputValue=null;showPromoMessage("");refreshConditionalFields();refreshPromoCode();syncQuickInquiryForm();},0));
    let lastPin="";
    pinInput?.addEventListener("input",()=>{
      pinInput.value=pinInput.value.replace(/\D/g,"").slice(0,6);const pin=pinInput.value;
      if(pin!==lastPin){lastPin=pin;if(paymentStatusSelect)paymentStatusSelect.value="";pinController?.abort();clearTimeout(pinTimer);stateInput.value="";cityInput.value="";if(promoInterest?.value==="Yes"||promoInterest?.value==="Aamin Khan"){validatedPromo=appliedPromo=null;lastPromoInputValue=null;promoCodeInput.value="";promoCodeInput.setCustomValidity("");showPromoMessage("Enter and verify the promo code again after the PIN code lookup.");}refreshConditionalFields();if(pin.length<6){if(pinStatus){pinStatus.textContent=pin.length?"Enter all 6 digits…":"";pinStatus.className="";}syncPaymentUI();syncQuickInquiryForm();return;}
        pinTimer=window.setTimeout(async()=>{const controller=new AbortController();pinController=controller;if(pinStatus){pinStatus.textContent="Looking up PIN code…";pinStatus.className="";}try{if(pinInput.value!==pin)return;let resolvedPost;if(pin==="411086"){resolvedPost={State:"Maharashtra",District:"Punawale, Pune"};}else if(pin==="401301"){resolvedPost={State:"Maharashtra",District:"Agashi, Palghar"};}else{const res=await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pin)}`,{signal:controller.signal});const data=await res.json();resolvedPost=data?.[0]?.PostOffice?.[0];if(!resolvedPost)throw new Error("No post office found for this PIN code.");}if(pinInput.value!==pin)return;stateInput.value=resolvedPost.State||"";cityInput.value=resolvedPost.District||resolvedPost.Block||"";stateInput.dispatchEvent(new Event("change",{bubbles:true}));cityInput.dispatchEvent(new Event("change",{bubbles:true}));if(pinStatus){pinStatus.textContent=pin==="411086"?"Punawale, Pune, Maharashtra":pin==="401301"?"Agashi, Palghar, Maharashtra":"";pinStatus.className="";}refreshConditionalFields();}catch(error){if(error.name==="AbortError")return;if(pinStatus){pinStatus.textContent=error.message||"PIN lookup failed. Please enter State and District manually.";pinStatus.className="is-error";}}},300);
      }
    });
    window.flsSyncPlan=()=>{if(feeForSelection()===0){validatedPromo=appliedPromo=null;lastPromoInputValue=null;promoVersion++;clearTimeout(promoTimer);promoController?.abort();if(promoCodeStatus)showPromoMessage("");}refreshConditionalFields();syncPaymentUI();syncQuickInquiryForm();};
    refreshConditionalFields();syncQuickInquiryForm();
  }

  // Full loan application form behavior for the standalone application page.
  const inquiryModal = document.getElementById("inquiryModal");
  const inquiryForm = document.getElementById("inquiryForm");
  const dateOfBirthInput = document.getElementById("inqDateOfBirth");
  if (dateOfBirthInput) {
    const today = new Date();
    dateOfBirthInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  }
  // Show only the applicant's selected income-source section and relevant conditional fields.
  const incomeSourceSelect = document.getElementById("inqIncomeSource");
  const businessFields = document.getElementById("businessFields");
  const salariedFields = document.getElementById("salariedFields");
  const setSectionVisibility = (section, visible) => {
    if (!section) return;
    section.hidden = !visible;
    section.querySelectorAll("[data-required-when-visible]").forEach(field => {
      field.required = visible && !field.closest("[hidden]");
      if (!field.required) field.removeAttribute("aria-invalid");
    });
  };
  const toggleConditional = (wrap, visible) => {
    if (!wrap) return;
    wrap.hidden = !visible;
    wrap.querySelectorAll("[data-required-when-visible]").forEach(field => {
      field.required = visible && !field.closest("[hidden]");
      if (!field.required) field.removeAttribute("aria-invalid");
    });
  };

  // Business-category-specific statutory licence fields.
  const businessNatureSelect = document.getElementById("inqBusinessNature");
  const drugLicenceSelect = document.getElementById("inqDrugLicence");
  const fssaiSelect = document.getElementById("inqFssai");
  const updateBusinessLicences = () => {
    const nature = businessNatureSelect?.value || "";
    const drug = /medical|pharmacy|drug|pharmaceutical/i.test(nature);
    const food = /food/i.test(nature);
    // Medical / Pharmacy categories require both Drug Licence and FSSAI prompts;
    // Food Business requires only FSSAI. Each number appears only when its answer is Yes.
    const showFssai = food || drug;
    toggleConditional(document.getElementById("inqDrugLicenceWrap"), drug);
    toggleConditional(document.getElementById("inqDrugLicenceNumberWrap"), drug && drugLicenceSelect?.value === "Yes");
    toggleConditional(document.getElementById("inqFssaiWrap"), showFssai);
    toggleConditional(document.getElementById("inqFssaiNumberWrap"), showFssai && fssaiSelect?.value === "Yes");
    if (!drug) { if (drugLicenceSelect) drugLicenceSelect.value = ""; const n=document.getElementById("inqDrugLicenceNumber"); if(n)n.value=""; }
    if (!showFssai) { if (fssaiSelect) fssaiSelect.value = ""; const n=document.getElementById("inqFssaiNumber"); if(n)n.value=""; }
  };
  businessNatureSelect?.addEventListener("change", updateBusinessLicences);
  drugLicenceSelect?.addEventListener("change", updateBusinessLicences);
  fssaiSelect?.addEventListener("change", updateBusinessLicences);
  updateBusinessLicences();
  // Add-on credit-history questions appear only when an existing loan is reported.
  ["inqBusinessExistingLoan", "inqSalaryExistingLoan"].forEach(id => {
    const sel = document.getElementById(id);
    const prefix = id === "inqBusinessExistingLoan" ? "inqBusinessExistingEmi" : "inqSalaryExistingEmi";
    const update = () => {
      const show = sel?.value === "Yes";
      toggleConditional(document.getElementById(prefix + "BouncedWrap"), show);
      const recentWrap = document.getElementById(prefix + "RecentApply")?.closest(".form-field");
      toggleConditional(recentWrap, show);
      if (!show) { const a=document.getElementById(prefix+"Bounced"); const b=document.getElementById(prefix+"RecentApply"); if(a)a.value=""; if(b)b.value=""; }
    };
    sel?.addEventListener("change", update); update();
  });
  const refreshIncomeSections = () => {
    const source = incomeSourceSelect?.value;
    setSectionVisibility(businessFields, source === "Business Owner / Self Employed");
    setSectionVisibility(salariedFields, source === "Salaried Person");
  };
  incomeSourceSelect?.addEventListener("change", refreshIncomeSections);
  const loanTypeSelect = document.getElementById("inqLoanType");
  const loanTypeOtherWrap = document.getElementById("inqLoanTypeOtherWrap");
  if (loanTypeSelect && !Array.from(loanTypeSelect.options).some(option => option.value === "Other")) {
    const otherLoanOption = document.createElement("option");
    otherLoanOption.value = "Other";
    otherLoanOption.textContent = "Other";
    loanTypeSelect.append(otherLoanOption);
  }
  loanTypeSelect?.addEventListener("change", event => {
    toggleConditional(loanTypeOtherWrap, event.target.value === "Other");
  });

  document.getElementById("inqGstRegistered")?.addEventListener("change", event => {
    const yes = event.target.value === "Yes";
    toggleConditional(document.getElementById("gstNumberWrap"), yes);
  });
  const udyamSelect = document.getElementById("inqUdyamRegistered");
  const updateUdyamNumber = () => {
    const yes = udyamSelect?.value === "Yes";
    toggleConditional(document.getElementById("udyamNumberWrap"), yes);
  };
  udyamSelect?.addEventListener("change", updateUdyamNumber);
  updateUdyamNumber();
  const tradeLicenceSelect = document.getElementById("inqTradeLicence");
  const updateTradeLicenceNumber = () => {
    const yes = tradeLicenceSelect?.value === "Yes";
    toggleConditional(document.getElementById("tradeLicenceNumberWrap"), yes);
  };
  tradeLicenceSelect?.addEventListener("change", updateTradeLicenceNumber);
  updateTradeLicenceNumber();
  document.getElementById("inqBusinessExistingLoan")?.addEventListener("change", event => {
    document.querySelectorAll(".existing-business-loan").forEach(wrap => toggleConditional(wrap, event.target.value === "Yes"));
  });
  document.getElementById("inqSalaryExistingLoan")?.addEventListener("change", event => {
    document.querySelectorAll(".existing-salary-loan").forEach(wrap => toggleConditional(wrap, event.target.value === "Yes"));
  });
  document.getElementById("inqSalaryCreditMode")?.addEventListener("change", event => {
    const bankNameNeeded = ["Bank Transfer", "UPI"].includes(event.target.value);
    toggleConditional(document.getElementById("salaryCreditedBankWrap"), bankNameNeeded);
  });
  refreshIncomeSections();
  const inquiryClose = document.getElementById("inquiryClose");
  const inquiryOverlay = document.querySelector("[data-close-inquiry]");
  const whatsappNumber = "919028346900";
  const openWhatsApp = (message, status) => {
    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    const popup = window.open(url, "_blank");
    if (popup) {
      popup.opener = null;
      status.textContent = "WhatsApp opened with your message ready. Review it and choose whether to send.";
      return true;
    }
    status.replaceChildren(
      document.createTextNode("Your browser blocked the WhatsApp window. "),
      Object.assign(document.createElement("a"), {
        href: url,
        target: "_blank",
        rel: "noopener noreferrer",
        textContent: "Open your prepared message"
      })
    );
    return false;
  };

  if(inquiryModal && inquiryForm){
  let previousFocus = null;
  const focusableSelector = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";
  const openInquiry = () => {
    previousFocus = document.activeElement;
    inquiryModal.classList.add("show");
    inquiryModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    // Keep the compact name prompt visible; do not force-focus or expand the form.
  };

  const closeInquiry = () => {
    inquiryModal.classList.remove("show");
    inquiryModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  };
  // The full application form is now on application.html; it never auto-opens on the homepage.
  const resetInquiryForNewApplication = () => {
    if (inquiryForm.classList.contains("is-submitted")) {
      inquiryForm.classList.remove("is-submitted");
      inquiryForm.reset();
      const status = document.getElementById("inquiryStatus");
      if (status) {
        status.classList.remove("inquiry-confirmation");
        status.replaceChildren();
      }
      refreshIncomeSections();
      toggleConditional(loanTypeOtherWrap, false);
      toggleConditional(document.getElementById("gstNumberWrap"), false);
      toggleConditional(document.getElementById("udyamNumberWrap"), false);
      toggleConditional(document.getElementById("tradeLicenceNumberWrap"), false);
      document.querySelectorAll(".existing-business-loan, .existing-salary-loan").forEach(wrap => toggleConditional(wrap, false));
    }
  };
  document.querySelectorAll('[data-open-inquiry], a[href="#open-loan-form"]').forEach(trigger => {
    trigger.addEventListener("click", event => {
      event.preventDefault();
      resetInquiryForNewApplication();
      openInquiry();
    });
  });
  const inquiryBox = inquiryModal.querySelector(".inquiry-box");
  const nameInput = document.getElementById("inqName");


  inquiryClose?.addEventListener("click", closeInquiry);
  inquiryOverlay?.addEventListener("click", closeInquiry);
  document.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("application-page") || !inquiryModal.classList.contains("show")) return;
    if (e.key === "Escape") {
      closeInquiry();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = Array.from(inquiryModal.querySelectorAll(focusableSelector))
      .filter(element => element.getClientRects().length);
    if (!focusable.length) {
      e.preventDefault();
      inquiryModal.querySelector(".inquiry-box")?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  inquiryForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const status = document.getElementById("inquiryStatus");
    status.textContent = "";
    const activeFields = Array.from(inquiryForm.querySelectorAll("input, select, textarea")).filter(field => !field.closest("[hidden]"));
    activeFields.forEach(field => field.setCustomValidity(""));
    let valid = true;
    activeFields.forEach(field => {
      field.removeAttribute("aria-invalid");
      if (!field.checkValidity()) {
        field.setAttribute("aria-invalid", "true");
        valid = false;
      }
    });
    const contact = document.getElementById("inqContact");
    const pin = document.getElementById("inqPin");
    const aadhaar = document.getElementById("inqAadhaar");
    const pan = document.getElementById("inqPan");
    const businessPin = document.getElementById("inqBusinessPin");
    const setError = (field, message) => {
      field.setCustomValidity(message);
      if (message) { field.setAttribute("aria-invalid", "true"); valid = false; }
    };
    [contact, pin, aadhaar, pan, businessPin].filter(Boolean).forEach(field => field.setCustomValidity(""));
    if (!/^\d{10}$/.test(contact.value.trim())) setError(contact, "Enter a valid 10-digit contact number.");
    ["inqRef1Contact", "inqRef2Contact"].forEach(id => {
      const referencePhone = document.getElementById(id);
      if (referencePhone && !/^\d{10}$/.test(referencePhone.value.trim())) setError(referencePhone, "Enter a valid 10-digit reference contact number.");
    });
    // Reference numbers must be valid and must not duplicate the applicant number or each other.
    const primaryNumber = contact?.value.trim();
    const ref1Number = document.getElementById("inqRef1Contact")?.value.trim();
    const ref2Number = document.getElementById("inqRef2Contact")?.value.trim();
    if (ref1Number && primaryNumber && ref1Number === primaryNumber) setError(document.getElementById("inqRef1Contact"), "Reference contact number must be different from the applicant contact number.");
    if (ref2Number && primaryNumber && ref2Number === primaryNumber) setError(document.getElementById("inqRef2Contact"), "Reference contact number must be different from the applicant contact number.");
    if (ref1Number && ref2Number && ref1Number === ref2Number) setError(document.getElementById("inqRef2Contact"), "Reference 1 and Reference 2 must have different contact numbers.");
    ["inqRef1Relation", "inqRef2Relation"].forEach(id => {
      const relation = document.getElementById(id);
      if (relation && /\b(family|family member|relative|mother|father|brother|sister|wife|husband|son|daughter|uncle|aunt|cousin|parent|sibling)\b/i.test(relation.value.trim())) setError(relation, "Please provide a non-family reference (for example, friend or colleague).");
    });
    if (!/^\d{6}$/.test(pin.value.trim())) setError(pin, "Enter a valid 6-digit PIN code.");
    if (!/^\d{12}$/.test(aadhaar.value.trim())) setError(aadhaar, "Enter a valid 12-digit Aadhaar number.");
    if (!/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(pan.value.trim())) setError(pan, "Enter a valid PAN, for example ABCDE1234F.");
    if (businessPin && !businessPin.closest("[hidden]") && businessPin.value.trim() && !/^\d{6}$/.test(businessPin.value.trim())) setError(businessPin, "Enter a valid 6-digit business PIN code.");
    const officePin = document.getElementById("inqOfficePin");
    if (officePin && officePin.value.trim() && !/^\d{6}$/.test(officePin.value.trim())) setError(officePin, "Enter a valid 6-digit office PIN code.");
    if (!valid) {
      const firstInvalid = inquiryForm.querySelector('[aria-invalid="true"]:not([hidden])');
      const firstMessage = firstInvalid instanceof HTMLElement
        ? (firstInvalid as HTMLInputElement).validationMessage || "Please check this highlighted field."
        : "Please check the highlighted fields.";
      alert(`Please correct the form before submitting.\n\n${firstMessage}`);
      firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => firstInvalid?.focus(), 250);
      firstInvalid?.reportValidity();
      return;
    }
    const value = id => document.getElementById(id)?.value?.trim() || "Not provided";
    const formatAmount = id => {
      const raw = document.getElementById(id)?.value;
      return raw !== undefined && raw !== "" ? "₹" + Number(raw).toLocaleString("en-IN") : "Not provided";
    };
    const lines = [
      "*FORTUNE LOAN SERVICES - NEW INQUIRY*", "",
      `*NAME:* *${value("inqName")}*`,
      `Contact Number: ${value("inqContact")}`,
      `Email: ${value("inqEmail")}`,
      `City: ${value("inqCity")}`,
      `Date of Birth: ${value("inqDateOfBirth")}`,
      `Residence PIN Code: ${value("inqPin")}`,
      `State / UT: ${value("inqState")}`,
      `Language Preferred: ${value("inqPreferredLanguage")}`,
      `Reference 1 Name: ${value("inqRef1Name")}`,
      `Reference 1 Contact Number: ${value("inqRef1Contact")}`,
      `Reference 1 Relationship: ${value("inqRef1Relation")}`,
      `Reference 2 Name: ${value("inqRef2Name")}`,
      `Reference 2 Contact Number: ${value("inqRef2Contact")}`,
      `Reference 2 Relationship: ${value("inqRef2Relation")}`,
      // Employee routing is included in the email export only, never in the WhatsApp message.
      // Never place full Aadhaar/PAN identifiers in a WhatsApp URL. The applicant can share these securely later if required.
      "Aadhaar Number: Provided securely with application",
      "PAN Number: Provided securely with application",
      `CIBIL Score: ${value("inqCibil")}`,
      `Required Loan Amount: ${formatAmount("inqAmount")}`,
      `Type of Loan: ${value("inqLoanType") === "Other" ? value("inqLoanTypeOther") : value("inqLoanType")}`,
      `Purpose of Loan: ${value("inqPurpose")}`,
      `Income Source: ${value("inqIncomeSource")}`,
      `Interested in Referral Program: ${value("inqReferralInterest")}`,
      `Consent & Data Privacy: ${document.getElementById("inqPrivacyConsent")?.checked ? "Agreed" : "Not agreed"}`
    ];
    if (value("inqIncomeSource") === "Business Owner / Self Employed") {
      lines.push("", "*BUSINESS / SELF-EMPLOYED DETAILS*",
        `Business / Company Name: ${value("inqBusinessName")}`,
        `Nature of Business: ${value("inqBusinessNature")}`,
        `Business Constitution: ${value("inqBusinessConstitution")}`,
        `Business Address: ${value("inqBusinessAddress")}`,
        `Business City: ${value("inqBusinessCity")}`,
        `Business PIN Code: ${value("inqBusinessPin")}`,
        `Business Vintage: ${value("inqBusinessVintage")}`,
        `GST Registration: ${value("inqGstRegistered")}`,
        `GST Number: ${value("inqGstRegistered") === "Yes" ? value("inqGstNumber") : "Not applicable"}`,
        `Udyam / MSME Registration: ${value("inqUdyamRegistered")}`,
        `Udyam Number: ${value("inqUdyamRegistered") === "Yes" ? value("inqUdyamNumber") : "Not applicable"}`,
        `Trade Licence: ${value("inqTradeLicence")}`,
        ...(value("inqTradeLicence") === "Yes" ? [`Trade Licence Number: ${value("inqTradeLicenceNumber")}`] : []),
        `Average Monthly Business Income / Profit: ${formatAmount("inqBusinessIncome")}`,
        `Existing Loan: ${value("inqBusinessExistingLoan")}`,
        `Bank A/c Type: ${Array.from(inquiryForm.querySelectorAll('input[name="businessBankAccountType"]:checked')).map(input => input.value).join(", ") || "Not selected"}`,
        `Digital Business Accounts: ${Array.from(inquiryForm.querySelectorAll('input[name="digitalBusinessAccounts"]:checked')).map(input => input.value).join(", ") || "None selected"}`);
      if (value("inqBusinessExistingLoan") === "Yes") lines.push(`Existing Loan Amount: ${formatAmount("inqBusinessExistingLoanAmount")}`, `Existing Monthly EMI: ${formatAmount("inqBusinessExistingEmi")}`, `Any EMI bounced in last 3 months: ${value("inqBusinessExistingEmiBounced")}`, `Recently applied for any loan: ${value("inqBusinessExistingEmiRecentApply")}`);
      if (/medical|pharmacy|drug|pharmaceutical/i.test(value("inqBusinessNature"))) { lines.push(`Drug / Pharmacy Licence Available: ${value("inqDrugLicence")}`); if(value("inqDrugLicence")==="Yes") lines.push(`Drug / Pharmacy Licence Number: ${value("inqDrugLicenceNumber")}`); }
      if (/food|medical|pharmacy|drug|pharmaceutical/i.test(value("inqBusinessNature"))) { lines.push(`FSSAI Licence Available: ${value("inqFssai")}`); if(value("inqFssai")==="Yes") lines.push(`FSSAI Licence Number: ${value("inqFssaiNumber")}`); }
    } else if (value("inqIncomeSource") === "Salaried Person") {
      lines.push("", "*SALARIED PERSON DETAILS*",
        `Employment Type: ${value("inqEmploymentType")}`,
        `Company / Employer Name: ${value("inqEmployerName")}`,
        `Job Designation: ${value("inqJobDesignation")}`,
        `Work Experience: ${value("inqWorkExperience")}`,
        `Office City: ${value("inqOfficeCity")}`,
        ...(value("inqOfficePin") !== "Not provided" ? [`Office PIN Code: ${value("inqOfficePin")}`] : []),
        ...(value("inqOfficialEmail") !== "Not provided" ? [`Official Email ID: ${value("inqOfficialEmail")}`] : []),
        `Monthly In-Hand Salary: ${formatAmount("inqMonthlySalary")}`,
        `Salary Credit Mode: ${value("inqSalaryCreditMode")}`,
        ...(["Bank Transfer", "UPI"].includes(value("inqSalaryCreditMode")) ? [`Salary Account Bank Name: ${value("inqSalaryCreditedBankName")}`] : []),
        `Salary Account Statement Available: ${value("inqSalaryStatement")}`,
        `Salary / Payment Slip Available: ${value("inqSalaryPaymentSlipAvailable")}`,
        `Existing Loan: ${value("inqSalaryExistingLoan")}`);
      if (value("inqSalaryExistingLoan") === "Yes") lines.push(`Existing Loan Amount: ${formatAmount("inqSalaryExistingLoanAmount")}`, `Existing Monthly EMI: ${formatAmount("inqSalaryExistingEmi")}`, `Any EMI bounced in last 3 months: ${value("inqSalaryExistingEmiBounced")}`, `Recently applied for any loan: ${value("inqSalaryExistingEmiRecentApply")}`);
    }
    const message = lines.join("\n");
    status.classList.add("inquiry-confirmation");

    // Send the same submitted inquiry through the existing Resend server endpoint
    // as well as preparing WhatsApp. Only fields in the active form path are emailed.
    const emailPayload = {
      _subject: `New Fortune Loan Services Inquiry - ${value("inqName")}`,
      _template: "table"
    };
    activeFields.forEach(field => {
      if (!field.name || field.disabled || field.closest("[hidden]")) return;
      if ((field.type === "checkbox" || field.type === "radio") && !field.checked) return;
      const fieldValue = field.value.trim();
      if (!fieldValue) return;
      const fieldName = field.name === "dateOfBirth" ? "Date of Birth" : field.name;
      if (Object.prototype.hasOwnProperty.call(emailPayload, fieldName)) {
        emailPayload[fieldName] = `${emailPayload[fieldName]}, ${fieldValue}`;
      } else {
        emailPayload[fieldName] = fieldValue;
      }
    });
    emailPayload["Language Preferred"] = value("inqPreferredLanguage");
    emailPayload.inquiryMessage = message;
    const emailDelivery = fetch("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(emailPayload)
    }).then(async response => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === "false" || result.success === false) {
        throw new Error(result.message || "Resend could not accept the inquiry.");
      }
      return result;
    });

    const whatsappOpened = openWhatsApp(message, status);
    if (whatsappOpened) {
      // Keep the existing thank-you view; update the email line when Resend responds.
      inquiryForm.classList.add("is-submitted");
      status.innerHTML = '<div class="inquiry-thankyou-icon" aria-hidden="true">✓</div><h2 class="inquiry-thankyou-title">🎉 Thank You for Your Submission!</h2><h3 class="inquiry-thankyou-lead">✅ Your Inquiry Has Been Submitted Successfully!</h3><p>Our team will review your details and contact you soon to discuss suitable loan options tailored to your needs.</p><p>🤝 Thank you for choosing Fortune Loan Services – Your Trusted Financial Partner!</p><p id="inquiryEmailStatus" role="status" aria-live="polite">Sending a copy of your inquiry to email…</p><button type="button" class="inquiry-submit inquiry-apply-again" id="inquiryApplyAgain"><span>Apply Now — Start a New Application</span><strong>↗</strong></button>';
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "assertive");
      emailDelivery.then(() => {
        const emailStatus = document.getElementById("inquiryEmailStatus");
        if (emailStatus) emailStatus.textContent = "Email copy was accepted by Resend.";
      }).catch(error => {
        console.error("Resend email delivery failed:", error);
        const emailStatus = document.getElementById("inquiryEmailStatus");
        if (emailStatus) emailStatus.textContent = "Email could not be confirmed. Please check the Resend setup and try again.";
      });
      document.getElementById("inquiryApplyAgain")?.addEventListener("click", () => {
        resetInquiryForNewApplication();
        inquiryBox?.classList.remove("is-compact");
        document.getElementById("inqName")?.focus();
      });
    } else {
      emailDelivery.then(() => {
        status.textContent = "Email copy was accepted by Resend.";
      }).catch(error => {
        console.error("Resend email delivery failed:", error);
        status.textContent = "Your browser blocked WhatsApp and the email could not be confirmed. Please check Resend setup and retry.";
      });
    }
  });
  }

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    const mobile = document.getElementById("cfMobile");
    const status = document.getElementById("contactFormStatus");
    contactForm.addEventListener("submit", event => {
      event.preventDefault();
      const digits = mobile.value.replace(/\D/g, "");
      mobile.setCustomValidity(/^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit Indian mobile number.");
      if (!contactForm.reportValidity()) {
        const firstInvalid = contactForm.querySelector(":invalid");
        const message = firstInvalid instanceof HTMLInputElement
          ? firstInvalid.validationMessage
          : "Please check the highlighted field.";
        alert(`Please correct the form before submitting.\n\n${message}`);
        firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => firstInvalid?.focus(), 250);
        return;
      }
      const message = `*FORTUNE LOAN SERVICES - CONTACT ENQUIRY*\n\nName: ${document.getElementById("cfFirst").value.trim()} ${document.getElementById("cfLast").value.trim()}\nEmail: ${document.getElementById("cfEmail").value.trim()}\nMobile: ${digits}\nLoan Type: ${document.getElementById("cfLoanType")?.value || "Not specified"}\nRequired Amount: ${document.getElementById("cfAmount")?.value || "Not specified"}\nCIBIL Score: ${document.getElementById("cfCibil")?.value || "Not provided (optional)"}\nMonthly Income Range: ${document.getElementById("cfIncomeRange")?.value || "Not provided (optional)"}\nEmployment / Business Type: ${document.getElementById("cfSubject").value.trim() || "Not specified"}\nMessage: ${document.getElementById("cfMessage").value.trim()}`;
      const whatsappOpened = openWhatsApp(message, status);
      const emailPayload = {
        _subject: "Fortune Loan Services | Contact Enquiry",
        "Form Type": "Contact Enquiry",
        "Name": `${document.getElementById("cfFirst").value.trim()} ${document.getElementById("cfLast").value.trim()}`.trim(),
        "Email": document.getElementById("cfEmail").value.trim(),
        "Mobile": digits,
        "Loan Type": document.getElementById("cfLoanType")?.value || "Not specified",
        "Required Amount": document.getElementById("cfAmount")?.value || "Not specified",
        "CIBIL Score": document.getElementById("cfCibil")?.value || "Not provided (optional)",
        "Monthly Income Range": document.getElementById("cfIncomeRange")?.value || "Not provided (optional)",
        "Employment / Business Type": document.getElementById("cfSubject").value.trim() || "Not specified",
        "Message": document.getElementById("cfMessage").value.trim()
      };
      fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(emailPayload)
      }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.success === false || result.success === "false") {
          throw new Error(result.message || "Email submission failed.");
        }
        if (status) status.textContent = whatsappOpened
          ? "WhatsApp opened. Tap Send to deliver your enquiry. Email copy was also accepted."
          : "Email copy was accepted. Your browser blocked WhatsApp; please use the WhatsApp contact link.";
      }).catch(error => {
        console.error("Contact enquiry email failed:", error);
        if (status) status.textContent = whatsappOpened
          ? "WhatsApp opened. Tap Send to deliver your enquiry. Email could not be confirmed; please contact us if needed."
          : "Email could not be confirmed and WhatsApp was blocked. Please retry.";
      });
    });
    mobile.addEventListener("input", () => mobile.setCustomValidity(""));
  }

  const partnerForm = document.getElementById("partnerForm");
  if (partnerForm) {
    const mobile = document.getElementById("pfMobile");
    const pincode = document.getElementById("pfPin");
    const status = document.getElementById("partnerFormStatus");
    let partnerSubmitting = false;
    partnerForm.addEventListener("submit", event => {
      event.preventDefault();
      const digits = mobile.value.replace(/\D/g, "");
      mobile.setCustomValidity(/^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit Indian mobile number.");
      pincode.setCustomValidity(/^\d{6}$/.test(pincode.value.trim()) ? "" : "Enter a valid 6-digit pincode.");
      if (!partnerForm.reportValidity()) {
        const firstInvalid = partnerForm.querySelector(":invalid");
        const message = firstInvalid instanceof HTMLInputElement
          ? firstInvalid.validationMessage
          : "Please check the highlighted field.";
        alert(`Please correct the form before submitting.\n\n${message}`);
        firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => firstInvalid?.focus(), 250);
        return;
      }
      if (partnerSubmitting) return;
      partnerSubmitting = true;
      const submitButton = partnerForm.querySelector('button[type="submit"]');
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Submitting…"; }
      const fields = [...partnerForm.querySelectorAll("input, select, textarea")].filter(el => el.name && el.type !== "submit" && el.type !== "button");
      const entries = fields.map(el => {
        const label = partnerForm.querySelector(`label[for="${el.id}"]`);
        return { name: el.name, label: el.name === "privacyConsent" ? "Partner Registration Consent & Declaration" : (label?.innerText || el.name).replace(/\s*\*\s*$/, "").trim(), value: el.value.trim() };
      }).filter(item => item.value);
      const message = "*FORTUNE LOAN SERVICES - PARTNER REGISTRATION*\n\n" + entries.map(item => `*${item.label}:* ${item.value}`).join("\n");
      const emailPayload = { _subject: "New Fortune Loan Services - Partner Registration", _template: "table" };
      entries.forEach(item => { emailPayload[item.label] = item.value; });
      const emailDelivery = fetch("/api/send-email", {
        method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(emailPayload)
      }).then(async response => { const result = await response.json().catch(() => ({})); if (!response.ok || result.success === false || result.success === "false") throw new Error(result.message || "Email submission failed"); return result; });
      const opened = openWhatsApp(message, status);
      emailDelivery.then(() => { status.textContent = opened ? "WhatsApp is ready to send. Email submission was also accepted by Resend." : "Email submission was accepted. WhatsApp was blocked by your browser; use the WhatsApp link if shown."; }).catch(error => { console.error("Partner registration email failed:", error); status.textContent = opened ? "WhatsApp is ready to send, but email could not be confirmed. Check Resend setup and retry." : "Email could not be confirmed and WhatsApp was blocked. Please retry."; }).finally(() => { partnerSubmitting = false; if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Register as Loan Partner ↗"; } });
    });
    mobile.addEventListener("input", () => mobile.setCustomValidity(""));
    pincode.addEventListener("input", () => pincode.setCustomValidity(""));
  }

  const calculatorButton = document.getElementById("calcBtn");
  const calculatorResults = {
    emi: document.getElementById("emiValue"),
    principal: document.getElementById("principalValue"),
    interest: document.getElementById("interestValue"),
    repayment: document.getElementById("repaymentValue")
  };
  const calculatorError = document.getElementById("calculatorError");
  if (calculatorButton && Object.values(calculatorResults).every(Boolean) && calculatorError) {
    const amountInput = document.getElementById("loanAmount");
    const rateInput = document.getElementById("interestRate");
    const yearsInput = document.getElementById("loanYears");
    const amountRange = document.getElementById("loanAmountRange");
    const rateRange = document.getElementById("interestRateRange");
    const yearsRange = document.getElementById("loanYearsRange");
    const currency = value => "₹" + Math.round(value).toLocaleString("en-IN");
    const syncRange = (range, input) => {
      if (!range || !input) return;
      range.value = input.value;
      const min = Number(range.min), max = Number(range.max), value = Number(range.value);
      range.style.setProperty("--range-progress", `${max === min ? 0 : (value-min)/(max-min)*100}%`);
    };
    const calculateEmi = () => {
      calculatorError.textContent = "";
      const principal = Number(amountInput.value);
      const annualRate = Number(rateInput.value);
      const years = Number(yearsInput.value);
      if (!Number.isFinite(principal) || principal < 1000 || principal > 100000000 ||
          !Number.isFinite(annualRate) || annualRate < 0 || annualRate > 36 ||
          !Number.isFinite(years) || years < 1 || years > 40) {
        calculatorError.textContent = "Enter a loan amount between ₹1,000 and ₹10,00,00,000, a rate from 0% to 36%, and tenure from 1 to 40 years.";
        return;
      }
      syncRange(amountRange, amountInput); syncRange(rateRange, rateInput); syncRange(yearsRange, yearsInput);
      const monthlyRate = annualRate / 1200;
      const months = Math.round(years * 12);
      const factor = Math.pow(1 + monthlyRate, months);
      const emi = monthlyRate === 0 ? principal / months : principal * monthlyRate * factor / (factor - 1);
      if (!Number.isFinite(emi)) { calculatorError.textContent = "Unable to calculate. Please check the values."; return; }
      const repayment = emi * months;
      calculatorResults.emi.textContent = currency(emi);
      calculatorResults.principal.textContent = currency(principal);
      calculatorResults.interest.textContent = currency(Math.max(0, repayment - principal));
      calculatorResults.repayment.textContent = currency(repayment);
    };
    [[amountRange,amountInput],[rateRange,rateInput],[yearsRange,yearsInput]].forEach(([range,input]) => {
      if (range && input) range.addEventListener("input", () => { input.value = range.value; calculateEmi(); });
    });
    [amountInput,rateInput,yearsInput].forEach(input => input.addEventListener("input", calculateEmi));
    if (calculatorButton) calculatorButton.addEventListener("click", calculateEmi);
    calculateEmi();
  }

// Monthly income is selected from optional dropdowns on both enquiry forms.
[ ["inqIncomeMin","inqIncomeMax","incomeMinLabel","incomeMaxLabel"], ["cfIncomeMin","cfIncomeMax","cfIncomeMinLabel","cfIncomeMaxLabel"] ].forEach(([minId,maxId,minLabel,maxLabel])=>{const min=document.getElementById(minId),max=document.getElementById(maxId),ml=document.getElementById(minLabel),xl=document.getElementById(maxLabel);if(!min||!max||!ml||!xl)return;const fmt=n=>Number(n).toLocaleString("en-IN");const update=(changed)=>{if(Number(min.value)>Number(max.value)){if(changed===min)max.value=min.value;else min.value=max.value;}ml.textContent=fmt(min.value);xl.textContent=fmt(max.value);};min.addEventListener("input",()=>update(min));max.addEventListener("input",()=>update(max));update();});


  // Floating contact control: compact expandable Call / WhatsApp actions.
  const floatingContact=document.getElementById("floatingContact"), floatingContactToggle=document.getElementById("floatingContactToggle"), floatingContactOptions=document.getElementById("floatingContactOptions");
  if(floatingContact&&floatingContactToggle){
    const svgNamespace="http://www.w3.org/2000/svg";
    const contactIconPaths=[
      "M3.654 1.328a.678.678 0 0 0-1.015-.063L1.605 2.3c-.48.48-.668 1.17-.5 1.813.33 1.273 1.154 3.19 3.44 5.476 2.286 2.286 4.203 3.11 5.476 3.44.643.168 1.333-.02 1.813-.5l1.035-1.034a.678.678 0 0 0-.063-1.015l-2.307-1.73a.678.678 0 0 0-.58-.116l-2.19.547a1.745 1.745 0 0 1-1.657-.457l-1.195-1.195a1.745 1.745 0 0 1-.457-1.657l.547-2.19a.678.678 0 0 0-.116-.58z",
      "M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"
    ];
    const createContactIcon=(pathData:string)=>{const svg=document.createElementNS(svgNamespace,"svg");svg.setAttribute("viewBox","0 0 16 16");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");const path=document.createElementNS(svgNamespace,"path");path.setAttribute("d",pathData);path.setAttribute("fill","currentColor");svg.appendChild(path);return svg;};
    const mainContactIcon=floatingContact.querySelector(".floating-contact-icon");
    mainContactIcon?.replaceChildren(createContactIcon(contactIconPaths[0]));
    floatingContactOptions?.querySelectorAll<HTMLElement>(".floating-contact-option > span").forEach((icon,index)=>{const pathData=contactIconPaths[index];if(pathData)icon.replaceChildren(createContactIcon(pathData));});
    const setFloatingContactOpen=(open:boolean)=>{floatingContact.classList.toggle("is-open",open);floatingContactToggle.setAttribute("aria-expanded",String(open));floatingContactOptions?.setAttribute("aria-hidden",String(!open));};
    const closeFloatingContact=()=>setFloatingContactOpen(false);
    floatingContactToggle.addEventListener("click",()=>setFloatingContactOpen(!floatingContact.classList.contains("is-open")));
    document.addEventListener("click",event=>{if(!floatingContact.contains(event.target))closeFloatingContact();});
    document.addEventListener("keydown",event=>{if(event.key==="Escape")closeFloatingContact();});
  }

  // Expert contact popup: the phone CTA opens the device dialer.
  const expertModal = document.getElementById("expertModal");
  if (expertModal) {
    const openExpert = () => { expertModal.classList.add("show"); expertModal.setAttribute("aria-hidden", "false"); document.body.classList.add("expert-modal-open"); };
    const closeExpert = () => { expertModal.classList.remove("show"); expertModal.setAttribute("aria-hidden", "true"); document.body.classList.remove("expert-modal-open"); };
    document.querySelectorAll("[data-open-expert]").forEach(button => button.addEventListener("click", openExpert));
    expertModal.querySelectorAll("[data-close-expert]").forEach(button => button.addEventListener("click", closeExpert));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && expertModal.classList.contains("show")) closeExpert();
    });
  }
  // Unified successful-submission flow for the four customer forms.
  // Capture phase prevents the legacy per-form handlers from submitting twice.
  const unifiedForms = {
    quickInquiryForm: { code: "QI", label: "Submit Your Loan Application", button: "Submit Loan Application ↗" },
    partnerForm: { code: "PR", label: "Partner Registration", button: "Register as Loan Partner ↗" },
    referForm: { code: "RE", label: "Refer and Earn", button: "Send Referral on WhatsApp ↗" },
    inquiryForm: { code: "LA", label: "Loan Application", button: "Submit Inquiry ↗" }
  };

  // Keep numeric and identity fields consistent across all customer forms.
  Object.keys(unifiedForms).forEach(formId => {
    const form = document.getElementById(formId);
    if (!form) return;
    form.querySelectorAll("input").forEach(input => {
      const shouldKeepDigits = input.type === "tel" || input.inputMode === "numeric" ||
        /mobile|phone|contact|pin|pincode|aadhaar|aadhaar/i.test(`${input.name || ""} ${input.id || ""}`);
      if (shouldKeepDigits) {
        input.addEventListener("input", () => {
          const maxLength = Number(input.maxLength);
          input.value = input.value.replace(/\D/g, "").slice(0, maxLength > 0 ? maxLength : undefined);
          input.setCustomValidity("");
        });
      }
      if (/(^|[^a-z])(pan(?:no)?|panno)([^a-z0-9]|$)/.test(`${input.name || ""} ${input.id || ""}`.toLowerCase())) {
        input.addEventListener("input", () => {
          const pos = input.selectionStart;
          input.value = input.value.toUpperCase();
          if (pos !== null) input.setSelectionRange(pos, pos);
          input.setCustomValidity("");
        });
      }
    });
  });

  const validateUnifiedCustomerForm = form => {
    const setError = (field, message) => {
      if (!field) return;
      field.setCustomValidity(message);
      field.toggleAttribute("aria-invalid", !!message);
    };
    form.querySelectorAll("input,select,textarea").forEach(field => field.setCustomValidity(""));
    if (form.id === "partnerForm") {
      const mobile = form.querySelector("#pfMobile");
      const pin = form.querySelector("#pfPin");
      setError(mobile, /^[6-9]\d{9}$/.test(mobile?.value.trim() || "") ? "" : "Enter a valid 10-digit Indian mobile number.");
      setError(pin, /^\d{6}$/.test(pin?.value.trim() || "") ? "" : "Enter a valid 6-digit pincode.");
    }
    if (form.id === "referForm") {
      ["refMobile", "clientMobile"].forEach(id => {
        const mobile = form.querySelector(`#${id}`);
        setError(mobile, /^[6-9]\d{9}$/.test(mobile?.value.trim() || "") ? "" : "Enter a valid 10-digit Indian mobile number.");
      });
      const pin = form.querySelector("#clientPin");
      setError(pin, /^\d{6}$/.test(pin?.value.trim() || "") ? "" : "Enter a valid 6-digit PIN code.");
    }
    if (form.id === "inquiryForm") {
      const contact = form.querySelector("#inqContact");
      const pin = form.querySelector("#inqPin");
      const aadhaar = form.querySelector("#inqAadhaar");
      const pan = form.querySelector("#inqPan");
      setError(contact, /^[6-9]\d{9}$/.test(contact?.value.trim() || "") ? "" : "Enter a valid 10-digit contact number.");
      setError(pin, /^\d{6}$/.test(pin?.value.trim() || "") ? "" : "Enter a valid 6-digit PIN code.");
      setError(aadhaar, /^\d{12}$/.test(aadhaar?.value.trim() || "") ? "" : "Enter a valid 12-digit Aadhaar number.");
      setError(pan, /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(pan?.value.trim() || "") ? "" : "Enter a valid PAN, for example ABCDE1234F.");
      ["inqRef1Contact", "inqRef2Contact"].forEach(id => {
        const field = form.querySelector(`#${id}`);
        setError(field, /^\d{10}$/.test(field?.value.trim() || "") ? "" : "Enter a valid 10-digit reference contact number.");
      });
      const primary = contact?.value.trim();
      const ref1 = form.querySelector("#inqRef1Contact");
      const ref2 = form.querySelector("#inqRef2Contact");
      if (ref1 && primary && ref1.value.trim() === primary) setError(ref1, "Reference contact number must be different from the applicant contact number.");
      if (ref1 && ref2 && ref1.value.trim() && ref1.value.trim() === ref2.value.trim()) setError(ref2, "Reference 1 and Reference 2 must have different contact numbers.");
      ["inqRef1Relation", "inqRef2Relation"].forEach(id => {
        const field = form.querySelector(`#${id}`);
        if (field && /\b(family|family member|relative|mother|father|brother|sister|wife|husband|son|daughter|uncle|aunt|cousin|parent|sibling)\b/i.test(field.value.trim())) {
          setError(field, "Please provide a non-family reference (for example, friend or colleague).");
        }
      });
      const businessPin = form.querySelector("#inqBusinessPin");
      if (businessPin && !businessPin.closest("[hidden]")) {
        setError(businessPin, !businessPin.value.trim() || /^\d{6}$/.test(businessPin.value.trim()) ? "" : "Enter a valid 6-digit business PIN code.");
      }
      const officePin = form.querySelector("#inqOfficePin");
      if (officePin && !officePin.closest("[hidden]")) {
        setError(officePin, !officePin.value.trim() || /^\d{6}$/.test(officePin.value.trim()) ? "" : "Enter a valid 6-digit office PIN code.");
      }
    }
  };
  const getApplicantMobileLast4 = form => {
    const preferredIds = ["mobile", "pfMobile", "inqContact", "contact", "phone", "mobileNumber", "applicantMobile"];
    let mobileField = null;
    for (const id of preferredIds) {
      const candidate = form.querySelector(`#${CSS.escape(id)}`);
      if (candidate && !/ref(erence)?/i.test(`${candidate.id} ${candidate.name}`)) {
        mobileField = candidate;
        break;
      }
    }
    if (!mobileField) {
      mobileField = [...form.querySelectorAll('input[type="tel"],input[inputmode="numeric"],input[name],input[id]')]
        .find(field => /mobile|phone|contact/i.test(`${field.name || ""} ${field.id || ""}`) &&
          !/ref(erence)?/i.test(`${field.name || ""} ${field.id || ""}`));
    }
    const digits = String(mobileField?.value || "").replace(/\D/g, "");
    if (digits.length < 4) throw new Error("Please enter a valid mobile number to generate your Application ID.");
    return digits.slice(-4);
  };

  // Keep the form's numeric value untouched; format only outgoing email/WhatsApp exports.
  const formatRequiredLoanAmount = rawValue => {
    const amount = Number(String(rawValue ?? "").replace(/,/g, "").trim());
    if (!Number.isFinite(amount) || amount <= 0) return String(rawValue ?? "").trim();
    const clean = number => Number(number.toFixed(2)).toString();
    if (amount >= 10000000) return `${clean(amount / 10000000)} Crore`;
    if (amount >= 100000) return `${clean(amount / 100000)} Lakh`;
    return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)}`;
  };

  const createApplicationId = (code, form) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const stamp = `${dateParts.year}${dateParts.month}${dateParts.day}`;
    return `FLS-${code}-${stamp}-${getApplicantMobileLast4(form)}`;
  };
  const ensureSubmissionModal = () => {
    let modal = document.getElementById("fortuneSubmissionSuccessModal");
    if (modal) return modal;
    const style = document.createElement("style");
    style.textContent = `#fortuneSubmissionSuccessModal{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(5,18,36,.58);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}#fortuneSubmissionSuccessModal.is-visible{display:flex}#fortuneSubmissionSuccessModal .fss-card{position:relative;width:min(100%,480px);background:#fff;border-radius:22px;padding:30px 26px;text-align:center;box-shadow:0 24px 80px #00152e55;color:#10284c}#fortuneSubmissionSuccessModal .fss-close{position:absolute;right:13px;top:12px;width:36px;height:36px;border:0;border-radius:50%;background:#edf2f8;color:#10284c;font-size:24px;cursor:pointer}#fortuneSubmissionSuccessModal .fss-contact{display:block;margin-top:10px;color:#58677b;font-size:12px}#fortuneSubmissionSuccessModal .fss-contact a{display:inline-block;margin-top:4px;color:#0b4b8c;font-weight:900;text-decoration:none}#fortuneSubmissionSuccessModal .fss-icon{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;margin:0 auto 16px;background:#e9f8ef;color:#16834a;font-size:34px;font-weight:900}#fortuneSubmissionSuccessModal h2{margin:0 0 10px;font-size:clamp(23px,5vw,30px)}#fortuneSubmissionSuccessModal p{line-height:1.6;color:#5d6b7d;margin:8px 0}#fortuneSubmissionSuccessModal .fss-id{display:block;margin:16px 0;padding:13px 12px;border:1px dashed #c5a45d;border-radius:10px;background:#fffaf0;color:#092c58;font-weight:800;overflow-wrap:anywhere}#fortuneSubmissionSuccessModal .fss-actions{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:15px}#fortuneSubmissionSuccessModal .fss-ok,#fortuneSubmissionSuccessModal .fss-appointment{display:inline-block;width:min(220px,100%);min-height:46px;padding:13px 25px;border:0;border-radius:10px;background:#092c58;color:#fff;font-weight:800;text-decoration:none;cursor:pointer}#fortuneSubmissionSuccessModal .fss-appointment{background:#0b6b67}#fortuneSubmissionSuccessModal .fss-appointment[hidden]{display:none}`;
    document.head.appendChild(style);
    modal = document.createElement("div"); modal.id = "fortuneSubmissionSuccessModal"; modal.setAttribute("aria-hidden","true");
    modal.innerHTML = `<section class="fss-card" role="dialog" aria-modal="true" aria-labelledby="fssTitle"><button type="button" class="fss-close" id="fssClose" aria-label="Close">×</button><div class="fss-icon" aria-hidden="true">✓</div><h2 id="fssTitle">Submission Successful!</h2><p id="fssMessage">Your form has been submitted successfully.</p><span class="fss-id" id="fssApplicationId"></span><p>✅ Application Submitted Successfully! Thank you for submitting your application. We have received your details and will contact you soon.</p><div class="fss-actions"><a class="fss-ok" id="fssOk" href="https://www.fortuneloan.services/documents-upload">DOCUMENTS UPLOAD</a><a class="fss-appointment" id="fssBookAppointment" href="/book-appointment" hidden>BOOK APPOINTMENT</a></div><span class="fss-contact">For any queries, contact us:<br><a href="tel:+919028346900">9028346900</a></span></section>`;
    document.body.appendChild(modal); return modal;
  };
  document.addEventListener("submit", async event => {
    const form = event.target;
    const config = form && unifiedForms[form.id];
    if (!config) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (form.dataset.unifiedSubmitting === "true") return;
    validateUnifiedCustomerForm(form);
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(":invalid");
      const message = firstInvalid instanceof HTMLInputElement
        ? firstInvalid.validationMessage
        : "Please check the highlighted field.";
      alert(`Please correct the form before submitting.\n\n${message}`);
      firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => firstInvalid?.focus(), 250);
      form.reportValidity();
      return;
    }
    if (form.id === "quickInquiryForm") {
      const paymentConsent = form.elements.namedItem("paymentTermsConsent");
      if (!paymentConsent?.checked) {
        const status = document.getElementById("qiPaymentStatus");
        const planName=getQuickApplicationPricing(form)?.plan.name||"selected plan";
        const message = `Please agree to the ${planName} Terms & Conditions and Privacy Policy before submitting.`;
        if (status) status.textContent = message;
        alert(message);
        paymentConsent?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => paymentConsent?.focus(), 250);
        return;
      }
      const paymentStatusSelect = form.elements.namedItem("paymentStatus");
      const promoChoice = String(form.elements.namedItem("promoCodeInterest")?.value || "No");
      const payable = Number(form.dataset.finalConsultancyFee || "-1");
      const isFreePlan = getQuickApplicationPricing(form)?.baseFee===0;
      const expectedPaymentStatus = payable === 0 && !isFreePlan ? "Waived by Promo Code" : "Paid";
      if (!isFreePlan && paymentStatusSelect?.value !== expectedPaymentStatus) {
        const status = document.getElementById("qiPaymentStatus");
        const message = (promoChoice === "Yes") && !form.dataset.appliedPromoCode
          ? "Enter the valid promo code shared by our Founder & Director."
          : "Select Paid after completing payment to enable submission.";
        if (status) status.textContent = message;
        alert(message);
        paymentStatusSelect?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => paymentStatusSelect?.focus(), 250);
        return;
      }
    }
    form.dataset.unifiedSubmitting = "true";
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent : "Submit";
    if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Submitting…"; }
    let applicationId;
    try {
      applicationId = createApplicationId(config.code, form);
    } catch (error) {
      const status = form.querySelector('[role="status"]');
      if (status) status.textContent = error.message;
      else alert(error.message);
      delete form.dataset.unifiedSubmitting;
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalButtonText; }
      return;
    }
    const entries = [];
    if (form.id === "quickInquiryForm") {
      // Explicit field map for Quick Loan Inquiry: never export dropdown option lists as labels.
      const read = name => String(form.elements.namedItem(name)?.value || "").trim();
      const isSalaried = read("employmentType") === "Salaried";
      const promoChoice = read("promoCodeInterest") || "No";
      const pricing=getQuickApplicationPricing(form);
      const planName=pricing?.plan.name||"Application";
      const selectedAddOnServices=pricing?.selectedAddOns||[];
      const baseFee=pricing?.baseFee||0;
      const planFee=pricing?.plan.fee||0;
      const discountPercent = Number(form.dataset.discountPercent || 0);
      const discountAmount = Number(form.dataset.discountAmount || 0);
      const finalFee = Number(form.dataset.finalConsultancyFee || baseFee);
      const quickFields = [
        ["Name", read("fullName")], ["Mobile", read("mobile")], ["PIN Code", read("pincode")],
        ["State", read("state")], ["City / District", read("city")], ["Current Residential Address", read("residentialAddress")],
        ["Loan Type", read("loanType")], ["Required Loan Amount", formatRequiredLoanAmount(read("loanAmount"))],
        ["Email ID", read("email")], ["PAN No.", read("panNo").toUpperCase()], ["Employment Type", read("employmentType")],
        ["CIBIL Issue?", read("cibilIssue")], ["GST Registered?", isSalaried ? "Not applicable - Salaried" : read("gstRegistered")],
        ["Company / Firm Type", read("companyFirmType")], [isSalaried?"Company Name":"Business / Firm Name", read("companyName")],
        ["Do You Have a Promo Code", promoChoice],
        ["Promo Code", read("promoCode") || "Not provided"],
        ["Promo Code Status", form.dataset.appliedPromoCode ? "VALID" : "NOT APPLIED"],
        ["Application Plan", planName], ["Plan Fee incl. GST", `₹${planFee}`],
        ["Original Consultancy Fee incl. GST", `₹${baseFee}`], ["Consultancy Fee Discount", `${discountPercent}%`],
        ["Discount Amount", `₹${discountAmount}`], ["Final Consultancy Fee After Discount", `₹${finalFee}`],
        ["Payment Status", read("paymentStatus")],
        ["Payment Verification Status", baseFee===0?"Not required - Free Application":finalFee===0?"Not required - 100% promo waiver":"Pending manual verification"],
        ["Consent", form.elements.namedItem("paymentTermsConsent")?.checked ? "Agreed" : "Not agreed"]
      ];
      quickFields.forEach(([label, value]) => {
        if (isSalaried && label === "GST Registered?") return;
        if (value) entries.push({ label, value, fieldKey: label });
      });
    } else {
      const controls = [...form.querySelectorAll("input,select,textarea")];
      controls.forEach(control => {
        if ((!control.name && !control.id) || control.disabled || ["submit","button","reset","file"].includes(control.type)) return;
        if ((control.type === "checkbox" || control.type === "radio") && !control.checked) return;
        const labelEl = control.id ? form.querySelector(`label[for="${control.id}"]`) : control.closest("label");
        const fieldKey = control.name || control.id;
        let labelText = "";
        if (labelEl) {
          const labelClone = labelEl.cloneNode(true);
          labelClone.querySelectorAll("input,select,textarea,button").forEach(node => node.remove());
          labelText = labelClone.textContent || "";
        }
        const label = (labelText || fieldKey).replace(/\s*\*\s*/g," ").replace(/\s+/g," ").trim();
        let value = control.type === "checkbox" ? (control.value || "Yes") : String(control.value || "").trim();
        if (/^(loanAmount|inqAmount)$/i.test(fieldKey) || /required loan amount/i.test(label)) {
          value = formatRequiredLoanAmount(value);
        }
        if (value) entries.push({label, value, fieldKey});
      });
    }
    const lines = entries
      .filter(item => form.id !== "quickInquiryForm" || item.label !== "Consent")
      .map(item => `${item.label}: ${item.value}`);
    const quickWhatsAppLines = [
      `Application ID: ${applicationId}`,
      ...entries.filter(item => !["Consent","Assigned Employee","Selected Employee","State-wise Assigned Employee","Assigned Loan Expert (State-wise)","Promo Code Employee"].includes(item.label))
        .map(item => `${item.label}: ${item.value}`)
    ];
    const message = form.id === "quickInquiryForm"
      ? `*HELLO FORTUNE LOAN SERVICES*\n ----Quick Loan Inquiry----\n\n${quickWhatsAppLines.join("\n")}`
      : `FORTUNE LOAN SERVICES — ${config.label}\nApplication ID: ${applicationId}\n\n${lines.join("\n")}`;
    const payload = { _subject: `Fortune Loan Services | ${config.label} | ${applicationId}`, "Application ID": applicationId, "Form Type": form.id === "quickInquiryForm" ? "Quick Inquiry" : config.label };
    if(form.id==="quickInquiryForm"){
      const pricing=getQuickApplicationPricing(form);
      payload._applicationPlanId=pricing?.plan.id||"";
      payload._selectedAddOnIds=pricing?.selectedAddOnIds||[];
    }
    entries.forEach(item => {
      const key = item.label || item.fieldKey || "Field";
      payload[key] = item.value;
    });
    // Launch WhatsApp immediately inside the submit gesture. WhatsApp requires
    // the user to tap Send; the website cannot send a WhatsApp message silently.
    let waWindow = null;
    const whatsappUrl = `https://wa.me/919028346900?text=${encodeURIComponent(message)}`;
    try { waWindow = window.open(whatsappUrl, "_blank"); if (waWindow) waWindow.opener = null; } catch (_) {}

    let emailMessage = "";
    let emailSubmitted = false;
    try {
      const response = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success === false || result.success === "false") {
        throw new Error(result.message || "Email submission could not be confirmed.");
      }
      emailSubmitted = true;
      emailMessage = "The email copy was accepted by the email service.";
    } catch (error) {
      console.error(`${config.label} email submission failed:`, error);
      emailMessage = `WhatsApp is ready, but email could not be confirmed: ${error.message || "Please check the email service configuration."}`;
    }

    const modal = ensureSubmissionModal();
    const bookAppointment = modal.querySelector("#fssBookAppointment");
    let appointmentPrefillError = "";
    if (bookAppointment) {
      const plan = form.id === "quickInquiryForm" ? form.dataset.applicationPlan : "";
      const isPaidPlan = plan === "professional" || plan === "premium" || plan === "elite";
      bookAppointment.hidden = !isPaidPlan;
      if (isPaidPlan) {
        const readAppointmentField = name => String(form.elements.namedItem(name)?.value || "").trim();
        const employmentType = readAppointmentField("employmentType");
        const organizationName = readAppointmentField("companyName") || readAppointmentField("businessName");
        const isSalaried = /salaried/i.test(employmentType);
        const appointmentPrefill = {
          applicationId,
          fullName: readAppointmentField("fullName"),
          mobile: readAppointmentField("mobile"),
          email: readAppointmentField("email"),
          loanCategory: employmentType,
          companyName: isSalaried ? organizationName : "",
          businessFirmName: isSalaried ? "" : organizationName,
          loanType: readAppointmentField("loanType"),
          loanAmount: readAppointmentField("loanAmount"),
          state: readAppointmentField("state"),
          city: readAppointmentField("city"),
          pinCode: readAppointmentField("pincode"),
          language: readAppointmentField("preferredLanguage")
        };
        try {
          window.sessionStorage.setItem("flsAppointmentPrefill", JSON.stringify(appointmentPrefill));
        } catch (error) {
          console.error("Could not save application details for appointment booking:", error);
          appointmentPrefillError = " Your application details could not be prefilled; please enter them manually.";
        }
      } else {
        try {
          window.sessionStorage.removeItem("flsAppointmentPrefill");
        } catch (error) {
          console.error("Could not clear saved appointment details:", error);
        }
      }
    }
    const modalMessage = modal.querySelector("#fssMessage");
    modalMessage.textContent = waWindow
      ? `${config.label} form processed. WhatsApp opened with the details; tap Send in WhatsApp to complete delivery. ${emailMessage}${appointmentPrefillError}`
      : `${config.label} form processed. Your browser blocked the WhatsApp window. ${emailMessage}${appointmentPrefillError}`;
    if (!waWindow) {
      const fallbackLink = document.createElement("a");
      fallbackLink.href = whatsappUrl;
      fallbackLink.target = "_blank";
      fallbackLink.rel = "noopener noreferrer";
      fallbackLink.textContent = "Open WhatsApp with your form details";
      fallbackLink.style.display = "inline-block";
      fallbackLink.style.marginTop = "10px";
      modalMessage.append(document.createElement("br"), fallbackLink);
    }
    modal.querySelector("#fssApplicationId").textContent = applicationId;
    modal.classList.add("is-visible");
    modal.setAttribute("aria-hidden", "false");
    const closeModal = () => {
      modal.classList.remove("is-visible");
      modal.setAttribute("aria-hidden", "true");
      form.reset();
      form.dispatchEvent(new Event("reset", { bubbles: true }));
      delete form.dataset.unifiedSubmitting;
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = originalButtonText; }
    };
    modal.querySelector("#fssClose")?.addEventListener("click", closeModal, { once: true });
    const ok = modal.querySelector("#fssOk");
    if (ok) ok.focus();

  }, true);
}
