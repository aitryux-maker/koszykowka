/* ============================================
   NEXT LEVEL BASKETBALL CAMP — Scroll Engine
   ============================================ */

(function () {
  "use strict";

  /* ---------- CONFIG ---------- */
  const FRAME_COUNT = 230;
  const FRAME_SPEED = 1.0;
  const IMAGE_SCALE = 1.0;
  const FRAME_PATH = (i) => `frames/frame_${String(i).padStart(4, "0")}.webp`;

  /* ---------- DOM ---------- */
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const heroSection = document.getElementById("hero");
  const heroLogo = document.getElementById("heroLogo");
  const heroHeading = document.getElementById("heroHeading");
  const heroTagline = document.querySelector(".hero-tagline");
  const scrollIndicator = document.getElementById("scrollIndicator");
  const canvasWrap = document.getElementById("canvasWrap");
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const darkOverlay = document.getElementById("dark-overlay");
  const marqueeWrap = document.getElementById("marqueeWrap");
  const scrollContainer = document.getElementById("scroll-container");
  const siteHeader = document.getElementById("siteHeader");

  /* ---------- STATE ---------- */
  const frames = new Array(FRAME_COUNT);
  let currentFrame = 0;
  let bgColor = "#0A0A0A";
  let headerShown = false;

  /* ---------- CANVAS SETUP ---------- */
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.scale(dpr, dpr);
    drawFrame(currentFrame);
  }

  function sampleBgColor(img) {
    const tmp = document.createElement("canvas");
    tmp.width = img.naturalWidth;
    tmp.height = img.naturalHeight;
    const tCtx = tmp.getContext("2d");
    tCtx.drawImage(img, 0, 0);
    const corners = [
      tCtx.getImageData(2, 2, 1, 1).data,
      tCtx.getImageData(img.naturalWidth - 3, 2, 1, 1).data,
      tCtx.getImageData(2, img.naturalHeight - 3, 1, 1).data,
      tCtx.getImageData(img.naturalWidth - 3, img.naturalHeight - 3, 1, 1).data,
    ];
    let r = 0, g = 0, b = 0;
    corners.forEach((c) => { r += c[0]; g += c[1]; b += c[2]; });
    r = Math.round(r / 4);
    g = Math.round(g / 4);
    b = Math.round(b / 4);
    return `rgb(${r},${g},${b})`;
  }

  function drawFrame(index) {
    const img = frames[index];
    if (!img) return;
    const dpr = window.devicePixelRatio || 1;
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ---------- FRAME PRELOADER ---------- */
  function loadFrame(index) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        frames[index] = img;
        if (index % 20 === 0) bgColor = sampleBgColor(img);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = FRAME_PATH(index + 1); // 1-indexed files
    });
  }

  async function preloadFrames() {
    let loaded = 0;
    const update = () => {
      loaded++;
      const pct = Math.round((loaded / FRAME_COUNT) * 100);
      loaderBar.style.width = pct + "%";
      loaderPercent.textContent = pct + "%";
    };

    // Phase 1: first 10 frames (fast first paint)
    const phase1 = [];
    for (let i = 0; i < Math.min(10, FRAME_COUNT); i++) {
      phase1.push(loadFrame(i).then(update));
    }
    await Promise.all(phase1);
    drawFrame(0);

    // Phase 2: remaining frames in batches
    const batchSize = 15;
    for (let start = 10; start < FRAME_COUNT; start += batchSize) {
      const batch = [];
      for (let i = start; i < Math.min(start + batchSize, FRAME_COUNT); i++) {
        batch.push(loadFrame(i).then(update));
      }
      await Promise.all(batch);
    }
  }

  /* ---------- HERO ENTRANCE ANIMATION ---------- */
  function animateHero() {
    const words = heroHeading.querySelectorAll("span");
    const tl = gsap.timeline({ delay: 0.2 });

    tl.to(heroLogo, {
      opacity: 1,
      duration: 0.8,
      ease: "power2.out",
    })
    .to(words, {
      y: 0,
      opacity: 1,
      stagger: 0.1,
      duration: 0.8,
      ease: "power3.out",
    }, "-=0.3")
    .to(heroTagline, {
      y: 0,
      opacity: 1,
      duration: 0.7,
      ease: "power2.out",
    }, "-=0.3")
    .to(scrollIndicator, {
      opacity: 1,
      duration: 0.6,
      ease: "power2.out",
    }, "-=0.2");
  }

  /* ---------- LENIS SMOOTH SCROLL ---------- */
  function initLenis() {
    const lenis = new Lenis({
      duration: 1.6,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      lerp: 0.08,
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    return lenis;
  }

  /* ---------- HERO TRANSITION (circle wipe) ---------- */
  function initHeroTransition() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.5,
      onUpdate: (self) => {
        const p = self.progress;

        // Hero fades out (faster)
        const heroOpacity = Math.max(0, 1 - p * 25);
        heroSection.style.opacity = heroOpacity;

        // Canvas reveals via circle wipe (faster)
        const wipeProgress = Math.min(1, Math.max(0, (p - 0.003) / 0.035));
        const radius = wipeProgress * 75;
        canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;

        // Show header after hero fades
        if (p > 0.03 && !headerShown) {
          siteHeader.classList.add("visible");
          headerShown = true;
        } else if (p <= 0.02 && headerShown) {
          siteHeader.classList.remove("visible");
          headerShown = false;
        }
      },
    });
  }

  /* ---------- FRAME-TO-SCROLL BINDING ---------- */
  function initFrameScroll() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      onUpdate: (self) => {
        const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
        const index = Math.min(
          Math.floor(accelerated * FRAME_COUNT),
          FRAME_COUNT - 1
        );
        if (index !== currentFrame) {
          currentFrame = index;
          requestAnimationFrame(() => drawFrame(currentFrame));
        }
      },
    });
  }

  /* ---------- MOBILE SECTION RANGES ---------- */
  // Spread sections further apart on mobile to prevent overlap
  const MOBILE_RANGES = {
    "10":  { enter: 6,  leave: 16 },
    "26":  { enter: 22, leave: 34 },
    "38":  { enter: 33, leave: 44 },
    "50":  { enter: 47, leave: 58 },
    "65":  { enter: 61, leave: 74 },
    "85":  { enter: 78, leave: 100 },
  };

  function getSectionRange(section) {
    const isMobile = window.innerWidth <= 768;
    let enter = parseFloat(section.dataset.enter);
    let leave = parseFloat(section.dataset.leave);
    if (isMobile && MOBILE_RANGES[String(Math.round(enter))]) {
      const range = MOBILE_RANGES[String(Math.round(enter))];
      enter = range.enter;
      leave = range.leave;
    }
    return { enter: enter / 100, leave: leave / 100 };
  }

  /* ---------- SECTION ANIMATION SYSTEM ---------- */
  function initSections() {
    const sections = document.querySelectorAll(".scroll-section");
    const containerHeight = scrollContainer.offsetHeight;

    sections.forEach((section) => {
      const { enter, leave } = getSectionRange(section);
      const type = section.dataset.animation;
      const persist = section.dataset.persist === "true";

      // Position section at midpoint of its scroll range
      const midpoint = (enter + leave) / 2;
      section.style.top = (midpoint * 100) + "%";
      section.style.transform = "translateY(-50%)";

      // Get animatable children
      const children = section.querySelectorAll(
        ".section-label, .section-heading, .section-body, .program-item, .cta-button, .stat"
      );

      // Build entrance timeline
      const tl = gsap.timeline({ paused: true });

      switch (type) {
        case "slide-left":
          tl.from(children, {
            x: -60,
            opacity: 0,
            stagger: 0.12,
            duration: 1.1,
            ease: "power2.out",
          });
          break;
        case "clip-reveal":
          tl.from(children, {
            clipPath: "inset(100% 0 0 0)",
            opacity: 0,
            stagger: 0.1,
            duration: 0.9,
            ease: "power2.out",
          });
          break;
        case "stagger-up":
          tl.from(children, {
            y: 45,
            opacity: 0,
            stagger: 0.12,
            duration: 1.0,
            ease: "power2.out",
          });
          break;
        case "rotate-in":
          tl.from(children, {
            y: 30,
            rotation: 2,
            opacity: 0,
            stagger: 0.1,
            duration: 1.1,
            ease: "power2.out",
          });
          break;
        case "scale-up":
          tl.from(children, {
            scale: 0.9,
            opacity: 0,
            stagger: 0.1,
            duration: 1.2,
            ease: "power2.out",
          });
          break;
        default:
          tl.from(children, {
            y: 40,
            opacity: 0,
            stagger: 0.1,
            duration: 1.0,
            ease: "power2.out",
          });
      }

      // Scroll-driven play/reverse with smooth fade
      let isPlaying = false;
      const fadeRange = 0.04; // range over which opacity ramps 0→1 or 1→0

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: false,
        onUpdate: (self) => {
          const p = self.progress;
          const fadeInStart = enter - 0.05;
          const fadeInEnd = fadeInStart + fadeRange;
          const fadeOutStart = leave;
          const fadeOutEnd = leave + fadeRange;

          let opacity = 0;

          if (p >= fadeInStart && p <= leave) {
            // Gradual fade in
            if (p < fadeInEnd) {
              opacity = (p - fadeInStart) / fadeRange;
            } else {
              opacity = 1;
            }
          } else if (p > leave && p <= fadeOutEnd && !persist) {
            // Gradual fade out
            opacity = 1 - (p - fadeOutStart) / fadeRange;
          } else if (p > leave && persist) {
            opacity = 1;
          }

          opacity = Math.max(0, Math.min(1, opacity));
          section.style.opacity = opacity;

          // Trigger entrance animation when becoming visible
          if (opacity > 0.1 && !isPlaying) {
            tl.play();
            isPlaying = true;
          } else if (opacity <= 0 && isPlaying) {
            tl.reverse();
            isPlaying = false;
          }
        },
      });
    });
  }

  /* ---------- COUNTER ANIMATIONS ---------- */
  function initCounters() {
    document.querySelectorAll(".stat-number").forEach((el) => {
      const target = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || "0");

      // Find parent section's enter range
      const parentSection = el.closest(".scroll-section");
      const { enter } = getSectionRange(parentSection);

      let hasAnimated = false;

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          if (self.progress >= enter && !hasAnimated) {
            hasAnimated = true;
            gsap.to(el, {
              textContent: target,
              duration: 2,
              ease: "power1.out",
              snap: { textContent: decimals === 0 ? 1 : 0.01 },
              onUpdate: function () {
                const val = Math.round(parseFloat(el.textContent));
                el.textContent = isNaN(val) ? 0 : val;
              },
            });
          } else if (self.progress < enter - 0.03 && hasAnimated) {
            hasAnimated = false;
            el.textContent = "0";
          }
        },
      });
    });
  }

  /* ---------- HORIZONTAL MARQUEE ---------- */
  function initMarquee() {
    const marqueeText = marqueeWrap.querySelector(".marquee-text");
    const speed = parseFloat(marqueeWrap.dataset.scrollSpeed) || -25;

    gsap.to(marqueeText, {
      xPercent: speed,
      ease: "none",
      scrollTrigger: {
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
      },
    });

    // Fade marquee in/out based on scroll range
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: false,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p >= 0.20 && p <= 0.25) {
          opacity = (p - 0.20) / 0.05;
        } else if (p > 0.25 && p < 0.50) {
          opacity = 1;
        } else if (p >= 0.50 && p <= 0.55) {
          opacity = 1 - (p - 0.50) / 0.05;
        }
        marqueeWrap.style.opacity = opacity;
      },
    });
  }

  /* ---------- DARK OVERLAY ---------- */
  function initDarkOverlay() {
    const isMobile = window.innerWidth <= 768;
    const enter = isMobile ? 0.31 : 0.36;
    const leave = isMobile ? 0.46 : 0.52;
    const fadeRange = 0.04;

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.8,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;

        if (p >= enter - fadeRange && p <= enter) {
          opacity = (p - (enter - fadeRange)) / fadeRange;
        } else if (p > enter && p < leave) {
          opacity = 0.9;
        } else if (p >= leave && p <= leave + fadeRange) {
          opacity = 0.9 * (1 - (p - leave) / fadeRange);
        }

        darkOverlay.style.opacity = opacity;
      },
    });
  }

  /* ---------- NAV SCROLL LINKS ---------- */
  function initNavLinks() {
    document.querySelectorAll(".nav-link[data-scroll-to]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const target = parseFloat(link.dataset.scrollTo);
        const scrollHeight = scrollContainer.offsetHeight;
        const scrollY = scrollContainer.offsetTop + scrollHeight * target;
        window.scrollTo({ top: scrollY, behavior: "smooth" });
      });
    });
  }

  /* ---------- VIDEO PLAYER ---------- */
  function initVideo() {
    const video = document.getElementById("promoVideo");
    const overlay = document.getElementById("videoOverlay");
    const playBtn = document.getElementById("videoPlayBtn");
    const container = document.getElementById("videoContainer");
    if (!video || !container) return;

    function togglePlay() {
      if (video.paused) {
        video.play();
        overlay.classList.add("hidden");
      } else {
        video.pause();
        overlay.classList.remove("hidden");
      }
    }

    container.addEventListener("click", togglePlay);

    video.addEventListener("ended", () => {
      overlay.classList.remove("hidden");
    });
  }

  /* ---------- INIT ---------- */
  async function init() {
    // Register GSAP plugins FIRST
    gsap.registerPlugin(ScrollTrigger);

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    await preloadFrames();

    // Hide loader
    loader.classList.add("hidden");
    setTimeout(() => {
      loader.style.display = "none";
    }, 600);

    // Animate hero entrance
    animateHero();

    // Init Lenis
    initLenis();

    // Init all scroll-driven systems
    initHeroTransition();
    initFrameScroll();
    initSections();
    initCounters();
    initMarquee();
    initDarkOverlay();
    initVideo();
    initNavLinks();
  }

  // Wait for DOM
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
