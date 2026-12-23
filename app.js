/* Manuel Represa — Entre Planos y Relatos */

const state = {
  config: null,
  catalogo: null,
  tertulias: [],
  blog: [],
  activeTab: "ficcion",
  activeCategory: "Todas",
  searchQuery: "",
  visibleLimit: 12,
  currentAudioIdx: -1,
  playbackRateIdx: 0,
  readerFontSize: 1.06,
};

const RATES = [1, 1.25, 1.5, 0.85];

const $ = (sel) => document.querySelector(sel);

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function trackEvent(path, title) {
  try {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path, title, event: true });
    }
  } catch (_) {}
}

async function loadAllData() {
  const [config, catalogo, tertulias, blog] = await Promise.all([
    fetch("data/config.json").then((r) => r.json()),
    fetch("data/catalogo.json").then((r) => r.json()),
    fetch("data/tertulias.json").then((r) => r.json()),
    fetch("data/blog.json").then((r) => r.json()).catch(() => []),
  ]);

  state.config = config;
  state.catalogo = catalogo;
  state.tertulias = tertulias;
  state.blog = blog;

  renderStaticLinks();
  renderHero();
  renderCatalog();
  renderPodcast();
  renderVideos();
  renderBlog();
  renderAuthor();
  handleDeepLinkEpisode();
}

function getEpisodeForBook(bookId) {
  return state.tertulias.find((ep) => ep.libroId === bookId) || null;
}

function getBookById(bookId) {
  if (!state.catalogo || !bookId) return null;
  const all = [...(state.catalogo.ficcion || []), ...(state.catalogo.aviacion || [])];
  return all.find((b) => b.id === bookId) || null;
}

function getEpisodeShareUrl(epId) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?ep=${encodeURIComponent(epId)}#tertulias`;
}

function jumpToEpisode(epId, autoplay = true) {
  const idx = state.tertulias.findIndex((ep) => ep.id === epId);
  if (idx === -1) return;
  selectEpisode(idx, autoplay);
  const sec = $("#tertulias");
  if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleDeepLinkEpisode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const epId = params.get("ep");
    if (epId) {
      jumpToEpisode(epId, false);
    }
  } catch (_) {}
}

function renderStaticLinks() {
  const links = state.config.enlaces;
  $("#navAmazonBtn").href = links.amazon;
  $("#ytBooksLink").href = links.youtubeLibros;
  $("#ytBlogLink").href = links.youtubeBlog;
  $("#extBlogLit").href = links.blogLiterario;
  $("#extBlogAv").href = links.blogAviacion;

  const ecoItems = [
    { icon: "🛒", label: "Tienda Amazon", sub: "Todos mis libros", url: links.amazon },
    { icon: "📘", label: "Facebook", sub: "El vuelo de la Gran Avutarda", url: links.facebook },
    { icon: "🎬", label: "YouTube Libros", sub: "@ManuelRepresa", url: links.youtubeLibros },
    { icon: "✈️", label: "YouTube Aviación", sub: "@OTerrordocumulonimbo", url: links.youtubeBlog },
    { icon: "✍️", label: "Blog Literario", sub: "Entre Planos y Relatos", url: links.blogLiterario },
    { icon: "🦅", label: "Blog Aviación", sub: "La Gran Avutarda", url: links.blogAviacion },
  ];

  $("#ecosystemGrid").innerHTML = ecoItems
    .map(
      (item) => `
      <a class="eco-card" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">
        <span class="eco-icon" aria-hidden="true">${item.icon}</span>
        <span>
          <span class="eco-label">${escapeHtml(item.label)}</span>
          <span class="eco-sub">${escapeHtml(item.sub)}</span>
        </span>
      </a>`
    )
    .join("");

  $("#footerLinks").innerHTML =
    `<a href="assets/docs/Catalogo-Manuel-Represa.pdf" target="_blank" rel="noopener" data-pdf-track="footer">Catálogo PDF</a>` +
    ecoItems
      .map(
        (item) =>
          `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.label)}</a>`
      )
      .join("");

  $("#yearNow").textContent = new Date().getFullYear();
}

function renderHero() {
  const fic = state.catalogo.ficcion || [];
  const av = state.catalogo.aviacion || [];
  $("#statFiccion").textContent = fic.length;
  $("#statAviacion").textContent = av.length;
  $("#statTertulias").textContent = state.tertulias.length;
  $("#badgeFiccion").textContent = fic.length;
  $("#badgeAviacion").textContent = av.length;

  // Pick 3 featured fiction books with covers for the hero showcase
  const picks = fic.filter((b) => b.destacado && b.portada).slice(0, 3);
  const showcase = picks.length === 3 ? picks : fic.filter((b) => b.portada).slice(0, 3);

  $("#heroShowcase").innerHTML = showcase
    .map(
      (book) => `
      <div class="showcase-card" data-open-book="${escapeHtml(book.id)}" title="Leer extracto de ${escapeHtml(book.titulo)}">
        <img src="${escapeHtml(book.portada)}" alt="Portada de ${escapeHtml(book.titulo)}" />
        <div class="showcase-caption">${escapeHtml(book.titulo)}</div>
      </div>`
    )
    .join("");

  $("#heroShowcase").querySelectorAll("[data-open-book]").forEach((el) => {
    el.addEventListener("click", () => openReaderById(el.dataset.openBook));
  });
}

function getActiveBooks() {
  const list = state.activeTab === "ficcion" ? state.catalogo.ficcion : state.catalogo.aviacion;
  return list || [];
}

function renderFilterPills() {
  const books = getActiveBooks();
  const cats = ["Todas", ...Array.from(new Set(books.map((b) => b.categoria)))];
  if (!cats.includes(state.activeCategory)) {
    state.activeCategory = "Todas";
  }

  $("#filterPills").innerHTML = cats
    .map(
      (cat) => `
      <button class="filter-pill ${cat === state.activeCategory ? "active" : ""}" data-cat="${escapeHtml(cat)}">
        ${escapeHtml(cat)}
      </button>`
    )
    .join("");

  $("#filterPills").querySelectorAll(".filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeCategory = btn.dataset.cat;
      state.visibleLimit = 12;
      renderCatalog();
    });
  });
}

function renderCatalog() {
  renderFilterPills();

  const books = getActiveBooks();
  const q = state.searchQuery.trim().toLowerCase();

  const filtered = books.filter((b) => {
    const matchCat = state.activeCategory === "Todas" || b.categoria === state.activeCategory;
    const matchQ =
      !q ||
      b.titulo.toLowerCase().includes(q) ||
      (b.subtitulo || "").toLowerCase().includes(q) ||
      b.sinopsis.toLowerCase().includes(q) ||
      b.categoria.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const grid = $("#booksGrid");
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">No se han encontrado obras que coincidan con «${escapeHtml(state.searchQuery)}».</div>`;
    $("#btnShowMore").style.display = "none";
    return;
  }

  const shown = filtered.slice(0, state.visibleLimit);
  const amazonFallback = state.config.enlaces.amazon;

  grid.innerHTML = shown
    .map((book) => {
      const coverHtml = book.portada
        ? `<img src="${escapeHtml(book.portada)}" alt="Portada de ${escapeHtml(book.titulo)}" loading="lazy" />`
        : `<div class="cover-placeholder">
             <span class="cp-author">Manuel Represa</span>
             <span class="cp-title">${escapeHtml(book.titulo)}</span>
             <span class="cp-cat">${escapeHtml(book.categoria)}</span>
           </div>`;

      const hasExcerpt = Array.isArray(book.extracto) && book.extracto.length > 0;
      const linkedEp = getEpisodeForBook(book.id);
      const kuBadge = book.kindleUnlimited ? `<span class="book-ku-pill" title="Disponible en Kindle Unlimited">★ KU</span>` : "";
      const subHtml = book.subtitulo ? `<p class="book-subtitulo">${escapeHtml(book.subtitulo)}</p>` : "";
      return `
      <article class="book-card">
        <div class="book-cover-wrap">
          ${coverHtml}
        </div>
        <div class="book-body">
          <div><span class="book-tag">${escapeHtml(book.categoria)}</span>${kuBadge}</div>
          <h3 class="book-title">${escapeHtml(book.titulo)}</h3>
          ${subHtml}
          <p class="book-sinopsis">${escapeHtml(book.sinopsis)}</p>
          <div class="book-actions">
            ${
              linkedEp
                ? `<button class="btn btn-listen-ep" data-listen-ep="${escapeHtml(linkedEp.id)}" title="Escuchar tertulia sobre ${escapeHtml(book.titulo)}">🎧 Tertulia</button>`
                : ""
            }
            ${
              hasExcerpt
                ? `<button class="btn btn-outline" data-read="${escapeHtml(book.id)}">Leer extracto</button>`
                : ""
            }
            <a class="btn btn-primary" href="${escapeHtml(book.amazonUrl || amazonFallback)}" data-amazon-id="${escapeHtml(book.id)}" data-amazon-title="${escapeHtml(book.titulo)}" target="_blank" rel="noopener">
              Amazon →
            </a>
          </div>
        </div>
      </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-read]").forEach((btn) => {
    btn.addEventListener("click", () => openReaderById(btn.dataset.read));
  });

  grid.querySelectorAll("[data-listen-ep]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToEpisode(btn.dataset.listenEp, true));
  });

  grid.querySelectorAll("[data-amazon-id]").forEach((link) => {
    link.addEventListener("click", () => {
      trackEvent(`amazon/${link.dataset.amazonId}`, `Amazon: ${link.dataset.amazonTitle}`);
    });
  });

  const btnMore = $("#btnShowMore");
  if (filtered.length > state.visibleLimit) {
    btnMore.style.display = "inline-flex";
    btnMore.textContent = `Mostrar más obras (${filtered.length - state.visibleLimit} restantes)`;
  } else {
    btnMore.style.display = "none";
  }
}

/* Podcast / Tertulias */
function renderPodcast() {
  const list = state.tertulias;
  $("#episodesCount").textContent = list.length;

  $("#episodesList").innerHTML = list
    .map(
      (ep, idx) => `
      <button class="episode-item" data-ep="${idx}">
        <span class="ep-play-dot" aria-hidden="true">▶</span>
        <span class="ep-info">
          <span class="ep-title">${escapeHtml(ep.titulo)}</span>
          <span class="ep-sub">${escapeHtml(ep.obraRelacionada)} · ${ep.tamanoMB} MB</span>
        </span>
      </button>`
    )
    .join("");

  $("#episodesList").querySelectorAll(".episode-item").forEach((btn) => {
    btn.addEventListener("click", () => selectEpisode(Number(btn.dataset.ep), true));
  });

  if (list.length > 0) {
    selectEpisode(0, false);
  }
}

function selectEpisode(idx, autoplay) {
  const ep = state.tertulias[idx];
  if (!ep) return;
  state.currentAudioIdx = idx;

  $("#playerObra").textContent = ep.obraRelacionada;
  $("#playerSource").textContent = ep.fuente || "NotebookLM · Tertulia IA";
  $("#playerTitle").textContent = ep.titulo;
  $("#playerDesc").textContent = ep.descripcion;

  const book = getBookById(ep.libroId);
  const coverEl = $("#playerCover");
  if (coverEl) {
    if (book && book.portada) {
      coverEl.src = book.portada;
      coverEl.alt = `Portada de ${book.titulo}`;
      coverEl.style.display = "block";
    } else {
      coverEl.style.display = "none";
      coverEl.removeAttribute("src");
    }
  }

  const amzBtn = $("#btnEpAmazon");
  if (amzBtn) {
    if (book && book.amazonUrl) {
      amzBtn.href = book.amazonUrl;
      amzBtn.style.display = "inline-flex";
    } else {
      amzBtn.style.display = "none";
    }
  }

  const shareUrl = getEpisodeShareUrl(ep.id);
  const fbBtn = $("#btnEpShareFb");
  if (fbBtn) {
    fbBtn.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  }

  const copyBtn = $("#btnEpCopyLink");
  if (copyBtn) {
    copyBtn.dataset.shareUrl = shareUrl;
    copyBtn.textContent = "Copiar enlace";
  }

  const audio = $("#audioEl");
  audio.src = ep.archivo;
  audio.playbackRate = RATES[state.playbackRateIdx];
  $("#seekBar").value = 0;
  $("#timeCurrent").textContent = "0:00";
  $("#timeDuration").textContent = "0:00";

  $("#episodesList").querySelectorAll(".episode-item").forEach((el, i) => {
    el.classList.toggle("active", i === idx);
    el.querySelector(".ep-play-dot").textContent = i === idx ? "♫" : "▶";
  });

  if (autoplay) {
    trackEvent(`tertulia/${ep.id}`, `Tertulia: ${ep.titulo}`);
    audio.play().catch(() => {});
  }
}

function setupAudioControls() {
  const audio = $("#audioEl");
  const iconPlay = $("#iconPlay");
  const iconPause = $("#iconPause");
  const seekBar = $("#seekBar");

  const syncPlayIcons = () => {
    const playing = !audio.paused;
    iconPlay.style.display = playing ? "none" : "block";
    iconPause.style.display = playing ? "block" : "none";
  };

  $("#btnPlayPause").addEventListener("click", () => {
    if (!audio.src && state.tertulias.length) {
      selectEpisode(0, true);
      return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });

  $("#btnBack15").addEventListener("click", () => {
    audio.currentTime = Math.max(0, audio.currentTime - 15);
  });

  $("#btnFwd15").addEventListener("click", () => {
    if (isFinite(audio.duration)) {
      audio.currentTime = Math.min(audio.duration, audio.currentTime + 15);
    }
  });

  $("#btnSpeed").addEventListener("click", () => {
    state.playbackRateIdx = (state.playbackRateIdx + 1) % RATES.length;
    const rate = RATES[state.playbackRateIdx];
    audio.playbackRate = rate;
    $("#btnSpeed").textContent = `${rate}×`;
  });

  const copyBtn = $("#btnEpCopyLink");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const url = copyBtn.dataset.shareUrl || window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        copyBtn.textContent = "✓ Enlace copiado";
      } catch (_) {
        copyBtn.textContent = url;
      }
      setTimeout(() => {
        copyBtn.textContent = "Copiar enlace";
      }, 2200);
    });
  }

  audio.addEventListener("play", syncPlayIcons);
  audio.addEventListener("pause", syncPlayIcons);
  audio.addEventListener("ended", () => {
    syncPlayIcons();
    if (state.currentAudioIdx + 1 < state.tertulias.length) {
      selectEpisode(state.currentAudioIdx + 1, true);
    }
  });

  audio.addEventListener("loadedmetadata", () => {
    $("#timeDuration").textContent = formatTime(audio.duration);
  });

  audio.addEventListener("timeupdate", () => {
    if (isFinite(audio.duration) && audio.duration > 0) {
      seekBar.value = (audio.currentTime / audio.duration) * 100;
      $("#timeCurrent").textContent = formatTime(audio.currentTime);
    }
  });

  seekBar.addEventListener("input", () => {
    if (isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = (Number(seekBar.value) / 100) * audio.duration;
    }
  });
}

/* Videos */
function renderVideos() {
  const vids = state.config.videosYoutube || [];
  $("#videosGrid").innerHTML = vids
    .map((v) => {
      let mediaHtml = "";
      if (v.youtubeId) {
        mediaHtml = `<div class="video-embed">
             <iframe src="https://www.youtube.com/embed/${escapeHtml(v.youtubeId)}" title="${escapeHtml(v.titulo)}" allowfullscreen loading="lazy"></iframe>
           </div>`;
      } else if (v.localVideo) {
        mediaHtml = `<div class="video-embed">
             <video controls preload="metadata" ${v.poster ? `poster="${escapeHtml(v.poster)}"` : ""} style="width:100%;height:100%;object-fit:cover;background:#1A1614;">
               <source src="${escapeHtml(v.localVideo)}" type="video/mp4" />
               Tu navegador no soporta vídeo HTML5.
             </video>
           </div>`;
      } else {
        mediaHtml = `<a href="${escapeHtml(v.url)}" target="_blank" rel="noopener" class="video-channel-cover">
             <span class="yt-play-badge">▶</span>
             <span class="pill pill-accent">${escapeHtml(v.etiqueta || "YouTube")}</span>
             <strong style="font-family:var(--font-display);font-size:1.35rem;">${escapeHtml(v.titulo)}</strong>
           </a>`;
      }

      return `
      <article class="video-card">
        ${mediaHtml}
        <div class="video-body">
          <h4>${escapeHtml(v.titulo)}</h4>
          <p>${escapeHtml(v.descripcion)}</p>
          <a href="${escapeHtml(v.url)}" target="_blank" rel="noopener" class="text-link">Abrir en YouTube →</a>
        </div>
      </article>`;
    })
    .join("");
}

/* Blog */
function renderBlog() {
  const posts = state.blog || [];
  const grid = $("#blogGrid");

  if (!posts.length) {
    grid.innerHTML = `<div class="empty-state">Próximamente nuevas entradas literarias.</div>`;
    return;
  }

  grid.innerHTML = posts
    .map(
      (post, idx) => `
      <article class="blog-card">
        <div class="blog-meta">
          <span class="blog-cat">${escapeHtml(post.categoria || "Literatura")}</span>
          <span>${escapeHtml(post.fecha)} · ${escapeHtml(post.lectura || "3 min")}</span>
        </div>
        <h3>${escapeHtml(post.titulo)}</h3>
        <p>${escapeHtml(post.resumen)}</p>
        <button class="btn btn-outline btn-sm" data-article="${idx}">Leer artículo completo →</button>
      </article>`
    )
    .join("");

  grid.querySelectorAll("[data-article]").forEach((btn) => {
    btn.addEventListener("click", () => openArticleModal(Number(btn.dataset.article)));
  });

  // Hint if running locally
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    $("#localDraftsHint").innerHTML =
      ' <a href="revisar-borradores.html" class="text-link">(Revisar borradores locales →)</a>';
  }
}

/* Author */
function renderAuthor() {
  const autor = state.catalogo.autor;
  if (!autor) return;
  $("#authorName").textContent = autor.nombre;
  $("#authorTagline").textContent = autor.tagline;
  if (autor.foto) {
    $("#authorPhoto").src = autor.foto;
  }
  $("#authorBio").innerHTML = (autor.bio || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");

  const links = state.config.enlaces;
  $("#authorLinks").innerHTML = `
    <a class="btn btn-primary btn-sm" href="${escapeHtml(links.amazon)}" target="_blank" rel="noopener">Página de Autor en Amazon</a>
    <a class="btn btn-outline btn-sm" href="${escapeHtml(links.facebook)}" target="_blank" rel="noopener">Facebook</a>
    <a class="btn btn-outline btn-sm" href="${escapeHtml(links.youtubeLibros)}" target="_blank" rel="noopener">YouTube Libros</a>
    <a class="btn btn-outline btn-sm" href="${escapeHtml(links.blogAviacion)}" target="_blank" rel="noopener">Blog Gran Avutarda</a>
  `;
}

/* Reader Modal */
function openReaderById(bookId) {
  const all = [...(state.catalogo.ficcion || []), ...(state.catalogo.aviacion || [])];
  const book = all.find((b) => b.id === bookId);
  if (!book) return;

  $("#readerCategory").textContent = `Extracto gratuito · ${book.categoria}`;
  $("#readerTitle").textContent = book.titulo;
  $("#readerAmazonBtn").href = book.amazonUrl || state.config.enlaces.amazon;
  $("#readerAmazonBtn").onclick = () => trackEvent(`amazon/${book.id}`, `Amazon (lector): ${book.titulo}`);
  trackEvent(`extracto/${book.id}`, `Extracto: ${book.titulo}`);

  const paras =
    book.extracto && book.extracto.length
      ? book.extracto
      : [book.sinopsis, "Extracto completo disponible en la edición de Amazon."];

  const body = $("#readerBody");
  body.style.fontSize = `${state.readerFontSize}rem`;
  body.innerHTML = paras.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  body.scrollTop = 0;

  const modal = $("#readerModal");
  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal(modalSel) {
  const modal = $(modalSel);
  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

/* Article Modal */
function openArticleModal(idx) {
  const post = state.blog[idx];
  if (!post) return;

  $("#articleMeta").textContent = `${post.categoria || "Blog"} · ${post.fecha} · ${post.lectura || "3 min"}`;
  $("#articleTitle").textContent = post.titulo;
  $("#articleAmazonBtn").href = state.config.enlaces.amazon;
  trackEvent(`blog/${post.id || idx}`, `Blog: ${post.titulo}`);
  $("#articleBody").innerHTML = (post.contenido || [post.resumen])
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
  $("#articleBody").scrollTop = 0;

  const modal = $("#articleModal");
  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

/* Events */
function bindEvents() {
  // Mobile nav
  $("#navToggle").addEventListener("click", () => {
    const open = $("#mainNav").classList.toggle("open");
    $("#navToggle").setAttribute("aria-expanded", String(open));
  });

  // Nav shortcuts for tabs
  document.querySelectorAll("[data-nav]").forEach((a) => {
    a.addEventListener("click", () => {
      switchTab(a.dataset.nav);
      $("#mainNav").classList.remove("open");
    });
  });

  // Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Search
  $("#catalogSearch").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    state.visibleLimit = 12;
    renderCatalog();
  });

  // Show more
  $("#btnShowMore").addEventListener("click", () => {
    state.visibleLimit += 16;
    renderCatalog();
  });

  // Reader modal tools
  $("#btnCloseReader").addEventListener("click", () => closeModal("#readerModal"));
  $("#btnCloseArticle").addEventListener("click", () => closeModal("#articleModal"));

  $("#readerModal").addEventListener("click", (e) => {
    if (e.target.id === "readerModal") closeModal("#readerModal");
  });
  $("#articleModal").addEventListener("click", (e) => {
    if (e.target.id === "articleModal") closeModal("#articleModal");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal("#readerModal");
      closeModal("#articleModal");
    }
  });

  $("#btnFontInc").addEventListener("click", () => {
    state.readerFontSize = Math.min(1.4, +(state.readerFontSize + 0.08).toFixed(2));
    $("#readerBody").style.fontSize = `${state.readerFontSize}rem`;
  });

  $("#btnFontDec").addEventListener("click", () => {
    state.readerFontSize = Math.max(0.85, +(state.readerFontSize - 0.08).toFixed(2));
    $("#readerBody").style.fontSize = `${state.readerFontSize}rem`;
  });

  $("#btnReaderTheme").addEventListener("click", () => {
    $("#readerModal .modal-sheet").classList.toggle("dark-reader");
  });

  setupAudioControls();

  document.querySelectorAll("[data-pdf-track]").forEach((el) => {
    el.addEventListener("click", () => {
      trackEvent(`catalogo-pdf/${el.dataset.pdfTrack}`, "Descarga Catálogo PDF");
    });
  });
}

function switchTab(tab) {
  state.activeTab = tab;
  state.activeCategory = "Todas";
  state.visibleLimit = 12;

  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  renderCatalog();
}

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  loadAllData().catch((err) => {
    console.error("Error cargando datos:", err);
  });
});
