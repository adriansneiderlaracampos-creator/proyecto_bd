require("dotenv").config();
const express = require("express");
const cors = require("cors");
const conexion = require("./db"); // Importamos la conexión creada en db.js
const Resena = require("./mongo"); // Importamos el modelo de reseñas de MongoDB
const { subirImagenCloudinary } = require("./cloudinary"); // Importamos la función de subida a Cloudinary

const app = express();

// Middlewares globales
app.use(cors()); // Permitir peticiones desde el frontend

//Aplicamos el limite de 10mb para el envio de imagenes en base64, hacia cloudinary
app.use(express.json({ limit: "10mb" })); // Habilitar la lectura de datos en formato JSON en el cuerpo (req.body)

// verificar al iniciar que la tabla productos exista en mysql, imagen_url

conexion.query("SHOW COLUMNS FROM productos LIKE 'imagen_url'",
  (err, resultados) => {
    if (!err && Array.isArray(resultados) && resultados.length === 0) {
      conexion.query(
        "ALTER TABLE productos ADD COLUMN imagen_url VARCHAR(500) DEFAULT NULL",
        (errAlter) => {
          if (!errAlter) {
            console.log("Columna 'imagen_url' verificada/agregada en la tabla 'productos'");
          }
        }
      );
  }
});

// Ruta de prueba
app.get("/", (req, res) => {
  res.send("Servidor funcionando correctamente");
});

// 1. Obtener todos los productos (READ)
app.get("/productos", (req, res) => {
  const sql = "SELECT * FROM productos";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al consultar:", error);
      return res.status(500).json({ mensaje: "Error al consultar los productos" });
    }
    // Retornamos el array de productos como JSON al cliente
    res.json(resultados);
  });
});

// 2. Crear un nuevo producto (CREATE)
app.post("/productos", async(req, res) => {
    try{
  const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
  let urlImagenFinal = imagen_url || null;// Inicializamos con la URL proporcionada

        //si el usuario selecciono un archivo de imagen, la subims a Clodinary
        if(imagenBase64){
            urlImagenFinal = await subirImagenCloudinary(imagenBase64); 
        }

  // Consulta parametrizada con '?' para prevenir inyección SQL
  const sql = "INSERT INTO productos (nombre, precio, stock, imagen_url) VALUES (?, ?, ?, ?)";
  const valores = [nombre, precio, stock, urlImagenFinal];

  conexion.query(sql, valores, (error, resultado) => {
    if (error) {
      console.error("Error al insertar:", error);
      return res.status(500).json({ mensaje: "Error al crear el producto" });
    }

    res.status(201).json({
      mensaje: "Producto creado correctamente",
      id: resultado.insertId,
    });   
  });

} catch (error) {
    console.error("Error al subir la imagen o crear producto:", error.message);
    res.status(500).json({ 
        mensaje: error.message || "Error al subir la imagen a Cloudinary", 
    });
  }
});

// 3. Actualizar un producto existente (UPDATE)
app.put("/productos/:id", async(req, res) => {
    try{
        const id = req.params.id;
        const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
        let urlImagenFinal = imagen_url || null; // Inicializamos con la URL proporcionada
// si el usuario escogio una nueva imagen al editar la subimos a Cloudinary y reemplacamos la URL
        if(imagenBase64){
        urlImagenFinal = await subirImagenCloudinary(imagenBase64); 
    }

    const sql = "UPDATE productos SET nombre = ?, precio = ?, stock = ?, imagen_url = COALESCE(?, imagen_url) WHERE id = ?";
    const valores = [nombre, precio, stock, urlImagenFinal, id];
    conexion.query(sql, valores, (error, resultado) => {
    if (error) {
      console.error("Error al actualizar:", error);
      return res.status(500).json({ mensaje: "Error al actualizar el producto" });
    }
    res.json({ 
        mensaje: "Producto actualizado correctamente",
        Imagen_url: urlImagenFinal, 
    });
  });
    } catch (error) {
        console.error("Error al actualizar producto o imagen:", error.message);
        res.status(500).json({ 
            mensaje: error.message || "Error al actualizar la imagen en Cloudinary" 
        });
      }
});

// 4. Eliminar un producto (DELETE)
app.delete("/productos/:id", (req, res) => {
  const id = req.params.id;
  const sql = "DELETE FROM productos WHERE id = ?";

  conexion.query(sql, [id], (error, resultado) => {
    if (error) {
      console.error("Error al eliminar:", error);
      return res.status(500).json({ mensaje: "Error al eliminar el producto" });
    }
    res.json({ mensaje: "Producto eliminado correctamente" });
  });
});



//n CONTACTOS


// Crear mensaje
app.post("/contacto", (req, res) => {
  const { nombre, email, asunto, comentarios } = req.body;

  if (!nombre?.trim() || !email?.trim() || !asunto?.trim() || !comentarios?.trim()) {
    return res.status(400).json({ mensaje: "Completa todos los campos" });
  }

  const sql = "INSERT INTO contactos (nombre, email, asunto, comentarios) VALUES (?, ?, ?, ?)";

  conexion.query(sql, [nombre, email, asunto, comentarios], (error, resultado) => {
    if (error) {
      console.error(error);
      return res.status(500).json({ mensaje: "Error al enviar el mensaje" });
    }

    res.status(201).json({ mensaje: "Mensaje enviado correctamente", id: resultado.insertId });
  });
});

// Consultar mensajes
app.get("/contacto", (req, res) => {
  const sql = "SELECT id, nombre, email, asunto, comentarios, fecha FROM contactos ORDER BY fecha DESC";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error(error);
      return res.status(500).json({ mensaje: "Error al consultar mensajes" });
    }

    res.json(resultados);
  });
});

// Eliminarrr
app.delete("/contacto/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ mensaje: "ID no válido" });
  }

  const sql = "DELETE FROM contactos WHERE id = ?";

  conexion.query(sql, [id], (error, resultado) => {
    if (error) {
      console.error(error);
      return res.status(500).json({ mensaje: "Error al eliminar el mensaje" });
    }
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensaje: "Mensaje no encontrado" });
    }
    res.json({ mensaje: "Mensaje eliminado correctamente" });
  });
});

// ===============================================
// RUTAS DE RESEÑAS DE PRODUCTOS(MONGODB - Nosql)
// ===============================================

// 8. obtener todas las reseñas (READ)

app.get("/resenas", async (req, res) => {
  try {
    const resenas = await Resena.find().sort({ fecha: -1 });
    res.json(resenas);
  } catch (error) {
    console.error("Error al consultar reseñas:", error);
    res.status(500).json({ mensaje: "Error al consultar reseñas" });
  }
});

// 9. Crear una nueva reseña (CREATE)

app.post("/resenas", async (req, res) => {
  try {
    const { producto, cliente, calificacion, comentario, etiquetas, detalles } = req.body;

    if(!producto|| !cliente || !calificacion || !comentario){
      return res
        .status(400)
        .json({ mensaje: "prducto, cliente, calificacion y comentario son obligatorios" }); 
      }
      const nuevaResena = new Resena({
        producto,
        cliente,
        calificacion: Number(calificacion),
        comentario,
        etiquetas: {
          pros: detalles?.pros || "",
          contras: detalles?.contras || "",
        },
      });
      const resenaGuardada = await nuevaResena.save();
      res.status(201)
      .json({
        mensaje: "Reseña registrada correctamente",
        id: resenaGuardada._id,
        documento: resenaGuardada,
      });
  } catch (error) {
    console.error("Error al crear reseña:", error);
    res.status(500).json({ mensaje: "Error al guardar la reseña" });
  }
});

//Actualizar una reseña existente or su _id (UPDATE)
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
  }catch (error) {
    console.error("Error al actualizar reseña:", error);
    res.status(500).json({ mensaje: "Error al actualizar la reseña" });
  }
});

// Eliminar una reseña por su _id (DELETE)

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

// iniciar servidor en el puerto 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log( `Servidor ejecutándose en http://localhost:$(PORT)`);
});