require("dotenv").config();
const mongoose = require("mongoose");

// Configuracion de la conexion a MongoDB(Local en Compass)
// en desarollo local(mongo Compass) usa 127.0.0.1:27017
// en produccion (Mongo Atlas / Render) toma la variable MONGO URI de .env

const MONGO_URI = process.env.MONGO_URI || 
    "mongodb://127.0.0.1:27017/tienda_nosql";

mongoose
    .connect(MONGO_URI)
    .then(() => {
        const modo = process.env.MONGO_URI ? "MongoDB Atlas" : "MongoDB local";
        console.log(`Conexion exitosa con la DB de Nosql: ${modo}`);
    })
    .catch((error) => {
        console.error("Error al conectar con MongoDB:", error.message);
    });

//Definir el esquema y Modelo Nosql(Coleccion: "resenas")

    const resenaSchema = new mongoose.Schema({
        producto: {
            type: String,
            required: true,
            trim: true,
        },
        cliente: {
            type: String,
            required: true,
            trim: true,
        },
        calificacion: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        comentario: {
            type: String,
            required: true,
            trim: true,
        },
        etiquetas: {
            type: [String],
            default: [],
        },
        detalles: {
            pros: {type: String, default: "", trim: true},
            contras: {type: String, default: "", trim: true},
        },
        fecha: {
            type: Date,
            default: Date.now,
        },
    });

    // Creamos el modelo "Resena" que apuntara a la coleccion "resenas" en MongoDB
    const Resena = mongoose.model("Resena", resenaSchema, "resena");

    module.exports = Resena;
