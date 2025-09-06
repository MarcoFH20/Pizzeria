/* =========================================================
   Pizzería - app.js (LOCAL / SUPABASE toggle + UX robusto)
   Requisitos en index.html (antes de este archivo):
   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
   ========================================================= */

/* ============================
   0) TOGGLE DE MODO DE ASSETS
   ============================
   - "LOCAL": usa /img desde su proyecto. (Útil si su red bloquea *.supabase.co)
   - "SUPABASE_STORAGE": usa URLs públicas del bucket Storage.
*/
const ASSET_MODE = "LOCAL"; // <-- Cambie a "SUPABASE_STORAGE" cuando su red permita supabase.co

// Rutas de imágenes dentro del proyecto local
const LOCAL_ASSETS = {
  promo: "img/Maspizza.png",
  entradas: "img/Menu.jpg",
  pizzas: "img/pizza.jpg",
  cocteleria: "img/pizzaas.jpg",
  cervezas: "img/pizzaas.jpg",
  fallbackPizza: "img/pizza.jpg"
};

// Datos del Storage (solo se usan si ASSET_MODE = "SUPABASE_STORAGE")
const STORAGE = {
  bucket: "Pizzeria",           // nombre exacto del bucket
  paths: {
    promo: "img/Maspizza.png",
    entradas: "img/Menu.jpg",
    pizzas: "img/pizza.jpg",
    cocteleria: "img/pizzaas.jpg",
    cervezas: "img/pizzaas.jpg",
    fallbackPizza: "img/pizza.jpg"
  }
};

/* ======================================
   1) CONFIGURACIÓN SUPABASE (frontend)
   ====================================== */
const SUPABASE_URL = "https://hsafnymormhwvplykla.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzYWZueW9ybXJod3ZwbHlsa2xhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTcxNzMwNTIsImV4cCI6MjA3Mjc0OTA1Mn0.DfXfdC4L7zltsEoDko_n1ZdsTjJA1r1Ezg-8Q1gILac";
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/* ===========================================
   2) HELPERS: obtener URL de imagen según modo
   =========================================== */
function getStoragePublicUrl(path) {
  const { data } = supabase.storage.from(STORAGE.bucket).getPublicUrl(path);
  return data.publicUrl;
}

function getImg(keyOrPath) {
  // keyOrPath puede ser una clave conocida (promo, entradas, ...) o una ruta relativa ("img/pizza.jpg")
  if (ASSET_MODE === "SUPABASE_STORAGE") {
    const path = STORAGE.paths[keyOrPath] || keyOrPath; // permite pasar "img/..." directo
    return getStoragePublicUrl(path);
  }
  // LOCAL
  return LOCAL_ASSETS[keyOrPath] || keyOrPath;
}

// Fallback genérico para tarjetas y modal
const FALLBACK_IMG = getImg("fallbackPizza");

/* ============================
   3) ESTADO / SELECTORES / UX
   ============================ */
let pizzasCache = [];
const $   = (sel) => document.querySelector(sel);
const $id = (id)  => document.getElementById(id);

// Debounce para el buscador
function debounce(fn, ms = 200) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/* ============================
   4) RENDER UI
   ============================ */
function renderPizzas(list) {
  const cont = $id('pizzas-list');
  if (!cont) return;

  cont.innerHTML = '';
  if (!list || !list.length) {
    cont.innerHTML = `<p style="opacity:.85">No hay resultados.</p>`;
    return;
  }

  list.forEach(p => {
    const card = document.createElement('div');
    card.className = 'pizza-card';
    card.innerHTML = `
      <img src="${p.imagen || FALLBACK_IMG}" alt="${p.nombre}">
      <div class="info">
        <span class="name">${p.nombre}</span>
        <span class="price">Q${Number(p.precio || 0).toFixed(2)}</span>
      </div>
    `;
    // Fallback si la URL falla (404/DNS/etc)
    const img = card.querySelector('img');
    img.onerror = () => { img.src = FALLBACK_IMG; };

    card.addEventListener('click', () => openModal(p));
    cont.appendChild(card);
  });
}

function openModal(pizza) {
  const modal = $id('modal');
  if (!modal) return;

  $id('modal-title').textContent = pizza.nombre;
  $id('modal-img').src = pizza.imagen || FALLBACK_IMG;
  $id('modal-price').textContent = `Precio: Q${Number(pizza.precio || 0).toFixed(2)}`;

  const ing = Array.isArray(pizza.ingredientes) ? pizza.ingredientes : [];
  $id('modal-ingredients').innerHTML = ing.length
    ? ing.map(i => `<li>${i}</li>`).join('')
    : '<li>Sin ingredientes registrados.</li>';

  // Fallback seguro
  const mimg = $id('modal-img');
  mimg.onerror = () => { mimg.src = FALLBACK_IMG; };

  modal.style.display = 'flex';
}

function closeModal() {
  const modal = $id('modal');
  if (modal) modal.style.display = 'none';
}

/* ============================
   5) DATA
   ============================ */
async function cargarPizzas() {
  try {
    const { data, error } = await supabase
      .from('pizzas')
      .select('id,nombre,precio,imagen,ingredientes')
      .order('nombre', { ascending: true });

    if (error) throw error;

    // Si vienen imágenes NULL de la DB, usamos fallback
    pizzasCache = (data || []).map(p => ({
      ...p,
      imagen: p.imagen || FALLBACK_IMG
    }));

    renderPizzas(pizzasCache);
  } catch (e) {
    console.error('❌ Error cargando pizzas desde Supabase:', e?.message || e);
    // Fallback local de muestra para que la UI no quede vacía
    pizzasCache = [
      { id: '1', nombre: 'Margarita',  precio: 55, imagen: getImg("pizzas"),     ingredientes: ['Mozzarella','Tomate','Albahaca'] },
      { id: '2', nombre: 'Pepperoni',  precio: 60, imagen: getImg("pizzas"),     ingredientes: ['Mozzarella','Pepperoni'] },
      { id: '3', nombre: 'Hawaiana',   precio: 62, imagen: getImg("pizzas"),     ingredientes: ['Jamón','Piña','Mozzarella'] },
      { id: '4', nombre: 'Suprema',    precio: 68, imagen: getImg("pizzas"),     ingredientes: ['Pepperoni','Pimientos','Cebolla','Champiñón'] },
    ];
    renderPizzas(pizzasCache);
  }
}

/* ============================
   6) TEST CONEXIÓN (opcional)
   ============================ */
async function testConexion() {
  try {
    const { data, error } = await supabase.from('pizzas').select('id,nombre').limit(3);
    if (error) throw error;
    console.log('✅ Conexión OK. Ejemplos:', data);
  } catch (err) {
    console.warn('⚠️ Test conexión falló:', err?.message || err);
  }
}

/* ============================
   7) INIT / EVENTOS
   ============================ */
window.addEventListener('DOMContentLoaded', () => {
  // 7.1 Asignar imágenes del banner/tiles según el modo
  const promoImg = document.querySelector('.promo img');
  const imgEntr  = document.querySelector('#entradas img');
  const imgPizz  = document.querySelector('#pizzas-menu img');
  const imgCoct  = document.querySelector('#cocteleria img');
  const imgCerv  = document.querySelector('#cervezas img');

  if (promoImg) { promoImg.src = getImg("promo"); promoImg.onerror = () => promoImg.src = LOCAL_ASSETS.promo; }
  if (imgEntr)  { imgEntr.src  = getImg("entradas"); imgEntr.onerror  = () => imgEntr.src  = LOCAL_ASSETS.entradas; }
  if (imgPizz)  { imgPizz.src  = getImg("pizzas");   imgPizz.onerror  = () => imgPizz.src  = LOCAL_ASSETS.pizzas; }
  if (imgCoct)  { imgCoct.src  = getImg("cocteleria"); imgCoct.onerror = () => imgCoct.src = LOCAL_ASSETS.cocteleria; }
  if (imgCerv)  { imgCerv.src  = getImg("cervezas"); imgCerv.onerror  = () => imgCerv.src  = LOCAL_ASSETS.cervezas; }

  // 7.2 Tile "Pizzas" → scroll a la sección
  const tilePizzas = $id('pizzas-menu');
  if (tilePizzas) {
    tilePizzas.addEventListener('click', () => {
      const sec = document.querySelector('.pizzas-section');
      if (sec) sec.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // 7.3 Modal: cerrar con botón, click fuera y tecla ESC
  const closeBtn = document.querySelector('.close');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  window.addEventListener('click', (e) => { if (e.target === $id('modal')) closeModal(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // 7.4 Buscador (con debounce)
  const buscador = $id('buscador');
  if (buscador) {
    const onType = debounce((q) => {
      q = q.toLowerCase().trim();
      const filtradas = pizzasCache.filter(p =>
        p.nombre.toLowerCase().includes(q) ||
        (Array.isArray(p.ingredientes) && p.ingredientes.join(' ').toLowerCase().includes(q))
      );
      renderPizzas(filtradas);
    }, 180);
    buscador.addEventListener('input', (e) => onType(e.target.value));
  }

  // 7.5 Cargar datos
  testConexion();
  cargarPizzas();
});
