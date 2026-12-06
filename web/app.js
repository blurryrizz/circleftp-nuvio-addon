const form = document.querySelector("#searchForm");
const input = document.querySelector("#searchInput");
const grid = document.querySelector("#movieGrid");
const statusPanel = document.querySelector("#status");
const title = document.querySelector("#sectionTitle");
const count = document.querySelector("#resultCount");
const modal = document.querySelector("#movieModal");
const modalTitle = document.querySelector("#modalTitle");
const modalMeta = document.querySelector("#modalMeta");
const modalDescription = document.querySelector("#modalDescription");
const playerWrap = document.querySelector("#playerWrap");
const playButton = document.querySelector("#playButton");
const openStream = document.querySelector("#openStream");
const playerNote = document.querySelector("#playerNote");
let API_BASE = String(window.CIRCLE_API_BASE || "");
while (API_BASE.endsWith("/")) API_BASE = API_BASE.slice(0, -1);
const apiUrl = path => `${API_BASE}${path}`;
let activeMovie = null;
let activeStream = "";

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const showStatus = (heading, message, symbol = "⌕") => {
  statusPanel.classList.remove("hidden");
  statusPanel.innerHTML = `<div class="status-icon">${symbol}</div><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(message)}</p>`;
};

async function searchMovies(query) {
  const q = query.trim();
  if (!q) return;
  input.value = q;
  title.textContent = `Results for “${q}”`;
  count.textContent = "SEARCHING CIRCLEFTP…";
  grid.innerHTML = "";
  showStatus("Searching the library", "Contacting the CircleFTP catalog…", "◌");
  try {
    const response = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(q)}`));
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Search failed.");
    const results = payload.results || [];
    statusPanel.classList.add("hidden");
    count.textContent = `${results.length} TITLES FOUND`;
    if (!results.length) {
      showStatus("No matching movies", "Try another title or a shorter search term.", "⌕");
      return;
    }
    grid.innerHTML = results.map(movieCard).join("");
    grid.querySelectorAll(".movie-card").forEach(card => {
      const movie = results.find(item => item.id === card.dataset.id);
      card.addEventListener("click", () => openMovie(movie));
      card.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openMovie(movie); } });
    });
  } catch (error) {
    count.textContent = "CATALOG UNAVAILABLE";
    showStatus("Could not reach CircleFTP", error.message + " Check that the BDIX backend is running and its HTTPS tunnel URL is configured.", "!");
  }
}

function movieCard(movie) {
  const image = movie.image || movie.imageSm;
  const safeImage = image ? `<img loading="lazy" src="${escapeHtml(image)}" alt="" onerror="this.remove()">` : "";
  return `<article class="movie-card" data-id="${escapeHtml(movie.id)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(movie.title)}">
    <div class="movie-poster">${safeImage}<span class="poster-fallback">${escapeHtml((movie.name || movie.title || "C").slice(0,2).toUpperCase())}</span>${movie.quality ? `<span class="movie-quality">${escapeHtml(movie.quality)}</span>` : ""}</div>
    <h3 class="movie-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</h3><span class="movie-year">${escapeHtml(movie.year || "Movie")}</span>
  </article>`;
}

async function openMovie(movie) {
  activeMovie = movie;
  activeStream = "";
  modalTitle.textContent = movie.title;
  modalMeta.innerHTML = [movie.year, movie.quality, "CircleFTP"].filter(Boolean).map(value => `<span>${escapeHtml(value)}</span>`).join("");
  modalDescription.textContent = movie.description || "Available through your CircleFTP connection.";
  playerWrap.innerHTML = '<div class="player-placeholder"><span class="play-symbol">▶</span><p>Ready to load original stream</p></div>';
  openStream.classList.add("hidden");
  playButton.disabled = false;
  playButton.textContent = "▶  Play movie";
  playerNote.textContent = "Some MKV files and plain HTTP streams may not play in modern browsers. Use Open stream or a compatible external player if needed.";
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

async function playMovie() {
  if (!activeMovie) return;
  playButton.disabled = true;
  playButton.textContent = "Loading…";
  try {
    const response = await fetch(apiUrl(`/api/movie/${encodeURIComponent(activeMovie.id)}`));
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Could not load movie.");
    activeStream = payload.streamUrl;
    openStream.href = activeStream;
    openStream.classList.remove("hidden");
    playerWrap.innerHTML = "";
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = activeStream;
    playerWrap.append(video);
    video.play().catch(() => {});
    playerNote.textContent = "If playback fails, the browser may not support this MKV/codec or may block the HTTP stream. Try Open stream in a compatible player.";
  } catch (error) {
    playerNote.textContent = error.message;
    playerWrap.innerHTML = '<div class="player-placeholder"><span class="play-symbol">!</span><p>Could not load the original stream</p></div>';
  } finally {
    playButton.disabled = false;
    playButton.textContent = "↻  Retry playback";
  }
}

form.addEventListener("submit", event => { event.preventDefault(); searchMovies(input.value); });
document.querySelector("#searchFocus").addEventListener("click", () => { input.focus(); window.scrollTo({top:0,behavior:"smooth"}); });
document.querySelectorAll("[data-query]").forEach(button => button.addEventListener("click", () => searchMovies(button.dataset.query)));
document.querySelectorAll("[data-close]").forEach(element => element.addEventListener("click", closeModal));
document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });
playButton.addEventListener("click", playMovie);
function closeModal() {
  if (modal.classList.contains("hidden")) return;
  const video = playerWrap.querySelector("video");
  if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
  modal.classList.add("hidden");
  document.body.style.overflow = "";
}
