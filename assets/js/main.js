(function () {
  "use strict";

  var CFG = window.KAVERON_CONFIG || {};
  var root = document.documentElement;
  root.classList.add("js");

  /* ---------- Links de WhatsApp ----------
     Qualquer elemento com [data-whatsapp] vira link para o WhatsApp.
     O valor do atributo, se houver, substitui a mensagem padrão. */
  function linkWhatsApp(texto) {
    var msg = texto || CFG.whatsappMensagem || "";
    var numero = String(CFG.whatsappNumero || "").replace(/\D/g, "");
    if (numero) return "https://wa.me/" + numero + (msg ? "?text=" + encodeURIComponent(msg) : "");
    return "mailto:" + CFG.emailContato + "?subject=" + encodeURIComponent("Contato pelo site") +
      (msg ? "&body=" + encodeURIComponent(msg) : "");
  }
  document.querySelectorAll("[data-whatsapp]").forEach(function (a) {
    a.href = linkWhatsApp(a.getAttribute("data-whatsapp"));
    if (CFG.whatsappNumero) { a.target = "_blank"; a.rel = "noopener"; }
  });

  document.querySelectorAll("[data-email]").forEach(function (a) {
    if (!CFG.emailContato) return;
    a.href = "mailto:" + CFG.emailContato;
    if (!a.hasAttribute("data-email-manter-texto")) a.textContent = CFG.emailContato;
  });

  var reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Rolagem suave (Lenis) ----------
     Mesma técnica usada em sites como o da Cheesecake Labs: a rolagem
     ganha inércia. Desligada para quem pede menos movimento. */
  var lenis = null;
  if (!reduzMovimento && typeof window.Lenis === "function") {
    lenis = new window.Lenis({
      duration: 1.15,
      easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
      smoothWheel: true
    });
    var quadro = function (tempo) { lenis.raf(tempo); window.requestAnimationFrame(quadro); };
    window.requestAnimationFrame(quadro);
  }

  // Links de âncora (#secao) rolam suavemente, descontando o cabeçalho fixo
  function alturaHeader() {
    var h = document.querySelector(".site-header");
    return h ? h.offsetHeight : 0;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    var url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash || a.hasAttribute("data-whatsapp") && CFG.whatsappNumero) return;
    var alvo = url.hash === "#conteudo" ? null : document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!alvo) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(alvo, { offset: -alturaHeader() });
    else window.scrollTo({ top: alvo.getBoundingClientRect().top + window.scrollY - alturaHeader(), behavior: reduzMovimento ? "auto" : "smooth" });
    if (history.pushState) history.pushState(null, "", url.hash);
  });

  /* ---------- Animações ----------
     Só na abertura da página e nos blocos de infraestrutura.
     O resto da página fica parado. */
  if (!reduzMovimento && "IntersectionObserver" in window) {
    var alvos = [];
    var marcar = function (el, tipo, y, atraso) {
      el.setAttribute("data-anim", tipo);
      if (y) el.style.setProperty("--anim-y", y + "px");
      el.style.setProperty("--anim-atraso", atraso + "ms");
      alvos.push(el);
    };
    [".hero h1", ".hero-lead", ".hero-acoes", ".faixa"].forEach(function (sel, i) {
      var el = document.querySelector(sel);
      if (el) marcar(el, i === 3 ? "fade" : "sobe", i === 0 ? 24 : 16, 60 + i * 110);
    });
    [".pagina-topo .legenda", ".pagina-topo h1", ".pagina-topo .apoio"].forEach(function (sel, i) {
      var el = document.querySelector(sel);
      if (el) marcar(el, "sobe", i === 1 ? 24 : 16, 80 + i * 120);
    });
    document.querySelectorAll(".infra-item").forEach(function (el, i) { marcar(el, "sobe", 24, i * 100); });

    root.classList.add("anima");
    var obsAnim = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add("em-cena");
        obsAnim.unobserve(el);
      });
    }, { rootMargin: "0px 0px -15% 0px", threshold: 0.2 });
    alvos.forEach(function (el) { obsAnim.observe(el); });
    window.addEventListener("beforeprint", function () { alvos.forEach(function (el) { el.classList.add("em-cena"); }); });
  }

  /* ---------- Menu mobile ---------- */
  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("nav-principal");
  if (toggle && nav) {
    var fechar = function () {
      nav.classList.remove("aberto");
      root.classList.remove("menu-aberto");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Abrir menu");
      if (lenis) lenis.start();
    };
    toggle.addEventListener("click", function () {
      var aberto = nav.classList.toggle("aberto");
      root.classList.toggle("menu-aberto", aberto);
      toggle.setAttribute("aria-expanded", String(aberto));
      toggle.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
      if (lenis) { if (aberto) lenis.stop(); else lenis.start(); }
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) fechar(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("aberto")) { fechar(); toggle.focus(); }
    });
    window.matchMedia("(min-width: 961px)").addEventListener("change", function (m) { if (m.matches) fechar(); });
  }

  /* ---------- Link ativo no menu conforme a seção visível ---------- */
  var linksMenu = document.querySelectorAll('.nav-lista a[href^="#"]');
  if (linksMenu.length && "IntersectionObserver" in window) {
    var mapa = {};
    linksMenu.forEach(function (a) { mapa[a.getAttribute("href").slice(1)] = a; });
    var obsMenu = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        var a = mapa[en.target.id];
        if (!a) return;
        if (en.isIntersecting) {
          linksMenu.forEach(function (l) { l.removeAttribute("aria-current"); });
          a.setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(mapa).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) obsMenu.observe(s);
    });
  }

  /* ---------- Relatos de clientes ----------
     Montados a partir de KAVERON_CONFIG.relatos. Sem relatos, a seção continua oculta. */
  (function () {
    var lista = (CFG.relatos || []).filter(function (r) { return r && r.texto && r.nome; });

    // Prévia: abra a página com ?previa=relatos para ver o layout com exemplos.
    // Só aparece para quem usar esse endereço e só enquanto não houver relatos reais.
    var previa = /[?&]previa=relatos\b/.test(location.search) && !lista.length;
    if (previa) {
      lista = [
        { texto: "Exemplo de relato em destaque. Aqui entra o depoimento principal, contando o problema que a empresa tinha e o que mudou depois do trabalho com a Kaveron.", nome: "Nome do Cliente", cargo: "Cargo", empresa: "Empresa" },
        { texto: "Exemplo de relato curto, com uma ou duas frases sobre a experiência.", nome: "Outra Pessoa", cargo: "Cargo", empresa: "Empresa" },
        { texto: "Mais um exemplo de relato para mostrar como ficam duas colunas lado a lado.", nome: "Terceira Pessoa", cargo: "Cargo" }
      ];
    }
    var alvo = document.querySelector("[data-relatos]");
    if (!alvo || !lista.length) return;
    var prefixo = alvo.getAttribute("data-prefixo") || "";

    lista.forEach(function (r, i) {
      var fig = el("figure", "relato" + (i === 0 ? " relato-destaque" : ""));
      var bq = el("blockquote");
      bq.appendChild(el("p", null, r.texto));
      fig.appendChild(bq);

      var cap = el("figcaption");
      if (r.foto) {
        var img = document.createElement("img");
        img.src = prefixo + r.foto;
        img.alt = "";
        img.width = 48;
        img.height = 48;
        img.loading = "lazy";
        img.className = "relato-foto";
        cap.appendChild(img);
      } else {
        var ini = el("span", "relato-foto relato-iniciais", r.nome.split(/\s+/).map(function (p) { return p[0]; }).slice(0, 2).join("").toUpperCase());
        ini.setAttribute("aria-hidden", "true");
        cap.appendChild(ini);
      }
      var quem = el("span", "relato-quem");
      quem.appendChild(el("strong", null, r.nome));
      var detalhe = [r.cargo, r.empresa].filter(Boolean).join(", ");
      if (detalhe) quem.appendChild(el("span", null, detalhe));
      cap.appendChild(quem);
      fig.appendChild(cap);
      alvo.appendChild(fig);
    });
    if (lista.length === 1) alvo.classList.add("relatos-unico");
    if (previa) {
      var aviso = el("p", "relatos-previa", "Prévia com relatos de exemplo. Esta seção só aparece para visitantes depois que os relatos reais forem cadastrados em assets/js/config.js.");
      alvo.parentElement.insertBefore(aviso, alvo);
    }
    var secao = alvo.closest("section");
    if (secao) secao.hidden = false;
  })();

  /* ---------- Utilitário ---------- */
  function el(tag, cls, texto) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto != null) n.textContent = texto;
    return n;
  }
})();
