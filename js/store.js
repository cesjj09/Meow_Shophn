// Tienda pública: navegación, catálogo de ropa, "Otros producto", filtros, detalle y botón de WhatsApp.
(function () {
  const { db, configurado, esc, precio, norm, urlSegura, placeholder, enlaceWhatsApp, enlaceContacto, cargarNumeros } = window.Meow;
  const $ = (id) => document.getElementById(id);

  // Columnas públicas. El código (sku/codigo) NO está aquí: la base de datos no lo entrega a visitantes.
  // Tampoco están vendedor ni disponibilidad: son internos del administrador.
  const COLS = "id,nombre,descripcion,precio,sexo,tallas,colores,imagenes,activo,created_at,estado_producto,unidades,numero_id,producto_categorias(categoria_id)";
  const COLS_O = "id_producto2,nombre,descripcion,precio,foto,visibilidad,created_at,estado,unidades,configuracion,producto2_categoria2(categoria_id)";

  const POR_PAGINA = 20;

  // ---------- Recordar dónde estaba el visitante (máximo 1 hora, solo en este dispositivo) ----------
  const CLAVE_ESTADO = "meow_estado_v1";
  const VIDA_ESTADO = 60 * 60 * 1000;
  let guardadoListo = false; // no se guarda nada hasta terminar de restaurar (evita pisar el estado recordado)
  const estadoInicial = (() => { try { return localStorage.getItem(CLAVE_ESTADO); } catch (e) { return null; } })();
  let alCambiar = () => {};
  let temporizadorGuardado = null;

  let esAdmin = false;
  let actual = null;
  let ultimoFoco = null;

  $("anio").textContent = new Date().getFullYear();

  // ---------- Menú hamburguesa ----------
  const hamb = $("hamb"), menu = $("menu");
  function menuAbrir(abrir) {
    menu.classList.toggle("abierto", abrir);
    hamb.setAttribute("aria-expanded", String(abrir));
    hamb.setAttribute("aria-label", abrir ? "Cerrar menú" : "Abrir menú");
  }
  hamb.addEventListener("click", () => menuAbrir(!menu.classList.contains("abierto")));
  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => menuAbrir(false)));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) && !hamb.contains(e.target)) menuAbrir(false);
  });

  // Esqueleto "shimmer" mientras cargan las fotos: la clase .skel se quita al terminar de cargar
  function vigilarImagenes(raiz) {
    raiz.querySelectorAll("img.skel").forEach((img) => {
      const listo = () => img.classList.remove("skel");
      if (img.complete && img.naturalWidth) listo();
      else { img.addEventListener("load", listo, { once: true }); img.addEventListener("error", listo, { once: true }); }
    });
  }
  const tarjetasEsqueleto = (n) => Array.from({ length: n }, () => `
    <div class="card sk" aria-hidden="true"><div class="foto skeleton"></div>
      <div class="cuerpo"><span class="skeleton linea"></span><span class="skeleton linea corta"></span></div></div>`).join("");

  const fotos = (p) => (p.imagenes || []).map(urlSegura).filter(Boolean);
  const portada = (p) => fotos(p)[0] || placeholder;

  function numeroOnull(v) {
    const t = String(v).trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  // ---------- Un catálogo (ropa u objetos): chips, tarjetas y filtros al instante ----------
  function crearCatalogo(c) {
    const st = { productos: [], categorias: [], catActiva: null, sexoActivo: null, q: "", max: null, pagina: 1 };
    const nombreCat = (id) => st.categorias.find((x) => x.id === id)?.nombre || "";

    function pintarChips() {
      const box = $(c.chips);
      const usadas = new Set(st.productos.flatMap((p) => p.cats));
      const cats = st.categorias.filter((x) => usadas.has(x.id));
      const sexos = c.conSexo ? [...new Set(st.productos.map((p) => p.sexo))].sort() : [];
      box.innerHTML = "";
      const crear = (texto, activo, alClick, cuenta) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.innerHTML = esc(texto) + (cuenta !== undefined ? ` <span class="cuenta" aria-label="${cuenta} productos">${cuenta}</span>` : "");
        b.setAttribute("aria-pressed", String(activo));
        b.addEventListener("click", alClick);
        box.appendChild(b);
      };
      const cuentaDe = (id) => st.productos.filter((p) => p.cats.includes(id)).length;
      cats.forEach((x) => crear(x.nombre, st.catActiva === x.id, () => {
        st.catActiva = st.catActiva === x.id ? null : x.id; st.pagina = 1; // clic de nuevo = desactivar
        pintarChips(); pintarGrid();
      }, cuentaDe(x.id)));
      if (cats.length && sexos.length) {
        const sep = document.createElement("span");
        sep.className = "sep";
        sep.setAttribute("aria-hidden", "true");
        box.appendChild(sep);
      }
      sexos.forEach((s) => crear(s, st.sexoActivo === s, () => {
        st.sexoActivo = st.sexoActivo === s ? null : s; st.pagina = 1;
        pintarChips(); pintarGrid();
      }));
    }

    function filtrados() {
      const q = norm(st.q);
      return st.productos.filter((p) =>
        (!q || norm(p.nombre).includes(q)) &&
        (st.max === null || p.precio <= st.max) &&
        (st.catActiva === null || p.cats.includes(st.catActiva)) &&
        (st.sexoActivo === null || p.sexo === st.sexoActivo));
    }

    function pintarGrid() {
      const grid = $(c.grid), nav = $(c.pag);
      nav.hidden = true;
      if (!st.productos.length) { grid.innerHTML = `<div class="estado">${c.vacio}</div>`; return; }
      const lista = filtrados();
      if (!lista.length) { grid.innerHTML = `<div class="estado">No encontramos productos con esos filtros 🐾</div>`; return; }
      const paginas = Math.ceil(lista.length / POR_PAGINA);
      st.pagina = Math.min(Math.max(1, st.pagina), paginas);
      const visibles = lista.slice((st.pagina - 1) * POR_PAGINA, st.pagina * POR_PAGINA);
      grid.innerHTML = visibles.map((p) => `
        <a class="card" href="?${c.param}=${encodeURIComponent(p.id)}#${c.ancla}" data-id="${esc(p.id)}" aria-label="Ver ${esc(p.nombre)}">
          <div class="foto"><img class="skel" src="${esc(portada(p))}" alt="${esc(p.nombre)}" loading="lazy" decoding="async"></div>
          ${fotos(p).length > 1 ? `<span class="nfotos">${fotos(p).length} fotos</span>` : ""}
          <div class="cuerpo">
            ${esAdmin && p.sku ? `<span class="codigo-admin">${esc(p.sku)}</span>` : ""}
            <h3>${esc(p.nombre)}</h3>
            <div class="precio">${esc(precio(p.precio))}</div>
          </div>
        </a>`).join("");
      vigilarImagenes(grid);
      grid.querySelectorAll(".card").forEach((a) =>
        a.addEventListener("click", (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
          e.preventDefault();
          abrir(self, a.dataset.id, a);
        }));
      pintarPaginas(nav, paginas, lista.length);
      alCambiar();
    }

    // Paginación: 20 productos por página; las páginas se crean solas según el total filtrado
    function pintarPaginas(nav, paginas, total) {
      if (paginas <= 1) { nav.hidden = true; nav.innerHTML = ""; return; }
      const p = st.pagina;
      const nums = [...new Set([1, p - 1, p, p + 1, paginas].filter((n) => n >= 1 && n <= paginas))].sort((a, b) => a - b);
      let html = `<button type="button" class="pag-btn" data-pag="${p - 1}" ${p === 1 ? "disabled" : ""} aria-label="Página anterior">‹</button>`;
      let previo = 0;
      for (const n of nums) {
        if (n - previo > 1) html += `<span class="pag-gap" aria-hidden="true">…</span>`;
        html += `<button type="button" class="pag-btn" data-pag="${n}" ${n === p ? 'aria-current="page"' : ""} aria-label="Página ${n}">${n}</button>`;
        previo = n;
      }
      html += `<button type="button" class="pag-btn" data-pag="${p + 1}" ${p === paginas ? "disabled" : ""} aria-label="Página siguiente">›</button>`;
      html += `<span class="pag-info">${total} productos</span>`;
      nav.innerHTML = html;
      nav.hidden = false;
      nav.querySelectorAll("[data-pag]").forEach((b) => b.addEventListener("click", () => {
        st.pagina = Number(b.dataset.pag);
        pintarGrid();
        $(c.form).closest("section").scrollIntoView({ behavior: "smooth", block: "start" });
      }));
    }

    // Filtros al instante: nombre y precio máximo al escribir; categorías y sexo al tocarlos.
    $(c.nombre).addEventListener("input", () => { st.q = $(c.nombre).value; st.pagina = 1; pintarGrid(); });
    $(c.max).addEventListener("input", () => { st.max = numeroOnull($(c.max).value); st.pagina = 1; pintarGrid(); });
    $(c.form).addEventListener("submit", (e) => e.preventDefault());
    $(c.reset).addEventListener("click", () => {
      $(c.form).reset();
      st.q = ""; st.max = null; st.catActiva = null; st.sexoActivo = null; st.pagina = 1;
      pintarChips(); pintarGrid();
    });

    const self = { st, c, nombreCat, pintarChips, pintarGrid };
    return self;
  }

  const ropa = crearCatalogo({ chips: "chips", grid: "productos", pag: "pag", form: "buscador", nombre: "f-nombre", max: "f-max", reset: "btn-restablecer",
    conSexo: true, param: "p", ancla: "catalogo", vacio: "Pronto tendremos prendas nuevas 🐾" });
  const otros = crearCatalogo({ chips: "chips-o", grid: "productos-o", pag: "pag-o", form: "buscador-o", nombre: "o-nombre", max: "o-max", reset: "o-reset",
    conSexo: false, param: "o", ancla: "otros", vacio: "Pronto tendremos más productos 🐾" });

  // ---------- Detalle (compartido) ----------
  function pintarTalla(p) {
    const t = p.tallas || [];
    $("m-talla-wrap").hidden = !t.length;
    $("m-talla-txt").hidden = t.length > 1;
    $("m-talla").hidden = t.length <= 1;
    $("m-talla-txt").textContent = t[0] || "";
    $("m-talla").innerHTML = t.map((v) => `<option>${esc(v)}</option>`).join("");
  }

  function actualizarWA() {
    if (!actual) return;
    const t = actual.p.tallas || [];
    const talla = t.length > 1 ? $("m-talla").value : (t[0] || "");
    const colores = (actual.p.colores || []).join(", ");
    $("m-wa").href = enlaceWhatsApp(actual.p, talla, colores);
  }

  function abrir(cat, id, origen) {
    const p = cat.st.productos.find((x) => x.id === id);
    if (!p) return;
    actual = { cat, p };
    ultimoFoco = origen || document.activeElement;
    const lista = fotos(p);
    $("m-collage").innerHTML = (lista.length ? lista : [placeholder])
      .map((u, i) => `<img class="skel" src="${esc(u)}" alt="${esc(p.nombre)} — foto ${i + 1}" loading="${i ? "lazy" : "eager"}" decoding="async">`).join("");
    vigilarImagenes($("m-collage"));
    $("m-collage").scrollTo(0, 0);
    $("m-nombre").textContent = p.nombre;
    $("m-precio").textContent = precio(p.precio);
    $("m-desc").textContent = p.descripcion || "";
    $("m-desc").hidden = !p.descripcion;
    $("m-cats").textContent = p.cats.map(cat.nombreCat).filter(Boolean).join(", ") || "—";
    $("m-sexo-wrap").hidden = !cat.c.conSexo;
    $("m-sexo").textContent = p.sexo || "";
    $("m-codigo").hidden = !(esAdmin && p.sku);
    $("m-codigo").textContent = p.sku ? `Código: ${p.sku} (solo administrador)` : "";
    $("m-estado").textContent = p.estado_producto || "—";
    $("m-unidades").textContent = p.unidades ?? 1;
    pintarTalla(p);
    $("m-color-wrap").hidden = !(p.colores || []).length;
    $("m-colores").textContent = (p.colores || []).join(", ");
    actualizarWA();
    $("modal").classList.add("abierto");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", `?${cat.c.param}=${encodeURIComponent(p.id)}#${cat.c.ancla}`);
    $("cerrar").focus();
  }

  function cerrar() {
    if (!$("modal").classList.contains("abierto")) return;
    const ancla = actual?.cat.c.ancla || "catalogo";
    $("modal").classList.remove("abierto");
    document.body.style.overflow = "";
    actual = null;
    history.replaceState(null, "", location.pathname + "#" + ancla);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  $("cerrar").addEventListener("click", cerrar);
  $("modal").addEventListener("click", (e) => { if (e.target === $("modal")) cerrar(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  $("m-talla").addEventListener("change", actualizarWA);

  // ---------- Si el administrador tiene sesión, puede ver los códigos ----------
  async function detectarAdmin() {
    try {
      const { data } = await db.auth.getSession();
      const user = data.session?.user;
      if (!user) return;
      const { data: fila } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!fila) return;
      const [a, b] = await Promise.all([db.from("productos").select("id,sku"), db.from("producto_2").select("id_producto2,codigo")]);
      if (!a.data) return;
      esAdmin = true;
      const m1 = new Map(a.data.map((s) => [s.id, s.sku]));
      ropa.st.productos.forEach((p) => { p.sku = m1.get(p.id); });
      const m2 = new Map((b.data || []).map((s) => [s.id_producto2, s.codigo]));
      otros.st.productos.forEach((p) => { p.sku = m2.get(p.id); });
      ropa.pintarGrid(); otros.pintarGrid();
      if (actual) abrir(actual.cat, actual.p.id, ultimoFoco);
    } catch (err) { console.warn("No se pudo verificar sesión de admin", err); }
  }

  function instantanea(cat) {
    return { q: cat.st.q, max: $(cat.c.max).value, cat: cat.st.catActiva, sexo: cat.st.sexoActivo, pag: cat.st.pagina };
  }
  function guardarEstado() {
    if (!guardadoListo) return;
    try {
      localStorage.setItem(CLAVE_ESTADO, JSON.stringify({
        t: Date.now(), y: Math.round(window.scrollY), ropa: instantanea(ropa), otros: instantanea(otros),
        abierto: actual ? { c: actual.cat === ropa ? "p" : "o", id: actual.p.id } : null
      }));
    } catch (e) { /* almacenamiento bloqueado: simplemente no se recuerda */ }
  }
  function programarGuardado() {
    clearTimeout(temporizadorGuardado);
    temporizadorGuardado = setTimeout(guardarEstado, 400);
  }
  alCambiar = programarGuardado;
  window.addEventListener("scroll", programarGuardado, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") guardarEstado(); });
  window.addEventListener("pagehide", guardarEstado);

  function restaurarEstado() {
    try {
      const crudo = estadoInicial;
      if (!crudo) return false;
      const e = JSON.parse(crudo);
      if (!e || Date.now() - e.t > VIDA_ESTADO) { localStorage.removeItem(CLAVE_ESTADO); return false; } // pasó más de 1 hora
      for (const [cat, v] of [[ropa, e.ropa], [otros, e.otros]]) {
        if (!v) continue;
        cat.st.q = String(v.q || ""); $(cat.c.nombre).value = cat.st.q;
        $(cat.c.max).value = v.max || ""; cat.st.max = numeroOnull(v.max || "");
        cat.st.catActiva = cat.st.categorias.some((x) => x.id === v.cat) ? v.cat : null;
        cat.st.sexoActivo = v.sexo || null;
        cat.st.pagina = Number(v.pag) || 1;
        cat.pintarChips(); cat.pintarGrid();
      }
      if (e.abierto) abrir(e.abierto.c === "p" ? ropa : otros, e.abierto.id);
      requestAnimationFrame(() => window.scrollTo({ top: Number(e.y) || 0, behavior: "instant" }));
      return true;
    } catch (err) { return false; }
  }

  // ---------- Inicio ----------
  async function iniciar() {
    if (!configurado) {
      $("aviso").innerHTML = `<div class="aviso"><b>Falta configurar Supabase.</b> Edita <code>js/config.js</code> y pega tu clave pública.</div>`;
      return;
    }
    $("productos").innerHTML = tarjetasEsqueleto(10);
    $("productos-o").innerHTML = tarjetasEsqueleto(5);
    // Todas las lecturas salen en paralelo, una sola vez
    const [, cats, prods, cats2, prods2] = await Promise.all([
      cargarNumeros(),
      db.from("categorias").select("id,nombre").order("nombre"),
      db.from("productos").select(COLS).eq("activo", true).order("created_at", { ascending: false }),
      db.from("categoria2").select("id,nombre").order("nombre"),
      db.from("producto_2").select(COLS_O).eq("visibilidad", true).order("created_at", { ascending: false })
    ]);
    $("contacto-wa").href = enlaceContacto();
    if (cats.error || prods.error) {
      console.error(cats.error || prods.error);
      $("productos").innerHTML = `<div class="estado">No se pudo cargar el catálogo. Intenta más tarde.</div>`;
    } else {
      ropa.st.categorias = cats.data;
      ropa.st.productos = prods.data.map((p) => ({
        ...p, tipo: "ropa", precio: Number(p.precio), cats: (p.producto_categorias || []).map((x) => x.categoria_id)
      }));
      ropa.pintarChips(); ropa.pintarGrid();
    }
    if (cats2.error || prods2.error) {
      console.error(cats2.error || prods2.error);
      $("productos-o").innerHTML = `<div class="estado">No se pudo cargar esta sección. Intenta más tarde.</div>`;
    } else {
      otros.st.categorias = cats2.data;
      // Se normaliza a la misma forma que la ropa para compartir tarjetas, detalle y WhatsApp
      otros.st.productos = prods2.data.map((p) => ({
        id: p.id_producto2, tipo: "obj", nombre: p.nombre, descripcion: p.descripcion, precio: Number(p.precio),
        imagenes: p.foto, estado_producto: p.estado, unidades: p.unidades, numero_id: p.configuracion,
        sexo: null, tallas: [], colores: [], created_at: p.created_at,
        cats: (p.producto2_categoria2 || []).map((x) => x.categoria_id)
      }));
      otros.pintarChips(); otros.pintarGrid();
    }

    // Enlace directo desde WhatsApp: ?p=<id> (ropa) o ?o=<id> (otros producto). Si no hay enlace directo ni ancla, vuelve a donde estaba (≤ 1 hora).
    const q = new URLSearchParams(location.search);
    if (q.get("p")) abrir(ropa, q.get("p"));
    else if (q.get("o")) abrir(otros, q.get("o"));
    else {
      const tipoNav = performance.getEntriesByType("navigation")[0]?.type;
      if (!location.hash || tipoNav === "reload" || tipoNav === "back_forward") restaurarEstado();
    }
    guardadoListo = true;
    detectarAdmin();
  }
  iniciar();
})();
