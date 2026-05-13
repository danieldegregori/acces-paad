// CONFIGURACIÓN Y ESTADOS
const URL_API = "https://sheetdb.io/api/v1/cqm9tjg85jxew";
const USUARIOS = [
    { usuario: "admin", contrasena: "1234" },
    { usuario: "lider", contrasena: "acces" },
    { usuario: "mario", contrasena: "12345" }
];

let estadoApp = {
    miembros: [],
    usuarioActual: null,
    vistaActual: 'panel',
    cacheVistas: {},
    reunionActiva: null,
    asistencias: []
};

// EXPORTAR A WINDOW GLOBAL PARA ONCLICK EN LÍNEA
window.navegar = navegar;
window.establecerTipoVisita = establecerTipoVisita;
window.marcarAsistencia = marcarAsistencia;
window.aplicacion = {
    obtenerMiembros,
    cerrarSesion,
    alternarCamposPadres: function () { },
    fijarReunion: function () { },
    limpiarReunion: function () { },
    cambiarModoReunion: function () { },
    cancelarNuevaReunion: function () { },
    cargarReunionesParaAsistencia: async function () { },
    renderizarTablaReporte: function () { },
    renderizarDashboard: async function () { },
    abrirModalEdicion: function () { },
    cerrarModalEdicion: function () { },
    manejarEdicionMiembro: async function () { },
    alternarCamposPadresEdit: function () { }
};

// INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', () => {
    const usuarioGuardado = localStorage.getItem('appUsuario');
    if (usuarioGuardado) {
        estadoApp.usuarioActual = JSON.parse(usuarioGuardado);
        mostrarAplicacion();
        cargarMiembrosCache();
    } else {
        cargarVistaAcceso();
    }

    // DELEGACIÓN DE EVENTOS PARA FORMULARIOS
    document.addEventListener('submit', (e) => {
        if (e.target.id === 'formulario-acceso') manejarAcceso(e);
        if (e.target.id === 'formulario-registrar-miembro') manejarRegistroMiembro(e);
        if (e.target.id === 'formulario-registrar-visita') manejarRegistroVisita(e);
        if (e.target.id === 'formulario-editar-miembro') window.aplicacion.manejarEdicionMiembro(e);
    });

    // DELEGACIÓN DE EVENTOS PARA BÚSQUEDAS
    document.addEventListener('input', (e) => {
        if (e.target.id === 'buscar-asistencia') filtrarAsistencia(e.target.value);
        if (e.target.id === 'buscar-miembros') filtrarLista(e.target.value, 'ACCES_PAAD', 'contenedor-tabla-miembros');
        if (e.target.id === 'buscar-equipo') filtrarLista(e.target.value, 'STAFF', 'contenedor-tabla-equipo');
    });
});

// AYUDANTES DE UI (INTERFAZ DE USUARIO)
function mostrarNotificacion(mensaje, tipo = 'exito') {
    const contenedor = document.getElementById('contenedor-notificaciones');
    const notificacion = document.createElement('div');

    const colorFondo = tipo === 'exito' ? 'bg-green-600' : (tipo === 'error' ? 'bg-red-600' : 'bg-blue-600');
    const icono = tipo === 'exito' ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>' : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>';

    notificacion.className = `${colorFondo} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 toast`;
    notificacion.innerHTML = `
        <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">${icono}</svg>
        <span class="font-medium text-sm">${mensaje}</span>
    `;

    contenedor.appendChild(notificacion);
    setTimeout(() => notificacion.classList.add('show'), 10);
    setTimeout(() => {
        notificacion.classList.remove('show');
        setTimeout(() => notificacion.remove(), 300);
    }, 3000);
}

function alternarCargador(mostrar, texto = 'Cargando...') {
    const cargador = document.getElementById('cargador-global');
    const elementoTexto = document.getElementById('texto-cargador-global');
    if (elementoTexto) elementoTexto.innerText = texto;
    if (mostrar && cargador) {
        cargador.classList.remove('hidden');
    } else if (cargador) {
        cargador.classList.add('hidden');
    }
}

// NAVEGACIÓN Y CARGA DE VISTAS
const titulosVistas = {
    'panel': 'Panel de Inicio',
    'asistencia': 'Asistencia',
    'registrar-miembro': 'Nuevo Miembro',
    'lista-miembros': 'Directorio ACCES/PAAD',
    'lista-equipo': 'Directorio Equipo',
    'registrar-visita': 'Visitas',
    'reportes': 'Reportes de Asistencia',
    'menu': 'Menú de Opciones'
};

async function cargarVista(idVista, idContenedor) {
    alternarCargador(true, 'Cargando...');
    try {
        if (!estadoApp.cacheVistas[idVista]) {
            const respuesta = await fetch(`views/${idVista}.html`);
            if (!respuesta.ok) throw new Error(`HTTP error! status: ${respuesta.status}`);
            estadoApp.cacheVistas[idVista] = await respuesta.text();
        }

        const contenedor = document.getElementById(idContenedor);
        contenedor.innerHTML = estadoApp.cacheVistas[idVista];

        // Ejecutar lógica específica tras inyectar HTML
        if (idVista === 'panel') {
            window.aplicacion.renderizarDashboard();
        }
        if (idVista === 'asistencia' || idVista === 'registrar-visita') {
            window.aplicacion.cargarReunionesParaAsistencia();
            actualizarUIAsistencia();
        }
        if (idVista === 'asistencia') {
            renderizarListaAsistencia();
        }
        if (idVista === 'lista-miembros') {
            renderizarListaMiembros('ACCES_PAAD', 'contenedor-tabla-miembros');
        }
        if (idVista === 'lista-equipo') {
            renderizarListaMiembros('STAFF', 'contenedor-tabla-equipo');
        }
        if (idVista === 'reportes') {
            obtenerAsistencias();
        }

    } catch (error) {
        console.error("Error cargando vista:", error);
        mostrarNotificacion('Error al cargar la vista.', 'error');
    } finally {
        alternarCargador(false);
    }
}

async function cargarVistaAcceso() {
    document.getElementById('diseno-aplicacion').classList.add('hidden');
    document.getElementById('diseno-acceso').classList.remove('hidden');
    await cargarVista('acceso', 'contenedor-acceso');
}

async function navegar(idVista) {
    document.getElementById('titulo-cabecera').innerText = titulosVistas[idVista] || 'Gestión';

    // Actualizar barra de navegación inferior
    document.querySelectorAll('.btn-nav').forEach(btn => {
        btn.classList.remove('text-blue-600');
        btn.classList.add('text-gray-400');
    });
    const btnActivo = document.querySelector(`.btn-nav[data-target="${idVista}"]`);
    if (btnActivo) {
        btnActivo.classList.remove('text-gray-400');
        btnActivo.classList.add('text-blue-600');
    }

    estadoApp.vistaActual = idVista;
    await cargarVista(idVista, 'contenido-aplicacion');
}

// AUTENTICACIÓN
function manejarAcceso(e) {
    e.preventDefault();
    const usuario = document.getElementById('acceso-usuario').value.trim();
    const contrasena = document.getElementById('acceso-contrasena').value.trim();

    const esValido = USUARIOS.find(u => u.usuario === usuario && u.contrasena === contrasena);

    if (esValido) {
        estadoApp.usuarioActual = usuario;
        localStorage.setItem('appUsuario', JSON.stringify(usuario));
        mostrarAplicacion();
        obtenerMiembros(false); // Obtener silenciosamente en segundo plano
        mostrarNotificacion('Inicio de sesión exitoso');
    } else {
        mostrarNotificacion('Credenciales incorrectas', 'error');
    }
}

function cerrarSesion() {
    localStorage.removeItem('appUsuario');
    estadoApp.usuarioActual = null;
    cargarVistaAcceso();
}

function mostrarAplicacion() {
    document.getElementById('diseno-acceso').classList.add('hidden');
    document.getElementById('diseno-aplicacion').classList.remove('hidden');
    navegar('panel');
}

// DATOS Y API
async function obtenerMiembros(forzarSincronizacion = false) {
    if (forzarSincronizacion) alternarCargador(true, 'Sincronizando miembros...');

    try {
        const url = `${URL_API}?sheet=Miembros`;
        const respuesta = await fetch(url);

        if (!respuesta.ok) throw new Error('Error al cargar datos');

        const datos = await respuesta.json();
        estadoApp.miembros = datos;
        localStorage.setItem('appMiembros', JSON.stringify(datos));

        if (forzarSincronizacion) {
            mostrarNotificacion('Datos sincronizados correctamente');
            if (estadoApp.vistaActual === 'asistencia') renderizarListaAsistencia(document.getElementById('buscar-asistencia')?.value);
            if (estadoApp.vistaActual === 'lista-miembros') renderizarListaMiembros('ACCES_PAAD', 'contenedor-tabla-miembros', document.getElementById('buscar-miembros')?.value);
            if (estadoApp.vistaActual === 'lista-equipo') renderizarListaMiembros('STAFF', 'contenedor-tabla-equipo', document.getElementById('buscar-equipo')?.value);
        }
    } catch (error) {
        console.error(error);
        if (forzarSincronizacion) mostrarNotificacion('Error de conexión o API. Asegúrate de configurar tu ID.', 'error');
    } finally {
        if (forzarSincronizacion) alternarCargador(false);
    }
}

function cargarMiembrosCache() {
    const cache = localStorage.getItem('appMiembros');
    if (cache) {
        estadoApp.miembros = JSON.parse(cache);
    }
    if (URL_API.includes("TU_ID_AQUI")) return;
    obtenerMiembros(false);
}

// LÓGICA DE MIEMBROS Y REGISTRO
async function manejarRegistroMiembro(e) {
    e.preventDefault();
    if (URL_API.includes("TU_ID_AQUI")) {
        mostrarNotificacion("Por favor configura tu ID de SheetDB en el código", "error");
        return;
    }

    const formData = new FormData(e.target);
    const datos = Object.fromEntries(formData.entries());

    // Validación de duplicados exactos
    const existeDuplicado = estadoApp.miembros.some(m =>
        m.nombres.trim().toLowerCase() === datos.nombres.trim().toLowerCase() &&
        m.apellidos.trim().toLowerCase() === datos.apellidos.trim().toLowerCase()
    );

    if (existeDuplicado) {
        mostrarNotificacion('Esta persona ya está registrada en el sistema', 'error');
        return;
    }

    datos.id = Date.now().toString();
    datos.fecha_registro = new Date().toISOString().split('T')[0];

    // Limpiar campos opcionales vacíos si están ocultos
    if (datos.categoria === 'Líder' || datos.categoria === 'Apoyo') {
        datos.padres_nombres = '';
        datos.padres_celulares = '';
    }

    alternarCargador(true, 'Guardando miembro...');

    try {
        const respuesta = await fetch(`${URL_API}?sheet=Miembros`, {
            method: 'POST',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: [datos] })
        });

        if (respuesta.ok) {
            mostrarNotificacion('Miembro registrado con éxito');
            e.target.reset();
            estadoApp.miembros.push(datos);
            localStorage.setItem('appMiembros', JSON.stringify(estadoApp.miembros));
            window.aplicacion.alternarCamposPadres(); // Restablecer campos
        } else {
            throw new Error('Error en API');
        }
    } catch (error) {
        mostrarNotificacion('Error al guardar. Verifica la conexión.', 'error');
        console.error(error);
    } finally {
        alternarCargador(false);
    }
}

// LÓGICA DE ASISTENCIA
function renderizarListaAsistencia(terminoBusqueda = '') {
    const contenedor = document.getElementById('lista-asistencia');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    let filtrados = estadoApp.miembros;
    if (terminoBusqueda) {
        filtrados = filtrados.filter(m =>
            (`${m.nombres} ${m.apellidos}`).toLowerCase().includes(terminoBusqueda.toLowerCase())
        );
    } else {
        filtrados = filtrados.slice(0, 15);
    }

    if (filtrados.length === 0) {
        contenedor.innerHTML = `<div class="text-center p-6 text-gray-500 text-sm">No se encontraron resultados</div>`;
        return;
    }

    filtrados.forEach(m => {
        const esEquipo = m.categoria === 'Líder' || m.categoria === 'Apoyo';
        const colorEtiqueta = esEquipo ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700';

        const yaMarcado = estadoApp.asistencias && estadoApp.asistencias.some(a => a.id_miembro === m.id && a.reunion === estadoApp.reunionActiva);
        const botonAsistencia = yaMarcado
            ? `<button disabled class="bg-gray-100 border border-gray-200 text-gray-400 px-4 py-2 rounded-lg font-medium text-xs sm:text-sm cursor-not-allowed flex items-center gap-1">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                Registrado
               </button>`
            : `<button onclick="marcarAsistencia('${m.id}', '${m.nombres} ${m.apellidos}', '${m.categoria}')" 
                    class="bg-green-50 border border-green-200 hover:bg-green-100 text-green-700 px-4 py-2 rounded-lg font-medium text-xs sm:text-sm transition-colors active:scale-95">
                Presente
               </button>`;

        const div = document.createElement('div');
        div.className = 'bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center';
        div.innerHTML = `
            <div>
                <h4 class="font-medium text-gray-800 text-sm sm:text-base">${m.nombres} ${m.apellidos}</h4>
                <span class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${colorEtiqueta}">${m.categoria}</span>
            </div>
            ${botonAsistencia}
        `;
        contenedor.appendChild(div);
    });
}

function filtrarAsistencia(termino) {
    renderizarListaAsistencia(termino);
}

async function marcarAsistencia(id, nombre, categoria) {
    if (URL_API.includes("TU_ID_AQUI")) {
        mostrarNotificacion("Configura tu ID de SheetDB", "error");
        return;
    }

    if (!estadoApp.reunionActiva) {
        mostrarNotificacion("Error: Primero debes fijar una reunión activa", "error");
        return;
    }

    const yaRegistrado = estadoApp.asistencias && estadoApp.asistencias.some(a => a.id_miembro === id && a.reunion === estadoApp.reunionActiva);
    if (yaRegistrado) {
        mostrarNotificacion(`La asistencia de ${nombre.split(' ')[0]} ya fue registrada.`, 'error');
        return;
    }

    alternarCargador(true, 'Registrando...');
    const ahora = new Date();
    const marcaTiempo = ahora.toLocaleString('es-ES');

    const datos = {
        id_miembro: id,
        nombre_completo: nombre,
        categoria: categoria,
        reunion: estadoApp.reunionActiva,
        fecha_hora: marcaTiempo,
        registrado_por: estadoApp.usuarioActual
    };

    try {
        const respuesta = await fetch(`${URL_API}?sheet=Asistencias`, {
            method: 'POST',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: [datos] })
        });

        if (respuesta.ok) {
            mostrarNotificacion(`Asistencia de ${nombre.split(' ')[0]} registrada`);
            // Guardar localmente para bloquear clics inmediatos
            if (!estadoApp.asistencias) estadoApp.asistencias = [];
            estadoApp.asistencias.push(datos);
            renderizarListaAsistencia(document.getElementById('buscar-asistencia')?.value);
        } else {
            throw new Error('Error en API');
        }
    } catch (error) {
        mostrarNotificacion('Error al registrar asistencia', 'error');
    } finally {
        alternarCargador(false);
    }
}

// LÓGICA DE LISTADOS
function renderizarListaMiembros(tipo, idContenedor, terminoBusqueda = '') {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;
    contenedor.innerHTML = '';

    let filtrados = estadoApp.miembros.filter(m => {
        if (tipo === 'ACCES_PAAD') return m.categoria === 'ACCES' || m.categoria === 'PAAD';
        if (tipo === 'STAFF') return m.categoria === 'Líder' || m.categoria === 'Apoyo';
        return true;
    });

    if (terminoBusqueda) {
        filtrados = filtrados.filter(m =>
            (`${m.nombres} ${m.apellidos}`).toLowerCase().includes(terminoBusqueda.toLowerCase())
        );
    }

    if (filtrados.length === 0) {
        contenedor.innerHTML = `<div class="p-6 text-center text-gray-500 text-sm">No hay registros para mostrar</div>`;
        return;
    }

    filtrados.forEach(m => {
        const div = document.createElement('div');
        div.className = 'p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 hover:bg-gray-50';
        div.innerHTML = `
            <div>
                <h4 class="font-medium text-gray-800 text-sm sm:text-base">${m.nombres} ${m.apellidos}</h4>
                <div class="text-xs text-gray-500 mt-1 flex items-center gap-3">
                    ${m.telefono ? `<span class="flex items-center"><svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>${m.telefono}</span>` : ''}
                    <span class="bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">${m.categoria}</span>
                </div>
            </div>
            <button onclick="window.aplicacion.abrirModalEdicion('${m.id}')" class="text-gray-400 hover:text-blue-600 p-2 transition-colors active:scale-95" title="Editar Miembro">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
            </button>
        `;
        contenedor.appendChild(div);
    });
}

function filtrarLista(termino, tipo, idContenedor) {
    renderizarListaMiembros(tipo, idContenedor, termino);
}

// LÓGICA DE VISITAS
function establecerTipoVisita(tipo) {
    const entradaTipo = document.getElementById('tipo-visita');
    if (entradaTipo) entradaTipo.value = tipo;

    const btnAcces = document.getElementById('pestana-visita-acces');
    const btnLider = document.getElementById('pestana-visita-lider');
    const grupoInvitador = document.getElementById('grupo-invitador-visita');
    const entradaInvitador = document.getElementById('invitador-visita');

    if (tipo === 'ACCES/PAAD') {
        if (btnAcces) btnAcces.className = 'flex-1 py-2 text-sm font-medium rounded-md bg-white shadow-sm text-gray-800 transition-all';
        if (btnLider) btnLider.className = 'flex-1 py-2 text-sm font-medium rounded-md text-gray-500 transition-all';
        if (grupoInvitador) grupoInvitador.style.display = 'block';
        if (entradaInvitador) entradaInvitador.required = true;
    } else {
        if (btnLider) btnLider.className = 'flex-1 py-2 text-sm font-medium rounded-md bg-white shadow-sm text-gray-800 transition-all';
        if (btnAcces) btnAcces.className = 'flex-1 py-2 text-sm font-medium rounded-md text-gray-500 transition-all';
        if (grupoInvitador) grupoInvitador.style.display = 'none';
        if (entradaInvitador) {
            entradaInvitador.required = false;
            entradaInvitador.value = '';
        }
    }
}

async function manejarRegistroVisita(e) {
    e.preventDefault();
    if (URL_API.includes("TU_ID_AQUI")) {
        mostrarNotificacion("Configura tu ID de SheetDB", "error");
        return;
    }

    if (!estadoApp.reunionActiva) {
        mostrarNotificacion("Error: Primero debes fijar una reunión activa", "error");
        return;
    }

    const tipo = document.getElementById('tipo-visita').value;
    const nombre = document.getElementById('nombre-visita').value.trim();
    const invitadoPor = document.getElementById('invitador-visita').value.trim();

    alternarCargador(true, 'Registrando visita...');
    const ahora = new Date();
    const marcaTiempo = ahora.toLocaleString('es-ES');

    const datos = {
        nombre_completo: nombre,
        tipo_visita: tipo,
        invitado_por: invitadoPor || 'N/A',
        reunion: estadoApp.reunionActiva,
        fecha_hora: marcaTiempo,
        registrado_por: estadoApp.usuarioActual
    };

    try {
        const respuesta = await fetch(`${URL_API}?sheet=Visitas`, {
            method: 'POST',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: [datos] })
        });

        if (respuesta.ok) {
            mostrarNotificacion('Visita registrada con éxito');
            e.target.reset();
            establecerTipoVisita('ACCES/PAAD'); // restablecer pestaña
        } else {
            throw new Error('Error en API');
        }
    } catch (error) {
        mostrarNotificacion('Error al registrar la visita', 'error');
    } finally {
        alternarCargador(false);
    }
}

// LÓGICA DE EDICIÓN DE MIEMBRO
window.aplicacion.abrirModalEdicion = function (id) {
    const miembro = estadoApp.miembros.find(m => m.id === id);
    if (!miembro) return;

    document.getElementById('edit-id').value = miembro.id;
    document.getElementById('edit-nombres').value = miembro.nombres || '';
    document.getElementById('edit-apellidos').value = miembro.apellidos || '';
    document.getElementById('edit-direccion').value = miembro.direccion || '';
    document.getElementById('edit-telefono').value = miembro.telefono || '';
    document.getElementById('edit-cumpleanos').value = miembro.cumpleanos || '';
    document.getElementById('edit-categoria').value = miembro.categoria || 'ACCES';
    document.getElementById('edit-padres-nombres').value = miembro.padres_nombres || '';
    document.getElementById('edit-padres-celulares').value = miembro.padres_celulares || '';

    window.aplicacion.alternarCamposPadresEdit();

    document.getElementById('modal-editar-miembro').classList.remove('hidden');
    document.getElementById('modal-editar-miembro').classList.add('flex');
};

window.aplicacion.cerrarModalEdicion = function () {
    document.getElementById('modal-editar-miembro').classList.add('hidden');
    document.getElementById('modal-editar-miembro').classList.remove('flex');
    document.getElementById('formulario-editar-miembro').reset();
};

window.aplicacion.manejarEdicionMiembro = async function (e) {
    e.preventDefault();
    if (URL_API.includes("TU_ID_AQUI")) {
        mostrarNotificacion("Configura tu ID de SheetDB", "error");
        return;
    }

    const formData = new FormData(e.target);
    const datosModificados = Object.fromEntries(formData.entries());
    const id = datosModificados.id;

    alternarCargador(true, 'Guardando cambios...');

    try {
        const url = `${URL_API}/id/${id}?sheet=Miembros`;
        const respuesta = await fetch(url, {
            method: 'PUT',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: datosModificados })
        });

        if (respuesta.ok) {
            mostrarNotificacion('Miembro actualizado con éxito');

            const index = estadoApp.miembros.findIndex(m => m.id === id);
            if (index !== -1) {
                estadoApp.miembros[index] = { ...estadoApp.miembros[index], ...datosModificados };
                localStorage.setItem('appMiembros', JSON.stringify(estadoApp.miembros));
            }

            window.aplicacion.cerrarModalEdicion();

            // Re-render the current list if applicable
            if (estadoApp.vistaActual === 'lista-miembros') {
                renderizarListaMiembros('ACCES_PAAD', 'contenedor-tabla-miembros', document.getElementById('buscar-miembros')?.value);
            } else if (estadoApp.vistaActual === 'lista-equipo') {
                renderizarListaMiembros('STAFF', 'contenedor-tabla-equipo', document.getElementById('buscar-equipo')?.value);
            }
        } else {
            throw new Error('Error al actualizar en API');
        }
    } catch (error) {
        console.error(error);
        mostrarNotificacion('Error al guardar los cambios', 'error');
    } finally {
        alternarCargador(false);
    }
}

// ALTERNAR CAMPOS DE PADRES
window.aplicacion.alternarCamposPadresEdit = function () {
    const categoria = document.getElementById('edit-categoria').value;
    const camposPadres = document.getElementById('edit-campos-padres');
    
    if (categoria === 'ACCES' || categoria === 'PAAD') {
        camposPadres.classList.remove('hidden');
    } else {
        camposPadres.classList.add('hidden');
    }
};

window.aplicacion.alternarCamposPadres = function () {
    const categoria = document.getElementById('reg-categoria').value;
    const camposPadres = document.getElementById('campos-padres');
    const entradaNombres = document.getElementById('reg-padres-nombres');
    const entradaCelulares = document.getElementById('reg-padres-celulares');
    if (categoria === 'ACCES' || categoria === 'PAAD') {
        camposPadres.classList.remove('hidden');
        entradaNombres.required = true;
        entradaCelulares.required = true;
    } else {
        camposPadres.classList.add('hidden');
        entradaNombres.required = false;
        entradaCelulares.required = false;
        entradaNombres.value = '';
        entradaCelulares.value = '';
    }
};

// LÓGICA DE UI PARA REUNIÓN
window.aplicacion.cargarReunionesParaAsistencia = async function () {
    const selector = document.getElementById('selector-reunion-asistencia');
    if (!selector) return;

    selector.innerHTML = '<option value="" disabled selected>Cargando reuniones...</option>';

    try {
        const [resAsistencias, resVisitas] = await Promise.all([
            fetch(`${URL_API}?sheet=Asistencias`),
            fetch(`${URL_API}?sheet=Visitas`)
        ]);

        let datos = [];
        if (resAsistencias.ok) {
            const asis = await resAsistencias.json();
            estadoApp.asistencias = asis; // Cachearlo para la validación
            datos = [...datos, ...asis];
        } else {
            estadoApp.asistencias = [];
        }

        if (resVisitas.ok) {
            const vis = await resVisitas.json();
            datos = [...datos, ...vis];
            // Añadir visitas al estado global también para validaciones globales/dashboard si es necesario
            const visitasNormalizadas = vis.map(v => ({
                ...v,
                categoria: 'Visita: ' + (v.tipo_visita || 'General'),
                esVisita: true
            }));
            estadoApp.asistencias = [...(estadoApp.asistencias || []), ...visitasNormalizadas];
        }

        if (datos.length === 0 && !resAsistencias.ok && !resVisitas.ok) throw new Error('Error al cargar datos');

        const reuniones = [...new Set(datos.filter(a => a.reunion).map(a => a.reunion))];

        selector.innerHTML = '<option value="" disabled selected>Selecciona una reunión</option>';
        selector.innerHTML += '<option value="NUEVA" class="font-bold text-blue-600">+ Crear nueva reunión...</option>';

        reuniones.reverse().forEach(r => {
            const opcion = document.createElement('option');
            opcion.value = r;
            opcion.textContent = r;
            selector.appendChild(opcion);
        });
    } catch (error) {
        console.error(error);
        selector.innerHTML = '<option value="" disabled selected>Error al cargar. Elige nueva.</option>';
        selector.innerHTML += '<option value="NUEVA" class="font-bold text-blue-600">+ Crear nueva reunión...</option>';
    }
};

window.aplicacion.cambiarModoReunion = function () {
    const selector = document.getElementById('selector-reunion-asistencia');
    const contenedorNueva = document.getElementById('contenedor-nueva-reunion');
    const entrada = document.getElementById('entrada-reunion-activa');

    if (selector && selector.value === 'NUEVA') {
        selector.classList.add('hidden');
        contenedorNueva.classList.remove('hidden');
        if (entrada) entrada.focus();
    }
};

window.aplicacion.cancelarNuevaReunion = function () {
    const selector = document.getElementById('selector-reunion-asistencia');
    const contenedorNueva = document.getElementById('contenedor-nueva-reunion');
    const entrada = document.getElementById('entrada-reunion-activa');

    if (selector && contenedorNueva) {
        contenedorNueva.classList.add('hidden');
        selector.classList.remove('hidden');
        selector.value = "";
        if (entrada) entrada.value = "";
    }
};

window.aplicacion.fijarReunion = function () {
    const selector = document.getElementById('selector-reunion-asistencia');
    const entrada = document.getElementById('entrada-reunion-activa');
    let nombreReunion = "";

    if (selector && selector.value && selector.value !== 'NUEVA' && !selector.classList.contains('hidden')) {
        nombreReunion = selector.value;
    } else if (entrada && !entrada.parentElement.classList.contains('hidden')) {
        nombreReunion = entrada.value.trim();
    }

    if (nombreReunion !== '') {
        estadoApp.reunionActiva = nombreReunion;
        actualizarUIAsistencia();
        mostrarNotificacion('Reunión fijada: ' + estadoApp.reunionActiva);
    } else {
        mostrarNotificacion('Selecciona o escribe el nombre de la reunión', 'error');
    }
};

window.aplicacion.limpiarReunion = function () {
    estadoApp.reunionActiva = null;
    actualizarUIAsistencia();

    // Restablecer el selector si existe
    const selector = document.getElementById('selector-reunion-asistencia');
    const contenedorNueva = document.getElementById('contenedor-nueva-reunion');
    if (selector) {
        selector.value = "";
        selector.classList.remove('hidden');
    }
    if (contenedorNueva) {
        contenedorNueva.classList.add('hidden');
    }
};

function actualizarUIAsistencia() {
    const visor = document.getElementById('visor-reunion-activa');
    const spanNombre = document.getElementById('nombre-reunion-activa');
    const selector = document.getElementById('selector-reunion-asistencia');
    const contenedorNueva = document.getElementById('contenedor-nueva-reunion');
    const botonFijar = document.querySelector('button[onclick="window.aplicacion.fijarReunion()"]');
    const contenedorBusqueda = document.getElementById('contenedor-busqueda-asistencia');
    const contenedorFormularioVisita = document.getElementById('contenedor-formulario-visita');

    if (!visor) return; // No estamos en la vista de asistencia ni de visita

    if (estadoApp.reunionActiva) {
        spanNombre.innerText = estadoApp.reunionActiva;
        visor.classList.remove('hidden');

        // Ocultar controles de fijar
        if (selector) selector.classList.add('hidden');
        if (contenedorNueva) contenedorNueva.classList.add('hidden');
        if (botonFijar) botonFijar.classList.add('hidden');

        if (contenedorBusqueda) contenedorBusqueda.classList.remove('opacity-50', 'pointer-events-none');
        if (contenedorFormularioVisita) contenedorFormularioVisita.classList.remove('opacity-50', 'pointer-events-none');
    } else {
        visor.classList.add('hidden');

        // Mostrar controles de fijar
        if (selector && !selector.classList.contains('hidden') === false && (!contenedorNueva || contenedorNueva.classList.contains('hidden'))) {
            selector.classList.remove('hidden');
        } else if (!selector) {
            // fallback
        }
        if (botonFijar) botonFijar.classList.remove('hidden');

        if (contenedorBusqueda) contenedorBusqueda.classList.add('opacity-50', 'pointer-events-none');
        if (contenedorFormularioVisita) contenedorFormularioVisita.classList.add('opacity-50', 'pointer-events-none');

        const buscarAsistencia = document.getElementById('buscar-asistencia');
        if (buscarAsistencia) buscarAsistencia.value = '';
        renderizarListaAsistencia();
    }
}

// LÓGICA DE REPORTES
async function obtenerAsistencias() {
    alternarCargador(true, 'Cargando reportes...');
    const selector = document.getElementById('selector-reunion-reporte');
    if (selector) selector.innerHTML = '<option value="" disabled selected>Cargando...</option>';

    try {
        const [resAsistencias, resVisitas] = await Promise.all([
            fetch(`${URL_API}?sheet=Asistencias`),
            fetch(`${URL_API}?sheet=Visitas`)
        ]);

        let datosAsistencias = [];
        let datosVisitas = [];

        if (resAsistencias.ok) datosAsistencias = await resAsistencias.json();
        if (resVisitas.ok) {
            const crudoVisitas = await resVisitas.json();
            datosVisitas = crudoVisitas.map(v => ({
                ...v,
                categoria: 'Visita: ' + (v.tipo_visita || 'General'),
                esVisita: true
            }));
        }

        if (datosAsistencias.length === 0 && datosVisitas.length === 0 && !resAsistencias.ok && !resVisitas.ok) {
            throw new Error('Error al cargar datos');
        }

        const datosCombinados = [...datosAsistencias, ...datosVisitas];
        estadoApp.asistencias = datosCombinados;

        // Poblar menú desplegable con reuniones únicas
        if (selector) {
            const reuniones = [...new Set(datosCombinados.filter(a => a.reunion).map(a => a.reunion))];

            if (reuniones.length === 0) {
                selector.innerHTML = '<option value="" disabled selected>No hay reuniones registradas</option>';
            } else {
                selector.innerHTML = '<option value="" disabled selected>Selecciona una reunión</option>';
                // Ordenar por defecto: últimas al final, por lo que invertimos para ver las más nuevas arriba
                reuniones.reverse().forEach(r => {
                    const opcion = document.createElement('option');
                    opcion.value = r;
                    opcion.textContent = r;
                    selector.appendChild(opcion);
                });
            }
        }
    } catch (error) {
        console.error(error);
        if (selector) selector.innerHTML = '<option value="" disabled selected>Error al cargar reuniones</option>';
        mostrarNotificacion('Error al obtener asistencias. Verifica tu conexión.', 'error');
    } finally {
        alternarCargador(false);
    }
}

window.aplicacion.renderizarTablaReporte = function () {
    const selector = document.getElementById('selector-reunion-reporte');
    const filtroGrupo = document.getElementById('filtro-grupo-reporte');
    const contenedor = document.getElementById('contenedor-resultados-reporte');
    const cuerpoTabla = document.getElementById('cuerpo-tabla-reporte');
    const spanConteo = document.getElementById('conteo-total-reporte');

    if (!selector || !selector.value) return;

    const reunionSeleccionada = selector.value;
    const tipoFiltro = filtroGrupo ? filtroGrupo.value : 'TODOS';

    let filtrados = estadoApp.asistencias.filter(a => a.reunion === reunionSeleccionada);

    if (tipoFiltro !== 'TODOS') {
        filtrados = filtrados.filter(a => {
            if (tipoFiltro === 'LIDERES_APOYO') return a.categoria === 'Líder' || a.categoria === 'Apoyo';
            if (tipoFiltro === 'ACCES') return a.categoria === 'ACCES';
            if (tipoFiltro === 'PAAD') return a.categoria === 'PAAD';
            if (tipoFiltro === 'VISITAS') return a.esVisita === true;
            return true;
        });
    }

    contenedor.classList.remove('hidden');
    spanConteo.textContent = filtrados.length;
    cuerpoTabla.innerHTML = '';

    if (filtrados.length === 0) {
        cuerpoTabla.innerHTML = `<tr><td colspan="3" class="px-4 py-4 text-center text-gray-500">No se encontraron asistentes para esta reunión.</td></tr>`;
        return;
    }

    filtrados.forEach(a => {
        let colorEtiqueta = 'bg-blue-100 text-blue-700'; // Default ACCES/PAAD
        if (a.categoria === 'Líder' || a.categoria === 'Apoyo') {
            colorEtiqueta = 'bg-purple-100 text-purple-700';
        } else if (a.esVisita) {
            colorEtiqueta = 'bg-orange-100 text-orange-700';
        }

        const fila = document.createElement('tr');
        fila.innerHTML = `
            <td class="px-4 py-3 font-medium text-gray-800">${a.nombre_completo || 'N/A'}</td>
            <td class="px-4 py-3"><span class="inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${colorEtiqueta}">${a.categoria || 'N/A'}</span></td>
            <td class="px-4 py-3 text-gray-500 text-xs">${a.fecha_hora || 'N/A'}</td>
        `;
        cuerpoTabla.appendChild(fila);
    });
};

// LÓGICA DEL DASHBOARD
window.aplicacion.renderizarDashboard = async function () {
    const listaCumpleanos = document.getElementById('lista-cumpleanos');
    const contadorCumpleanos = document.getElementById('contador-cumpleanos');
    const listaVisitas = document.getElementById('lista-visitas-recientes');
    const spanReunionVisita = document.getElementById('reunion-visitas-recientes');

    if (!listaCumpleanos || !listaVisitas) return;

    const hoy = new Date();
    const mesActual = hoy.getMonth() + 1; // 1-12
    const diaActual = hoy.getDate();

    // 1. Procesar Cumpleaños
    let cumpleanerosMes = [];
    if (estadoApp.miembros && estadoApp.miembros.length > 0) {
        cumpleanerosMes = estadoApp.miembros.filter(m => {
            if (!m.cumpleanos) return false;
            const partes = m.cumpleanos.split('-');
            if (partes.length === 3) {
                const mes = parseInt(partes[1], 10);
                return mes === mesActual;
            }
            return false;
        }).map(m => {
            const partes = m.cumpleanos.split('-');
            const dia = parseInt(partes[2], 10);
            const diasFaltantes = dia - diaActual; // negativo = ya pasó, 0 = hoy, positivo = próximo

            // Categorías claras
            const yaPasoMasDeUna = diasFaltantes < -7;       // > 7 días pasados → tachado gris
            const yaPasoReciente = diasFaltantes < 0 && diasFaltantes >= -7; // 1-7 días pasados → gris sin tachar
            const esHoy = diasFaltantes === 0;                // HOY → verde
            const esProximo = diasFaltantes > 0 && diasFaltantes <= 6; // próximos 6 días → azul

            return { ...m, diaCumple: dia, diasFaltantes, yaPasoMasDeUna, yaPasoReciente, esHoy, esProximo };
        }).sort((a, b) => a.diaCumple - b.diaCumple);
    }

    if (contadorCumpleanos) contadorCumpleanos.textContent = cumpleanerosMes.length;

    if (cumpleanerosMes.length === 0) {
        listaCumpleanos.innerHTML = '<div class="text-center p-2 text-gray-500 text-xs border border-dashed border-gray-200 rounded-lg">No hay cumpleaños este mes.</div>';
    } else {
        listaCumpleanos.innerHTML = '';
        cumpleanerosMes.forEach(m => {
            let estilosTexto = 'text-gray-500';
            let etiqueta = `Día ${m.diaCumple}`;
            let icono = '';
            let colorEtiqueta = 'bg-gray-100 text-gray-500';
            let colorFondo = 'bg-gray-50 border-gray-100';

            if (m.yaPasoMasDeUna) {
                // > 7 días pasados: tachado gris
                estilosTexto = 'text-gray-400 line-through';
                etiqueta = `Pasó (Día ${m.diaCumple})`;
                colorEtiqueta = 'bg-gray-100 text-gray-400';
                colorFondo = 'bg-gray-50 border-gray-100';
            } else if (m.yaPasoReciente) {
                // 1-7 días pasados: gris sin tachar
                estilosTexto = 'text-gray-500';
                etiqueta = `Pasó hace ${Math.abs(m.diasFaltantes)} día${Math.abs(m.diasFaltantes) > 1 ? 's' : ''}`;
                colorEtiqueta = 'bg-gray-200 text-gray-600';
                colorFondo = 'bg-gray-50 border-gray-200';
            } else if (m.esHoy) {
                // HOY: verde
                estilosTexto = 'text-green-700 font-bold';
                etiqueta = '¡ES HOY! 🎉';
                icono = '🎂';
                colorEtiqueta = 'bg-green-200 text-green-800';
                colorFondo = 'bg-green-50 border-green-300';
            } else if (m.esProximo) {
                // Próximos 6 días: azul
                estilosTexto = 'text-blue-700 font-semibold';
                etiqueta = `En ${m.diasFaltantes} día${m.diasFaltantes > 1 ? 's' : ''}`;
                icono = '🎂';
                colorEtiqueta = 'bg-blue-100 text-blue-700';
                colorFondo = 'bg-blue-50 border-blue-200';
            }

            const div = document.createElement('div');
            div.className = `flex justify-between items-center p-2 rounded border ${colorFondo}`;
            div.innerHTML = `
                <div class="flex items-center gap-2">
                    ${icono ? `<span>${icono}</span>` : ''}
                    <span class="font-medium text-sm ${estilosTexto}">${m.nombres.split(' ')[0]} ${m.apellidos.split(' ')[0]}</span>
                </div>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${colorEtiqueta}">${etiqueta}</span>
            `;
            listaCumpleanos.appendChild(div);
        });
    }

    // 2. Procesar Visitas
    if (!estadoApp.asistencias || estadoApp.asistencias.length === 0) {
        try {
            const [resAsistencias, resVisitas] = await Promise.all([
                fetch(`${URL_API}?sheet=Asistencias`),
                fetch(`${URL_API}?sheet=Visitas`)
            ]);
            let asis = [], vis = [];
            if (resAsistencias.ok) asis = await resAsistencias.json();
            if (resVisitas.ok) vis = await resVisitas.json();

            const visitasNormalizadas = vis.map(v => ({ ...v, categoria: 'Visita: ' + (v.tipo_visita || 'General'), esVisita: true }));
            estadoApp.asistencias = [...asis, ...visitasNormalizadas];
        } catch (e) {
            console.error('No se pudo cargar datos para visitas recientes', e);
        }
    }

    const todasLasVisitas = (estadoApp.asistencias || []).filter(a => a.esVisita && a.reunion);

    if (todasLasVisitas.length === 0) {
        spanReunionVisita.textContent = 'Ninguna';
        listaVisitas.innerHTML = '<div class="text-center p-2 text-gray-500 text-xs border border-dashed border-gray-200 rounded-lg">No hay visitas recientes.</div>';
    } else {
        const ultimaReunion = todasLasVisitas[todasLasVisitas.length - 1].reunion;
        spanReunionVisita.textContent = ultimaReunion;

        const visitasUltimaReunion = todasLasVisitas.filter(v => v.reunion === ultimaReunion);

        listaVisitas.innerHTML = '';
        visitasUltimaReunion.forEach(v => {
            const div = document.createElement('div');
            div.className = 'flex justify-between items-center bg-gray-50 p-2 rounded border border-gray-100';
            div.innerHTML = `
                <span class="font-medium text-sm text-gray-700 truncate max-w-[150px]">${v.nombre_completo}</span>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 truncate max-w-[100px]" title="Invitado por: ${v.invitado_por}">Inv: ${v.invitado_por}</span>
            `;
            listaVisitas.appendChild(div);
        });
    }
};
