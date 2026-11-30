// Tienda pública: navegación, catálogo de ropa, "Otros producto", filtros, detalle y botón de WhatsApp.
(function () {
  const { db, configurado, esc, precio, norm, urlSegura, placeholder, enlaceWhatsApp, enlaceContacto, cargarNumeros } = window.Meow;
  const $ = (id) => document.getElementById(id);

  // Columnas públicas. El código (sku/codigo) NO está aquí: la base de datos no lo entrega a visitantes.
  // Tampoco están vendedor ni disponibilidad: son internos del administrador.
  const COLS = "id,nombre,descripcion,precio,sexo,tallas,colores,imagenes,activo,created_at,estado_producto,unidades,numero_id,producto_categorias(categoria_id)";
  const COLS_O = "id_producto2,nombre,descripcion,precio,foto,visibilidad,created_at,estado,unidades,configuracion,producto2_categoria2(categoria_id)";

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
    const st = { productos: [], categorias: [], catActiva: null, sexoActivo: null, q: "", max: null };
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
        st.catActiva = st.catActiva === x.id ? null : x.id; // clic de nuevo = desactivar
        pintarChips(); pintarGrid();
      }, cuentaDe(x.id)));
      if (cats.length && sexos.length) {
        const sep = document.createElement("span");
        sep.className = "sep";
        sep.setAttribute("aria-hidden", "true");
        box.appendChild(sep);
      }
      sexos.forEach((s) => crear(s, st.sexoActivo === s, () => {
        st.sexoActivo = st.sexoActivo === s ? null : s;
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
      const grid = $(c.grid);
      if (!st.productos.length) { grid.innerHTML = `<div class="estado">${c.vacio}</div>`; return; }
      const lista = filtrados();
      if (!lista.length) { grid.innerHTML = `<div class="estado">No encontramos productos con esos filtros 🐾</div>`; return; }
      grid.innerHTML = lista.map((p) => `
        <a class="card" href="?${c.param}=${encodeURIComponent(p.id)}#${c.ancla}" data-id="${esc(p.id)}" aria-label="Ver ${esc(p.nombre)}">
          <div class="foto"><img src="${esc(portada(p))}" alt="${esc(p.nombre)}" loading="lazy"></div>
          ${fotos(p).length > 1 ? `<span class="nfotos">${fotos(p).length} fotos</span>` : ""}
          <div class="cuerpo">
            ${esAdmin && p.sku ? `<span class="codigo-admin">${esc(p.sku)}</span>` : ""}
            <h3>${esc(p.nombre)}</h3>
            <div class="precio">${esc(precio(p.precio))}</div>
          </div>
        </a>`).join("");
      grid.querySelectorAll(".card").forEach((a) =>
        a.addEventListener("click", (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
          e.preventDefault();
          abrir(self, a.dataset.id, a);
        }));
    }

    // Filtros al instante: nombre y precio máximo al escribir; categorías y sexo al tocarlos.
    $(c.nombre).addEventListener("input", () => { st.q = $(c.nombre).value; pintarGrid(); });
    $(c.max).addEventListener("input", () => { st.max = numeroOnull($(c.max).value); pintarGrid(); });
    $(c.form).addEventListener("submit", (e) => e.preventDefault());
    $(c.reset).addEventListener("click", () => {
      $(c.form).reset();
      st.q = ""; st.max = null; st.catActiva = null; st.sexoActivo = null;
      pintarChips(); pintarGrid();
    });

    const self = { st, c, nombreCat, pintarChips, pintarGrid };
    return self;
  }

  const ropa = crearCatalogo({ chips: "chips", grid: "productos", form: "buscador", nombre: "f-nombre", max: "f-max", reset: "btn-restablecer",
    conSexo: true, param: "p", ancla: "catalogo", vacio: "Pronto tendremos prendas nuevas 🐾" });
  const otros = crearCatalogo({ chips: "chips-o", grid: "productos-o", form: "buscador-o", nombre: "o-nombre", max: "o-max", reset: "o-reset",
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
      .map((u, i) => `<img src="${esc(u)}" alt="${esc(p.nombre)} — foto ${i + 1}" loading="${i ? "lazy" : "eager"}">`).join("");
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

  // ---------- Inicio ----------
  async function iniciar() {
    if (!configurado) {
      $("aviso").innerHTML = `<div class="aviso"><b>Falta configurar Supabase.</b> Edita <code>js/config.js</code> y pega tu clave pública.</div>`;
      return;
    }
    $("productos").innerHTML = `<div class="estado">Cargando catálogo…</div>`;
    $("productos-o").innerHTML = `<div class="estado">Cargando…</div>`;
    await cargarNumeros();
    $("contacto-wa").href = enlaceContacto();

    const [cats, prods, cats2, prods2] = await Promise.all([
      db.from("categorias").select("id,nombre").order("nombre"),
      db.from("productos").select(COLS).eq("activo", true).order("created_at", { ascending: false }),
      db.from("categoria2").select("id,nombre").order("nombre"),
      db.from("producto_2").select(COLS_O).eq("visibilidad", true).order("created_at", { ascending: false })
    ]);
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

    // Enlace directo desde WhatsApp: ?p=<id> (ropa) o ?o=<id> (otros producto)
    const q = new URLSearchParams(location.search);
    if (q.get("p")) abrir(ropa, q.get("p"));
    else if (q.get("o")) abrir(otros, q.get("o"));
    detectarAdmin();
  }
  iniciar();
})();
