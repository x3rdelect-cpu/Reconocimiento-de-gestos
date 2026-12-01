
const URL_MODELO = "./my_model/";

let model;
let webcam;
let activo = false;
let animationId;
let sesion = 0;

const gestos = {
    piedra: {
        nombre: "Piedra",
        icono: "✊"
    },
    papel: {
        nombre: "Papel",
        icono: "✋"
    },
    tijera: {
        nombre: "Tijera",
        icono: "✌️"
    }
};

function normalizar(nombre) {
    const clase = nombre.trim().toLowerCase();

    return clase === "tijeras" ? "tijera" : clase;
}

async function alternarCamara() {
    if (activo) {
        detenerCamara();
    } else {
        await iniciar();
    }
}

// Iniciar el modelo y la cámara
async function iniciar() {

    const boton = document.getElementById("btn-iniciar");

    boton.disabled = true;

    actualizarEstado("Cargando modelo...", false);

    try {

        if (!model) {
            model = await tmImage.load(
                URL_MODELO + "model.json",
                URL_MODELO + "metadata.json"
            );
        }

        webcam = new tmImage.Webcam(320, 320, true);

        await webcam.setup();
        await webcam.play();

        const contenedor = document.getElementById(
            "webcam-container"
        );

        contenedor.innerHTML = "";
        contenedor.appendChild(webcam.canvas);

        activo = true;

        const idSesion = ++sesion;

        boton.textContent = "Detener cámara";

        actualizarEstado("Modelo activo", true);

        animationId = requestAnimationFrame(
            () => loop(idSesion)
        );

    } catch (error) {
        mostrarError(error);

    } finally {
        boton.disabled = false;
    }
}

// Predicciones en tiempo real
async function loop(idSesion) {

    if (!activo || idSesion !== sesion) return;

    try {

        actualizarCamara();

        const predicciones = await model.predict(
            webcam.canvas
        );

        if (!activo || idSesion !== sesion) return;

        mostrarPredicciones(predicciones);

        animationId = requestAnimationFrame(
            () => loop(idSesion)
        );

    } catch (error) {

        if (idSesion === sesion) {
            mostrarError(error);
        }
    }
}

// Actualizar la interfaz
function mostrarPredicciones(predicciones) {

    for (const prediccion of predicciones) {

        const clase = normalizar(prediccion.className);
        const porcentaje = prediccion.probability * 100;

        const barra = document.getElementById(
            "bar-" + clase
        );

        const texto = document.getElementById(
            "percent-" + clase
        );

        if (barra && texto) {
            barra.style.width = porcentaje + "%";

            texto.textContent =
                porcentaje.toFixed(2) + "%";
        }
    }

    const mejor = predicciones.reduce((a, b) =>
        a.probability > b.probability ? a : b
    );

    const clase = normalizar(mejor.className);

    const gesto = gestos[clase];

    if (!gesto) return;

    const confianza = mejor.probability * 100;

    document.getElementById("confidence").textContent =
        confianza.toFixed(2) + "%";

    document.getElementById("resultado").textContent =
        gesto.nombre;

    document.getElementById("gesture-icon").textContent =
        gesto.icono;

    // Resaltar la clase predominante
    document.querySelectorAll(".class-item").forEach(item => {
        item.classList.remove("detected");
    });

    const barraActiva = document.getElementById(
        "bar-" + clase
    );

    barraActiva.closest(".class-item")
        .classList.add("detected");
}

// Indicadores de funcionamiento
function actualizarEstado(mensaje, encendido) {

    document.getElementById("estado").textContent =
        mensaje;

    document.getElementById("status-dot")
        .classList.toggle("active", encendido);

    const live = document.getElementById("live");

    live.textContent = encendido ? "EN VIVO" : "OFFLINE";

    live.classList.toggle("active", encendido);
}

// Detener la cámara
function detenerCamara() {

    activo = false;
    sesion++;

    cancelAnimationFrame(animationId);

    if (webcam) {
        webcam.stop();
        webcam = null;
    }

    document.getElementById("webcam-container").innerHTML = `
        <div class="placeholder">
            <span>◎</span>
            <p>Cámara desactivada</p>
        </div>
    `;

    document.getElementById("btn-iniciar").textContent =
        "Iniciar cámara";

    document.getElementById("resultado").textContent =
        "Sin detección";

    document.getElementById("gesture-icon").textContent =
        "—";

    document.getElementById("confidence").textContent =
        "0.00%";

    for (const clase of Object.keys(gestos)) {

        document.getElementById(
            "bar-" + clase
        ).style.width = "0%";

        document.getElementById(
            "percent-" + clase
        ).textContent = "0.00%";
    }

    document.querySelectorAll(".class-item").forEach(item => {
        item.classList.remove("detected");
    });

    actualizarEstado("Modelo inactivo", false);
}

// Control de errores
function mostrarError(error) {

    console.error(error);

    detenerCamara();

    actualizarEstado("Error de ejecución", false);
}

window.addEventListener("pagehide", () => {

    activo = false;
    sesion++;

    cancelAnimationFrame(animationId);

    if (webcam) webcam.stop();
});
function actualizarCamara() {
    const video = webcam.webcam;
    const canvas = webcam.canvas;

    if (!video || video.readyState < 2) return;

    const ctx = canvas.getContext("2d");

    const size = Math.min(
        video.videoWidth,
        video.videoHeight
    );

    const x = (video.videoWidth - size) / 2;
    const y = (video.videoHeight - size) / 2;

    ctx.save();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Mantener el efecto espejo
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    // Recortar y centrar la imagen
    ctx.drawImage(
        video,
        x, y, size, size,
        0, 0, canvas.width, canvas.height
    );

    ctx.restore();
}