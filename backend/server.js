require("dotenv").config();
const express = require("express");
const cors = require("cors");
const conexion = require("./db"); // Conexión MySQL / TiDB creada en db.js
const Resena = require("./mongo"); // Modelo MongoDB creado en mongo.js
const { subirImagenCloudinary } = require("./cloudinary"); // Servicio de imágenes Cloudinary

const app = express();

// Middlewares globales
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Verificar al iniciar que la tabla 'productos' tenga la columna 'imagen_url'
conexion.query("SHOW COLUMNS FROM productos LIKE 'imagen_url'", (err, resultados) => {
  if (!err && Array.isArray(resultados) && resultados.length === 0) {
    conexion.query("ALTER TABLE productos ADD COLUMN imagen_url VARCHAR(500) DEFAULT NULL", (errAlter) => {
      if (!errAlter) {
        console.log("Columna 'imagen_url' verificada/agregada en la tabla 'productos'.");
      }
    });
  }
});

// Ruta de prueba
app.get("/", (req, res) => {
  res.send("Servidor funcionando correctamente");
});

// ==========================================
// RUTAS DE PRODUCTOS (MYSQL / TiDB + CLOUDINARY)
// ==========================================

// 1. Obtener todos los productos (READ)
app.get("/productos", (req, res) => {
  const sql = "SELECT * FROM productos";
  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al consultar productos:", error);
      return res.status(500).json({ mensaje: "Error al consultar los productos" });
    }
    res.json(resultados);
  });
});

// 2. Crear un nuevo producto con imagen opcional en Cloudinary (CREATE)
app.post("/productos", async (req, res) => {
  try {
    const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
    let urlImagenFinal = imagen_url || null;

    if (imagenBase64) {
      urlImagenFinal = await subirImagenCloudinary(imagenBase64);
    }

    const sql = "INSERT INTO productos (nombre, precio, stock, imagen_url) VALUES (?, ?, ?, ?)";
    const valores = [nombre, precio, stock, urlImagenFinal];

    conexion.query(sql, valores, (error, resultado) => {
      if (error) {
        console.error("Error al insertar producto:", error);
        return res.status(500).json({ mensaje: "Error al crear el producto en la base de datos" });
      }

      res.status(201).json({
        mensaje: "Producto creado correctamente",
        id: resultado.insertId,
        imagen_url: urlImagenFinal,
      });
    });
  } catch (error) {
    console.error("Error al subir imagen o crear producto:", error.message);
    res.status(500).json({
      mensaje: error.message || "Error al subir la imagen a Cloudinary",
    });
  }
});

// 3. Actualizar un producto existente (UPDATE)
app.put("/productos/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
    let urlImagenFinal = imagen_url || null;

    if (imagenBase64) {
      urlImagenFinal = await subirImagenCloudinary(imagenBase64);
    }

    const sql =
      "UPDATE productos SET nombre = ?, precio = ?, stock = ?, imagen_url = COALESCE(?, imagen_url) WHERE id = ?";
    const valores = [nombre, precio, stock, urlImagenFinal, id];

    conexion.query(sql, valores, (error) => {
      if (error) {
        console.error("Error al actualizar producto:", error);
        return res.status(500).json({ mensaje: "Error al actualizar el producto" });
      }
      res.json({
        mensaje: "Producto actualizado correctamente",
        imagen_url: urlImagenFinal,
      });
    });
  } catch (error) {
    console.error("Error al actualizar producto o imagen:", error.message);
    res.status(500).json({
      mensaje: error.message || "Error al actualizar la imagen en Cloudinary",
    });
  }
});

// 4. Eliminar un producto (DELETE)
app.delete("/productos/:id", (req, res) => {
  const id = req.params.id;
  const sql = "DELETE FROM productos WHERE id = ?";

  conexion.query(sql, [id], (error) => {
    if (error) {
      console.error("Error al eliminar producto:", error);
      return res.status(500).json({ mensaje: "Error al eliminar el producto" });
    }
    res.json({ mensaje: "Producto eliminado correctamente" });
  });
});

// ==========================================
// RUTAS DE CONTACTO (TABLA 'contacto' EN TiDB)
// ==========================================

// 5. Registrar un nuevo mensaje de contacto (POST)
app.post("/contacto", (req, res) => {
  const { nombre, email, asunto, mensaje, comentarios } = req.body;
  const textoComentario = (comentarios ?? mensaje ?? "").trim();

  if (!nombre || !email || !asunto || !textoComentario) {
    return res.status(400).json({ mensaje: "Todos los campos son obligatorios" });
  }

  const sql = "INSERT INTO contacto (nombre, email, asunto, comentarios) VALUES (?, ?, ?, ?)";
  const valores = [nombre.trim(), email.trim(), asunto.trim(), textoComentario];

  conexion.query(sql, valores, (error, resultado) => {
    if (error) {
      console.error("Error al guardar mensaje de contacto:", error);
      return res.status(500).json({ mensaje: "Error al registrar el mensaje de contacto" });
    }

    res.status(201).json({
      mensaje: "Mensaje de contacto enviado con éxito",
      id: resultado.insertId,
    });
  });
});

// 6. Consultar todos los mensajes de contacto (GET)
app.get("/contacto", (req, res) => {
  const sql = "SELECT * FROM contacto ORDER BY fecha DESC";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al consultar mensajes de contacto:", error);
      return res.status(500).json({ mensaje: "Error al consultar los mensajes de contacto" });
    }
    res.json(resultados);
  });
});

// 7. Eliminar un mensaje de contacto (DELETE)
app.delete("/contacto/:id", (req, res) => {
  const id = req.params.id;
  const sql = "DELETE FROM contacto WHERE id = ?";

  conexion.query(sql, [id], (error) => {
    if (error) {
      console.error("Error al eliminar mensaje de contacto:", error);
      return res.status(500).json({ mensaje: "Error al eliminar el mensaje de contacto" });
    }
    res.json({ mensaje: "Mensaje eliminado correctamente" });
  });
});

// ==========================================
// RUTAS DE RESEÑAS DE PRODUCTOS (MONGODB)
// ==========================================

// 8. Obtener todas las reseñas (READ)
app.get("/resenas", async (req, res) => {
  try {
    const resenas = await Resena.find().sort({ fecha: -1 });
    res.json(resenas);
  } catch (error) {
    console.error("Error al consultar reseñas:", error);
    res.status(500).json({ mensaje: "Error al consultar las reseñas" });
  }
});

// 9. Crear una nueva reseña (CREATE)
app.post("/resenas", async (req, res) => {
  try {
    const { producto, cliente, calificacion, comentario, etiquetas, detalles } = req.body;

    if (!producto || !cliente || !calificacion || !comentario) {
      return res.status(400).json({ mensaje: "Producto, cliente, calificación y comentario son obligatorios" });
    }

    const nuevaResena = new Resena({
      producto,
      cliente,
      calificacion: Number(calificacion),
      comentario,
      etiquetas: Array.isArray(etiquetas) ? etiquetas : [],
      detalles: {
        pros: detalles?.pros || "",
        contras: detalles?.contras || "",
      },
    });

    const resenaGuardada = await nuevaResena.save();

    res.status(201).json({
      mensaje: "Reseña registrada correctamente",
      id: resenaGuardada._id,
      documento: resenaGuardada,
    });
  } catch (error) {
    console.error("Error al crear reseña:", error);
    res.status(500).json({ mensaje: "Error al guardar la reseña" });
  }
});

// 10. Actualizar una reseña existente por su _id (UPDATE)
app.put("/resenas/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { producto, cliente, calificacion, comentario, etiquetas, detalles } = req.body;

    const resenaActualizada = await Resena.findByIdAndUpdate(
      id,
      {
        producto,
        cliente,
        calificacion: Number(calificacion),
        comentario,
        etiquetas: Array.isArray(etiquetas) ? etiquetas : [],
        detalles: {
          pros: detalles?.pros || "",
          contras: detalles?.contras || "",
        },
      },
      { new: true, runValidators: true }
    );

    if (!resenaActualizada) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }

    res.json({
      mensaje: "Reseña actualizada correctamente",
      documento: resenaActualizada,
    });
  } catch (error) {
    console.error("Error al actualizar reseña:", error);
    res.status(500).json({ mensaje: "Error al actualizar la reseña" });
  }
});

// 11. Eliminar una reseña por su _id (DELETE)
app.delete("/resenas/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const resenaEliminada = await Resena.findByIdAndDelete(id);

    if (!resenaEliminada) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }

    res.json({ mensaje: "Reseña eliminada correctamente" });
  } catch (error) {
    console.error("Error al eliminar reseña:", error);
    res.status(500).json({ mensaje: "Error al eliminar la reseña" });
  }
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});