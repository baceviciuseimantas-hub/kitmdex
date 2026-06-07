const API_BASE = "https://pokeapi.co/api/v2";
const LIMIT = 200;
const PAGE_SIZE = 30;

const grid = document.getElementById("grid");
const statusEl = document.getElementById("status");
const searchInput = document.getElementById("searchInput");
const typeFilter = document.getElementById("typeFilter");
const paginationEl = document.getElementById("pagination");
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modalBody");

// Būsena
const state = {
    allPokemon: [],
    filteredPokemon: [],
    page: 1,
};

const typeClassByName = new Map([
    ["fire", "fire"],
    ["water", "water"],
    ["grass", "grass"],
    ["electric", "electric"],
    ["psychic", "psychic"],
    ["ice", "ice"],
    ["dragon", "dragon"],
    ["dark", "dark"],
    ["fairy", "fairy"],
]);

function titleCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatId(id) {
    return `#${String(id).padStart(3, "0")}`;
}

function getArtwork(pokemon) {
    return pokemon.sprites?.other?.["official-artwork"]?.front_default || pokemon.sprites?.front_default || "";
}

function showSkeletons() {
    let html = "";
    for (let i = 0; i < 12; i += 1) {
        html += `
        <article class="card skeleton">
            <div class="card-top">
                <div class="skeleton-line" style="width: 40%"></div>
                <div class="skeleton-line" style="width: 25%"></div>
            </div>
            <div class="skeleton-circle"></div>
            <div class="skeleton-line" style="width: 60%"></div>
            <div class="skeleton-line" style="width: 45%"></div>
        </article>
    `;
    }

    grid.innerHTML = html;
    paginationEl.innerHTML = "";
}

// Puslapiai
function getTotalPages() {
    return Math.max(1, Math.ceil(state.filteredPokemon.length / PAGE_SIZE));
}

function renderCards(items) {
    if (!items.length) {
        grid.innerHTML = "";
        paginationEl.innerHTML = "";
        statusEl.textContent = "Nė vienas pokemonas neatitinka jūsų filtrų.";
        return;
    }

    const totalPages = getTotalPages();
    statusEl.textContent = totalPages > 1
        ? `Įkelta ${state.filteredPokemon.length} pokemonų. Puslapis ${state.page} iš ${totalPages}.`
        : `Įkelta ${state.filteredPokemon.length} pokemonų.`;

    grid.innerHTML = items.map((pokemon) => {
        const types = pokemon.types.map((entry) => entry.type.name);

        return `
      <article class="card" data-id="${pokemon.id}">
        <div class="card-top">
          <span class="card-name">${pokemon.name}</span>
          <span class="card-id">${formatId(pokemon.id)}</span>
        </div>
        <img class="card-img" src="${getArtwork(pokemon)}" alt="${pokemon.name}" loading="lazy" />
        <div class="badges">
          ${types.map((type) => `<span class="badge" data-type="${typeClassByName.get(type) || ""}">${type}</span>`).join("")}
        </div>
      </article>
    `;
    }).join("");
}

function renderPagination() {
    const totalPages = getTotalPages();

    if (state.filteredPokemon.length <= PAGE_SIZE) {
        paginationEl.innerHTML = "";
        return;
    }

    paginationEl.innerHTML = `
    <button class="page-button" data-page="prev" ${state.page === 1 ? "disabled" : ""}>Ankstesnis</button>
    <span class="page-label">${state.page} / ${totalPages}</span>
    <button class="page-button" data-page="next" ${state.page === totalPages ? "disabled" : ""}>Kitas</button>
  `;
}

function renderPage() {
    const start = (state.page - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;

    renderCards(state.filteredPokemon.slice(start, end));
    renderPagination();
}

function fillTypeFilter() {
    const types = new Set();

    for (const pokemon of state.allPokemon) {
        for (const type of pokemon.types) {
            types.add(type.type.name);
        }
    }

    let options = "";
    for (const type of Array.from(types).sort()) {
        options += `<option value="${type}">${titleCase(type)}</option>`;
    }

    typeFilter.innerHTML = `<option value="">Visi tipai</option>${options}`;
}

// Sąrašas
function applyFilters() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedType = typeFilter.value;

    state.filteredPokemon = state.allPokemon.filter((pokemon) => {
        const nameMatches = pokemon.name.includes(query);
        const typeMatches = !selectedType || pokemon.types.some((entry) => entry.type.name === selectedType);
        return nameMatches && typeMatches;
    });

    state.page = 1;
    renderPage();
}

// Duomenys
async function loadPokemon() {
    showSkeletons();
    statusEl.textContent = "Kraunami pokemonai...";

    const response = await fetch(`${API_BASE}/pokemon?limit=${LIMIT}`);
    if (!response.ok) {
        throw new Error("Nepavyko įkelti pokemonų sąrašo.");
    }

    const data = await response.json();

    const details = await Promise.all(
        data.results.map((item) => fetch(item.url).then((res) => res.json()))
    );

    state.allPokemon = details.sort((left, right) => left.id - right.id);
    state.filteredPokemon = state.allPokemon;
    state.page = 1;

    fillTypeFilter();
    renderPage();
}

// Modalas
async function openPokemonModal(pokemon) {
    modalBody.innerHTML = `<div class="panel" style="text-align:center">Kraunama informacija...</div>`;
    modal.setAttribute("aria-hidden", "false");

    let evolution = [];

    try {
        const speciesResponse = await fetch(pokemon.species.url);
        const species = await speciesResponse.json();

        if (species.evolution_chain?.url) {
            const evolutionResponse = await fetch(species.evolution_chain.url);
            const evolutionData = await evolutionResponse.json();

            let node = evolutionData.chain;
            while (node) {
                evolution.push(node.species.name);
                node = node.evolves_to?.[0];
            }
        }
    } catch (error) {
        evolution = [];
    }

    const stats = pokemon.stats.map((stat) => {
        const value = stat.base_stat;
        return `
      <div class="stat">
        <span>${stat.stat.name.replaceAll("-", " ")}</span>
        <span>${value}</span>
      </div>
      <div class="stat-bar"><span style="width: ${Math.min(100, value)}%"></span></div>
    `;
    }).join("");

    const abilities = pokemon.abilities
        .map((ability) => ability.ability.name.replaceAll("-", " "))
        .join(", ");

    modalBody.innerHTML = `
    <div class="modal-header">
      <img src="${getArtwork(pokemon)}" alt="${pokemon.name}" />
      <div>
        <h2 id="modalTitle" class="modal-title">${pokemon.name}</h2>
        <div class="modal-meta">
          ${pokemon.types.map((type) => `<span class="badge" data-type="${typeClassByName.get(type.type.name) || ""}">${type.type.name}</span>`).join("")}
        </div>
        <p class="card-id" style="margin-top:10px">${formatId(pokemon.id)}</p>
      </div>
    </div>

    <div class="modal-grid">
      <div class="panel">
        <h3>Statistika</h3>
        ${stats}
      </div>

      <div class="panel">
        <h3>Profilis</h3>
        <div class="list">
          <span>Ūgis: ${pokemon.height / 10} m</span>
          <span>Svoris: ${pokemon.weight / 10} kg</span>
          <span>Gebėjimai: ${abilities || "Nežinoma"}</span>
        </div>
      </div>

      <div class="panel">
        <h3>Evoliucija</h3>
        <div class="evolution-row">
          ${evolution.length ? evolution.map((name) => `<span class="evolution-chip">${name}</span>`).join("") : "Nėra evoliucijos duomenų"}
        </div>
      </div>
    </div>
  `;
}

// Kortelės
function handleGridClick(event) {
    const card = event.target.closest(".card");
    if (!card || card.classList.contains("skeleton")) {
        return;
    }

    const pokemon = state.allPokemon.find((entry) => entry.id === Number(card.dataset.id));
    if (pokemon) {
        openPokemonModal(pokemon);
    }
}

// Uždarom
function closeModal() {
    modal.setAttribute("aria-hidden", "true");
}

// Įvykiai
function bindEvents() {
    searchInput.addEventListener("input", applyFilters);
    typeFilter.addEventListener("change", applyFilters);

    paginationEl.addEventListener("click", (event) => {
        const button = event.target.closest(".page-button");
        if (!button || button.disabled) {
            return;
        }

        const totalPages = getTotalPages();
        if (button.dataset.page === "prev" && state.page > 1) {
            state.page -= 1;
        }

        if (button.dataset.page === "next" && state.page < totalPages) {
            state.page += 1;
        }

        renderPage();
    });

    grid.addEventListener("click", handleGridClick);
    modal.addEventListener("click", (event) => {
        if (event.target.dataset.close === "true") {
            closeModal();
        }
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeModal();
        }
    });
}

// Startas
async function init() {
    bindEvents();

    try {
        await loadPokemon();
    } catch (error) {
        statusEl.textContent = "Nepavyko įkelti PokeAPI duomenų.";
        grid.innerHTML = "";
    }
}

init();
