// Si abrimos el frontend en local (Live Server o archivo local), se conecta a http://localhost:3000
// Si está desplegado en internet, se conecta al backend en Render:
const API_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:"
    ? "http://localhost:3000"
    : "https://proyecto-bd-domt.onrender.com";

// Utilidad para escapar texto antes de insertarlo en innerHTML
function escapeHTML(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Elementos del DOM para Productos
const listaProductos = document.getElementById("listaProductos");
const formulario = document.getElementById("formularioProducto");
const productoId = document.getElementById("productoId");
const imagenUrlActualInput = document.getElementById("imagenUrlActual");
const nombreInput = document.getElementById("nombre");
const precioInput = document.getElementById("precio");
const stockInput = document.getElementById("stock");
const imagenArchivoInput = document.getElementById("imagenArchivo");
const contenedorVistaPrevia = document.getElementById("contenedorVistaPrevia");
const vistaPreviaImagen = document.getElementById("vistaPreviaImagen");
const textoVistaPrevia = document.getElementById("textoVistaPrevia");
const btnGuardar = document.getElementById("btnGuardar");
const btnCancelar = document.getElementById("btnCancelar");
const tituloFormulario = document.getElementById("tituloFormulario");
const formContacto = document.getElementById("formularioContacto");

// Guardamos los productos en memoria para cargarlos fácilmente al editar
let productosMemoria = [];

// Imagen SVG por defecto cuando un producto aún no tiene imagen subida a Cloudinary
const IMAGEN_POR_DEFECTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1e3a8a"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg)"/> 
      <rect x="135" y="70" width="130" height="90" rx="10" fill="none" stroke="#60a5fa" stroke-width="4"/>
      <line x1="175" y1="180" x2="225" y2="180" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>
      <line x1="200" y1="160" x2="200" y2="180" stroke="#60a5fa" stroke-width="4"/>
      <text x="200" y="220" font-family="Arial, sans-serif" font-size="15" fill="#93c5fd" text-anchor="middle">
        MiTienda Tech — Sin imagen
      </text>
    </svg>
  `);

// Convierte un archivo seleccionado en <input type="file"> a cadena Base64
function convertirArchivoABase64(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = (error) => reject(error);
    lector.readAsDataURL(archivo);
  });
}

// Mostrar vista previa inmediata cuando el usuario escoge una imagen de su computador
if (imagenArchivoInput) {
  imagenArchivoInput.addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    try {
      const base64 = await convertirArchivoABase64(archivo);
      if (vistaPreviaImagen) vistaPreviaImagen.src = base64;
      if (textoVistaPrevia) textoVistaPrevia.textContent = `Nueva imagen: ${archivo.name}`;
      if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = "flex";
    } catch (error) {
      console.error("Error al leer la imagen:", error);
    }
  });
}

// 1. Función para consultar los productos y mostrarlos en el DOM (READ)
async function cargarProductos() {
  if (!listaProductos) return;

  try {
    const respuesta = await fetch(`${API_URL}/productos`);
    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(datos.mensaje || "Error al obtener productos");
    }

    productosMemoria = Array.isArray(datos) ? datos : [];
    listaProductos.innerHTML = "";

    if (productosMemoria.length === 0) {
      listaProductos.innerHTML = "<p style='color: #64748b;'>No hay productos registrados.</p>";
      return;
    }

    productosMemoria.forEach((producto) => {
      const elemento = document.createElement("div");
      elemento.classList.add("producto");

      const urlFoto = producto.imagen_url ? escapeHTML(producto.imagen_url) : IMAGEN_POR_DEFECTO;
      const idSeguro = encodeURIComponent(String(producto.id));

      elemento.innerHTML = `
        <div class="producto-imagen-box">
          <img src="${urlFoto}" alt="${escapeHTML(producto.nombre)}" class="producto-img" />
        </div>
        <div class="producto-cuerpo">
          <div>
            <h3>${escapeHTML(producto.nombre)}</h3>
            <p class="producto-precio">Precio: $${escapeHTML(producto.precio)}</p>
            <p>Stock: ${escapeHTML(producto.stock)} unidades</p>
          </div>
          <div class="acciones">
            <button class="btn-editar" onclick="cargarEnFormulario('${idSeguro}')">Editar</button>
            <button class="btn-eliminar" onclick="eliminarProducto('${idSeguro}')">Eliminar</button>
          </div>
        </div>
      `;

      listaProductos.appendChild(elemento);
    });
  } catch (error) {
    console.error("Error al cargar productos:", error);
    listaProductos.innerHTML =
      "<p style='color: #dc2626;'>Error al cargar los productos desde el servidor.</p>";
  }
}

// 2. Cargar datos del producto en el formulario para editar (UPDATE - Paso 1)
function cargarEnFormulario(idCodificado) {
  const id = decodeURIComponent(String(idCodificado));
  const producto = productosMemoria.find((p) => String(p.id) === id);
  if (!producto) return;

  if (productoId) productoId.value = producto.id;
  if (nombreInput) nombreInput.value = producto.nombre ?? "";
  if (precioInput) precioInput.value = producto.precio ?? "";
  if (stockInput) stockInput.value = producto.stock ?? "";
  if (imagenUrlActualInput) imagenUrlActualInput.value = producto.imagen_url || "";
  if (imagenArchivoInput) imagenArchivoInput.value = "";

  if (producto.imagen_url && contenedorVistaPrevia && vistaPreviaImagen && textoVistaPrevia) {
    vistaPreviaImagen.src = producto.imagen_url;
    textoVistaPrevia.textContent = "Imagen actual en Cloudinary (elige otra si deseas cambiarla)";
    contenedorVistaPrevia.style.display = "flex";
  } else if (contenedorVistaPrevia) {
    contenedorVistaPrevia.style.display = "none";
  }

  if (tituloFormulario) tituloFormulario.textContent = "Editar Producto";
  if (btnGuardar) btnGuardar.textContent = "Actualizar Producto";
  if (btnCancelar) btnCancelar.style.display = "block";
  if (nombreInput) nombreInput.focus();
}

// Cancelar edición y restaurar formulario
function cancelarEdicion() {
  if (!formulario) return;
  formulario.reset();
  if (productoId) productoId.value = "";
  if (imagenUrlActualInput) imagenUrlActualInput.value = "";
  if (contenedorVistaPrevia) contenedorVistaPrevia.style.display = "none";
  if (tituloFormulario) tituloFormulario.textContent = "Registrar Producto";
  if (btnGuardar) btnGuardar.textContent = "Guardar Producto";
  if (btnCancelar) btnCancelar.style.display = "none";
}

if (btnCancelar) {
  btnCancelar.addEventListener("click", cancelarEdicion);
}

// 3. Guardar o Actualizar producto (subiendo la imagen a Cloudinary si se seleccionó una)
if (formulario) {
  formulario.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = productoId ? productoId.value : "";
    const nombre = nombreInput ? nombreInput.value.trim() : "";
    const precio = precioInput ? precioInput.value : "";
    const stock = stockInput ? stockInput.value : "";
    const imagen_url = imagenUrlActualInput ? imagenUrlActualInput.value || null : null;
    const archivoSeleccionado = imagenArchivoInput?.files?.[0];

    const textoOriginalBoton = btnGuardar ? btnGuardar.textContent : "Guardar Producto";

    try {
      if (btnGuardar) {
        btnGuardar.disabled = true;
        btnGuardar.textContent = archivoSeleccionado
          ? "Subiendo imagen a Cloudinary..."
          : "Guardando...";
      }

      let imagenBase64 = null;
      if (archivoSeleccionado) {
        imagenBase64 = await convertirArchivoABase64(archivoSeleccionado);
      }

      const respuesta = await fetch(
        id ? `${API_URL}/productos/${encodeURIComponent(id)}` : `${API_URL}/productos`,
        {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre,
            precio,
            stock,
            imagen_url,
            imagenBase64,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        alert("Aviso: " + (datos.mensaje || "No se pudo guardar el producto."));
        return;
      }

      cancelarEdicion();
      await cargarProductos();
    } catch (error) {
      console.error("Error al guardar el producto:", error);
      alert("Error de conexión con el servidor.");
    } finally {
      if (btnGuardar) {
        btnGuardar.disabled = false;
        btnGuardar.textContent = textoOriginalBoton;
      }
    }
  });
}

// 4. Eliminar un producto (DELETE)
async function eliminarProducto(idCodificado) {
  const id = decodeURIComponent(String(idCodificado));
  const confirmar = confirm("¿Deseas eliminar este producto de la base de datos?");
  if (!confirmar) return;

  try {
    const respuesta = await fetch(`${API_URL}/productos/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      alert("Aviso: " + (datos.mensaje || "No se pudo eliminar el producto."));
      return;
    }

    if (productoId && String(productoId.value) === id) {
      cancelarEdicion();
    }

    await cargarProductos();
  } catch (error) {
    console.error("Error al eliminar producto:", error);
    alert("Error de conexión al eliminar el producto.");
  }
}

const listaMensajes = document.getElementById("listaMensajes");
const btnRecargarMensajes = document.getElementById("btnRecargarMensajes");

// 5. Formulario de contacto (POST /contacto)
if (formContacto) {
  formContacto.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nombre = document.getElementById("contactoNombre")?.value.trim() || "";
    const email = document.getElementById("contactoEmail")?.value.trim() || "";
    const asunto = document.getElementById("contactoAsunto")?.value.trim() || "";
    const mensaje = document.getElementById("contactoMensaje")?.value.trim() || "";
    const botonSubmit = formContacto.querySelector("button[type='submit']");

    try {
      if (botonSubmit) {
        botonSubmit.disabled = true;
        botonSubmit.textContent = "Enviando...";
      }

      const respuesta = await fetch(`${API_URL}/contacto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, email, asunto, mensaje }),
      });

      const datos = await respuesta.json();

      if (respuesta.ok) {
        alert(datos.mensaje || "¡Mensaje de contacto enviado con éxito!");
        formContacto.reset();
        await cargarMensajes();
      } else {
        alert("Error al enviar mensaje: " + (datos.mensaje || "Ocurrió un problema"));
      }
    } catch (error) {
      console.error("Error al enviar mensaje de contacto:", error);
      alert("No se pudo conectar con el servidor. Verifica que el backend esté encendido.");
    } finally {
      if (botonSubmit) {
        botonSubmit.disabled = false;
        botonSubmit.textContent = "Enviar Mensaje";
      }
    }
  });
}

// 6. Consultar y mostrar los mensajes de contacto en pantalla (GET /contacto)
async function cargarMensajes() {
  if (!listaMensajes) return;

  try {
    const respuesta = await fetch(`${API_URL}/contacto`);
    const mensajes = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(mensajes.mensaje || "Error al cargar mensajes");
    }

    listaMensajes.innerHTML = "";

    if (!Array.isArray(mensajes) || mensajes.length === 0) {
      listaMensajes.innerHTML =
        "<p style='color: #64748b; font-style: italic;'>No hay mensajes registrados aún en la base de datos.</p>";
      return;
    }

    mensajes.forEach((msg) => {
      const fecha = msg.fecha_registro
        ? new Date(msg.fecha_registro).toLocaleString("es-ES", {
            dateStyle: "short",
            timeStyle: "short",
          })
        : "Reciente";

      const tarjeta = document.createElement("div");
      tarjeta.classList.add("tarjeta-mensaje");

      tarjeta.innerHTML = `
        <div class="mensaje-top">
          <div class="mensaje-autor">
            <strong>${escapeHTML(msg.nombre)}</strong>
            <span class="mensaje-email">&lt;${escapeHTML(msg.email)}&gt;</span>
          </div>
          <span class="mensaje-fecha"> ${escapeHTML(fecha)}</span>
        </div>
        <div class="mensaje-asunto"> Asunto: ${escapeHTML(msg.asunto)}</div>
        <div class="mensaje-cuerpo">${escapeHTML(msg.mensaje)}</div>
        <button class="btn-eliminar-mensaje" onclick="eliminarMensaje('${encodeURIComponent(String(msg.id))}')"> Eliminar</button>
      `;

      listaMensajes.appendChild(tarjeta);
    });
  } catch (error) {
    console.error("Error al cargar los mensajes:", error);
    listaMensajes.innerHTML =
      "<p style='color: #dc2626;'>Error al conectar con el servidor para obtener los mensajes.</p>";
  }
}

// 7. Eliminar un mensaje de contacto (DELETE /contacto/:id)
async function eliminarMensaje(idCodificado) {
  const id = decodeURIComponent(String(idCodificado));
  const confirmar = confirm("¿Deseas eliminar este mensaje de contacto?");
  if (!confirmar) return;

  try {
    const respuesta = await fetch(`${API_URL}/contacto/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    if (respuesta.ok) {
      await cargarMensajes();
    } else {
      alert("No se pudo eliminar el mensaje.");
    }
  } catch (error) {
    console.error("Error al eliminar mensaje:", error);
  }
}

if (btnRecargarMensajes) {
  btnRecargarMensajes.addEventListener("click", cargarMensajes);
}

// ============================================================================
// MÓDULO DE RESEÑAS DE PRODUCTOS (CRUD)
// ============================================================================

const listaResenas = document.getElementById("listaResenas");
const formularioResena = document.getElementById("formularioResena");
const resenaIdInput = document.getElementById("resenaId");
const resenaProductoInput = document.getElementById("resenaProducto");
const resenaClienteInput = document.getElementById("resenaCliente");
const resenaCalificacionInput = document.getElementById("resenaCalificacion");
const resenaEtiquetasInput = document.getElementById("resenaEtiquetas");
const resenaProsInput = document.getElementById("resenaPros");
const resenaContrasInput = document.getElementById("resenaContras");
const resenaComentarioInput = document.getElementById("resenaComentario");
const btnGuardarResena = document.getElementById("btnGuardarResena");
const btnCancelarResena = document.getElementById("btnCancelarResena");
const tituloFormularioResena = document.getElementById("tituloFormularioResena");

let resenasMemoria = [];

// 8. Consultar las reseñas y mostrarlas en el DOM (READ - GET /resenas)
async function cargarResenas() {
  if (!listaResenas) return;

  try {
    const respuesta = await fetch(`${API_URL}/resenas`);
    const resenas = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(resenas.mensaje || "Error al obtener reseñas");
    }

    resenasMemoria = Array.isArray(resenas) ? resenas : [];
    listaResenas.innerHTML = "";

    if (resenasMemoria.length === 0) {
      listaResenas.innerHTML = "<p style='color: #64748b;'>No hay reseñas registradas todavía.</p>";
      return;
    }

    resenasMemoria.forEach((resena) => {
      const calificacionRaw = Number(resena.calificacion);
      const calificacion = Number.isFinite(calificacionRaw)
        ? Math.min(5, Math.max(0, Math.round(calificacionRaw)))
        : 5;

      const estrellasLlenas = "🌟".repeat(calificacion);
      const estrellasVacias = "🔯".repeat(5 - calificacion);

      const fechaFormateada = resena.fecha
        ? new Date(resena.fecha).toLocaleString("es-ES", {
            dateStyle: "short",
            timeStyle: "short",
          })
        : "Reciente";

      const etiquetasHTML =
        Array.isArray(resena.etiquetas) && resena.etiquetas.length > 0
          ? `<div class="resena-etiquetas">
              ${resena.etiquetas.map((tag) => `<span class="etiqueta-mongo">#${escapeHTML(tag)}</span>`).join("")}
            </div>`
          : "";

      const pros = resena.detalles?.pros || "";
      const contras = resena.detalles?.contras || "";
      const detallesHTML =
        pros || contras
          ? `<div class="resena-detalles">
              ${pros ? `<div class="detalle-item detalle-pros"><strong>Pros:</strong> ${escapeHTML(pros)}</div>` : ""}
              ${contras ? `<div class="detalle-item detalle-contras"><strong>Contras:</strong> ${escapeHTML(contras)}</div>` : ""}
            </div>`
          : "";

      const idSeguro = encodeURIComponent(String(resena._id ?? ""));

      const tarjeta = document.createElement("div");
      tarjeta.classList.add("tarjeta-resena");

      tarjeta.innerHTML = `
        <div class="resena-encabezado">
          <div>
            <div class="resena-producto">${escapeHTML(resena.producto)}</div>
            <div class="resena-cliente">Por: <strong>${escapeHTML(resena.cliente)}</strong></div>
          </div>
          <div class="resena-estrellas" title="Calificación: ${calificacion} de 5">
            ${estrellasLlenas}${estrellasVacias}
          </div>
        </div>

        <div class="resena-comentario">${escapeHTML(resena.comentario)}</div>

        ${detallesHTML}
        ${etiquetasHTML}

        <div class="resena-footer">
          <span class="resena-meta">Publicado: ${escapeHTML(fechaFormateada)}</span>
          <div class="acciones">
            <button class="btn-editar" onclick="cargarResenaEnFormulario('${idSeguro}')">Editar</button>
            <button class="btn-eliminar" onclick="eliminarResena('${idSeguro}')">Eliminar</button>
          </div>
        </div>
      `;

      listaResenas.appendChild(tarjeta);
    });
  } catch (error) {
    console.error("Error al cargar las reseñas:", error);
    listaResenas.innerHTML =
      "<p style='color: #dc2626;'>Error al conectar con el servidor para obtener las reseñas.</p>";
  }
}

// 9. Cargar los datos de una reseña en el formulario para editarla
function cargarResenaEnFormulario(idCodificado) {
  const id = decodeURIComponent(String(idCodificado));
  const resena = resenasMemoria.find((r) => String(r._id) === id);
  if (!resena) return;

  if (resenaIdInput) resenaIdInput.value = resena._id ?? "";
  if (resenaProductoInput) resenaProductoInput.value = resena.producto ?? "";
  if (resenaClienteInput) resenaClienteInput.value = resena.cliente ?? "";
  if (resenaCalificacionInput) resenaCalificacionInput.value = resena.calificacion ?? 5;
  if (resenaEtiquetasInput) {
    resenaEtiquetasInput.value = Array.isArray(resena.etiquetas) ? resena.etiquetas.join(", ") : "";
  }
  if (resenaProsInput) resenaProsInput.value = resena.detalles?.pros || "";
  if (resenaContrasInput) resenaContrasInput.value = resena.detalles?.contras || "";
  if (resenaComentarioInput) resenaComentarioInput.value = resena.comentario ?? "";

  if (tituloFormularioResena) tituloFormularioResena.textContent = "Editar Reseña";
  if (btnGuardarResena) btnGuardarResena.textContent = "Actualizar Reseña";
  if (btnCancelarResena) btnCancelarResena.style.display = "block";
  if (resenaProductoInput) resenaProductoInput.focus();
}

// Cancelar edición de reseña y limpiar el formulario
function cancelarEdicionResena() {
  if (!formularioResena) return;
  formularioResena.reset();
  if (resenaIdInput) resenaIdInput.value = "";
  if (tituloFormularioResena) tituloFormularioResena.textContent = "Registrar Reseña";
  if (btnGuardarResena) btnGuardarResena.textContent = "Guardar Reseña";
  if (btnCancelarResena) btnCancelarResena.style.display = "none";
}

if (btnCancelarResena) {
  btnCancelarResena.addEventListener("click", cancelarEdicionResena);
}

// 10. Crear o Actualizar una reseña (POST /resenas o PUT /resenas/:id)
if (formularioResena) {
  formularioResena.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = resenaIdInput ? resenaIdInput.value : "";
    const producto = resenaProductoInput ? resenaProductoInput.value.trim() : "";
    const cliente = resenaClienteInput ? resenaClienteInput.value.trim() : "";
    const calificacion = Number(resenaCalificacionInput ? resenaCalificacionInput.value : 5);
    const comentario = resenaComentarioInput ? resenaComentarioInput.value.trim() : "";

    const etiquetas = resenaEtiquetasInput
      ? resenaEtiquetasInput.value
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag !== "")
      : [];

    const detalles = {
      pros: resenaProsInput ? resenaProsInput.value.trim() : "",
      contras: resenaContrasInput ? resenaContrasInput.value.trim() : "",
    };

    const datosResena = {
      producto,
      cliente,
      calificacion,
      comentario,
      etiquetas,
      detalles,
    };

    const textoOriginalBoton = btnGuardarResena ? btnGuardarResena.textContent : "Guardar Reseña";

    try {
      if (btnGuardarResena) {
        btnGuardarResena.disabled = true;
        btnGuardarResena.textContent = id ? "Actualizando..." : "Guardando...";
      }

      const respuesta = await fetch(
        id ? `${API_URL}/resenas/${encodeURIComponent(id)}` : `${API_URL}/resenas`,
        {
          method: id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(datosResena),
        }
      );

      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        alert("Aviso: " + (datos.mensaje || "No se pudo guardar la reseña."));
        return;
      }

      cancelarEdicionResena();
      await cargarResenas();
    } catch (error) {
      console.error("Error al guardar la reseña:", error);
      alert("No se pudo guardar la reseña. Verifica que el backend esté activo.");
    } finally {
      if (btnGuardarResena) {
        btnGuardarResena.disabled = false;
        btnGuardarResena.textContent = textoOriginalBoton;
      }
    }
  });
}

// 11. Eliminar una reseña (DELETE /resenas/:id)
async function eliminarResena(idCodificado) {
  const id = decodeURIComponent(String(idCodificado));
  const confirmar = confirm("¿Deseas eliminar esta reseña?");
  if (!confirmar) return;

  try {
    const respuesta = await fetch(`${API_URL}/resenas/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      alert("Aviso: " + (datos.mensaje || "No se pudo eliminar la reseña."));
      return;
    }

    if (resenaIdInput && String(resenaIdInput.value) === id) {
      cancelarEdicionResena();
    }

    await cargarResenas();
  } catch (error) {
    console.error("Error al eliminar la reseña:", error);
    alert("Error de conexión al eliminar la reseña.");
  }
}

// Llamados iniciales al cargar la página
cargarProductos();
cargarMensajes();
cargarResenas();