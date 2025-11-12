document.getElementById('logout-button').addEventListener('click', async function () { 
    try {
        const response = await authUtils.authenticatedFetch(`${API_URL}/apis/logout`, {
            method: 'POST'
        });
        if (response && response.ok) {
            // 🔑 Limpiar token almacenado
            authUtils.clearToken();
            alert('Logout exitoso');
            window.location.href = './login.html';
        } else {
            const errorData = response ? await response.json() : { message: 'Error desconocido' };
            alert(`Error en el logout: ${errorData.message}`);
        }
    } catch (error) {
        console.error('Error en la solicitud:', error);
        // En caso de error, limpiar de todas formas
        authUtils.clearToken();
        alert('Sesión cerrada localmente');
        window.location.href = './login.html';
    }
});

document.addEventListener('DOMContentLoaded', () => {
    fetchUserInfo();
    fetchRooms();
});

function fetchUserInfo() {
    authUtils.authenticatedFetch(`${API_URL}/apis/`, {
        method: 'GET'
    })
    .then(handleResponse)
    .then(data => {
        if (!data.error) {
            const userInfo = `
                <strong>ID:</strong> ${data.data.id}<br>
                <strong>Nombre:</strong> ${data.data.name}<br>
                <strong>Email:</strong> ${data.data.email}
            `;
            document.getElementById('user-info').innerHTML = userInfo;
        } else {
            document.getElementById('user-info').innerHTML = 'No se pudo cargar la información del usuario.';
        }
    })
    .catch(error => {
        console.error('Hubo un problema con la operación fetch:', error);
        document.getElementById('user-info').innerHTML = 'Error al cargar los datos.';
    });
}

function fetchRooms() {
    authUtils.authenticatedFetch(`${API_URL}/apis/sala`, {
        method: 'GET'
    })
    .then(handleResponse)
    .then(data => {
        const roomsBody = document.getElementById('rooms-body');
        roomsBody.innerHTML = '';
        if (!data.error && data.data.length > 0) {
            data.data.forEach(room => {
                const row = createRoomRow(room);
                roomsBody.appendChild(row);
            });            
        } else {
            roomsBody.innerHTML = '<tr><td colspan="4">No se encontraron salas.</td></tr>';
        }
    })
    .catch(error => {
        console.error('Hubo un problema con la operación fetch para salas:', error);
        const roomsBody = document.getElementById('rooms-body');
        roomsBody.innerHTML = '<tr><td colspan="4">Error al cargar las salas.</td></tr>';
    });
}

document.getElementById('view-shared-rooms-button').addEventListener('click', () => {
    fetchSharedRooms();
});

function fetchSharedRooms() {
    authUtils.authenticatedFetch(`${API_URL}/apis/userSala/`, {
        method: 'GET'
    })
    .then(handleResponse)
    .then(data => {
        const roomsBody = document.getElementById('rooms-body');
        roomsBody.innerHTML = '';
        if (!data.error && data.data.length > 0) {
            data.data.forEach(room => {
                const id = encodeURIComponent(room.id);
                const title = encodeURIComponent(room.title || '');
                const description = encodeURIComponent(room.description || '');
                const url = `pizarra.html?id=${id}&title=${title}&description=${description}`;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><a href="${url}" style="color: white; font-size: 18px;">${room.id}</a></td>
                    <td><a href="${url}" style="color: white; font-size: 18px;">${room.title}</a></td>
                    <td><a href="${url}" style="color: white; font-size: 18px;">${room.description}</a></td>
                `;
                roomsBody.appendChild(row);
            });   
        } else {
            roomsBody.innerHTML = '<tr><td colspan="4">No se encontraron salas compartidas.</td></tr>';
        }
    })
    .catch(error => {
        console.error('Hubo un problema con la operación fetch para salas compartidas:', error);
        const roomsBody = document.getElementById('rooms-body');
        roomsBody.innerHTML = '<tr><td colspan="4">Error al cargar las salas compartidas.</td></tr>';
    });
}

function handleResponse(response) {
    if (!response.ok) {
        throw new Error('Network response was not ok: ' + response.statusText);
    }
    return response.json();
}

// Función para exportar a Spring Boot
async function exportarSpringBoot(salaId) {
    if (!confirm('¿Desea exportar este proyecto a Spring Boot?')) {
        return;
    }

    try {
        const response = await authUtils.authenticatedFetch(`${API_URL}/apis/crearPagina/exportarSpringBoot/${salaId}`, {
            method: 'POST'
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `proyecto_springboot_${salaId}.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            alert('Proyecto Spring Boot exportado exitosamente');
        } else {
            const error = await response.json();
            alert(`Error al exportar: ${error.error || error.mensaje || 'Error desconocido'}`);
        }
    } catch (error) {
        console.error('Error exportando Spring Boot:', error);
        alert(`Error de red: ${error.message}`);
    }
}

// Función para exportar a Flutter
async function exportarFlutter(salaId) {
    if (!confirm('¿Desea exportar este proyecto a Flutter?\n\nEsto generará una aplicación móvil completa con CRUD para todas las entidades.')) {
        return;
    }

    // Mostrar indicador de carga
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'loading-export';
    loadingDiv.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 9999;';
    loadingDiv.innerHTML = '<div style="background: white; padding: 30px; border-radius: 10px; text-align: center;"><h2>🚀 Generando proyecto Flutter...</h2><p>Esto puede tomar unos momentos</p><div class="spinner"></div></div>';
    document.body.appendChild(loadingDiv);

    try {
        const response = await authUtils.authenticatedFetch(`${API_URL}/apis/crearPagina/exportarFlutter/${salaId}`, {
            method: 'POST'
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `proyecto_flutter_${salaId}.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            // Mostrar mensaje de éxito con instrucciones
            alert(`✅ Proyecto Flutter exportado exitosamente!\n\n` +
                  `📦 Archivo descargado: proyecto_flutter_${salaId}.zip\n\n` +
                  `📱 Pasos para ejecutar:\n` +
                  `⚠️ 0. PRIMERO: Descomprime y ejecuta:\n` +
                  `   cd carpeta_proyecto\n` +
                  `   flutter create .\n` +
                  `   flutter pub get\n` +
                  `   (Inicializa Android/iOS/Web - solo una vez)\n\n` +
                  `1. Exporta y ejecuta el Spring Boot (puerto 8080)\n` +
                  `2. Edita lib/config/api_config.dart con la URL correcta\n` +
                  `3. Ejecuta: flutter run\n\n` +
                  `� Lee "⚠️ LEER_PRIMERO.txt" para instrucciones detalladas\n\n` +
                  `⚠️ El Flutter consume Spring Boot (8080), NO Node.js (3000)`);
        } else {
            const error = await response.json();
            alert(`❌ Error al exportar: ${error.error || error.mensaje || 'Error desconocido'}`);
        }
    } catch (error) {
        console.error('Error exportando Flutter:', error);
        alert(`❌ Error de red: ${error.message}`);
    } finally {
        // Remover indicador de carga
        const loading = document.getElementById('loading-export');
        if (loading) {
            loading.remove();
        }
    }
}

function createRoomRow(room) {
    const row = document.createElement('tr');
    row.innerHTML = `
        <td><a href="pizarra.html?id=${room.id}" style="color: white; font-size: 18px;">${room.id}</a></td>
        <td><a href="pizarra.html?id=${room.id}" style="color: white; font-size: 18px;">${room.title}</a></td>
        <td><a href="pizarra.html?id=${room.id}" style="color: white; font-size: 18px;">${room.description}</a></td>
        <td>
            <button class="action-button edit-button" onclick="editRoom(${room.id})">Editar</button>
            <button class="action-button delete-button" onclick="deleteRoom(${room.id})">Eliminar</button>
            <button class="action-button invite-button" onclick="inviteToRoom(${room.id})">Invitar</button>
            <button class="action-button export-button" onclick="exportarSpringBoot(${room.id})" style="background: #28a745;">📦 Spring Boot</button>
            <button class="action-button export-button" onclick="exportarFlutter(${room.id})" style="background: #0175c2;">📱 Flutter</button>
        </td>
    `;
    return row;
}
