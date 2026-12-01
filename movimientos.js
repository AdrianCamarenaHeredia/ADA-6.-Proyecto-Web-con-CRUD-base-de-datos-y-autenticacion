let listaMovimientos = []; 
let globalProductos = [];

document.addEventListener("DOMContentLoaded", async function() {
    try {
        await checkSession(); 
        
        const selectProductos = document.getElementById('selectProductos');
        const tipoMovimiento = document.getElementById('tipoMovimiento');
        const divDistribuidor = document.getElementById('divDistribuidor');
        const distGlobalEl = document.getElementById('distribuidorGlobal');

        await recargarListaProductos();

        // 1. Revisar si venimos del carrito o directo
        const urlParams = new URLSearchParams(window.location.search);
        
        if (urlParams.get('cart') === 'true') {
            let carrito = JSON.parse(localStorage.getItem('carritoSurtir')) || [];
            if (carrito.length > 0) {
                carrito.forEach(c => agregarItem(c.id, c.nombre, 1));
                localStorage.removeItem('carritoSurtir');
                
                if(tipoMovimiento) {
                    tipoMovimiento.value = 'entrada';
                    if(divDistribuidor) divDistribuidor.style.display = 'block';
                    renderizarTablaLista(); 
                }
            }
        } else {
            const prodId = urlParams.get('producto_id');
            if (prodId) {
                const prod = globalProductos.find(p => String(p.id) === String(prodId));
                if (prod) {
                    agregarItem(prod.id, prod.nombre, 1);
                    if(tipoMovimiento) {
                        tipoMovimiento.value = 'entrada';
                        if(divDistribuidor) divDistribuidor.style.display = 'block';
                        renderizarTablaLista();
                    }
                }
            }
        }

        // 2. Eventos de UI
        if (tipoMovimiento && divDistribuidor) {
            tipoMovimiento.addEventListener('change', function() {
                divDistribuidor.style.display = (this.value === 'entrada') ? 'block' : 'none';
                renderizarTablaLista();
            });
        }

        // EVENTO: Cambiar el Distribuidor Global afecta a los que NO tienen el check
        if (distGlobalEl) {
            distGlobalEl.addEventListener('change', function() {
                const nuevoDist = this.value;
                listaMovimientos.forEach(item => {
                    if (!item.mantenerDist) {
                        item.configDist = [{ nombre: nuevoDist, cantidad: item.cantidad }];
                    }
                });
                renderizarTablaLista();
            });
        }

        cargarHistorial();

    } catch (e) { console.error("Error general:", e); }
});

async function recargarListaProductos() {
    try {
        const res = await fetch('api_productos.php?action=list');
        globalProductos = await res.json();
        const select = document.getElementById('selectProductos');
        if (select && Array.isArray(globalProductos)) {
            select.innerHTML = '<option value="">Buscar producto...</option>';
            globalProductos.forEach(p => {
                select.innerHTML += `<option value='${p.id}'>${p.nombre} (Stock: ${p.stock})</option>`;
            });
        }
    } catch (e) { console.error(e); }
}

window.agregarProductoALista = function() {
    const select = document.getElementById('selectProductos');
    if (!select || !select.value) return alert("Selecciona un producto.");
    
    const prod = globalProductos.find(p => String(p.id) === String(select.value));
    const existente = listaMovimientos.find(i => String(i.id) === String(prod.id));
    
    if (existente) existente.cantidad++;
    else agregarItem(prod.id, prod.nombre, 1);
    
    select.value = ""; 
    renderizarTablaLista();
};

function agregarItem(id, nombre, cant) {
    // AL CREAR, EL CHECKBOX DE MANTENER ES FALSO POR DEFECTO
    const distActual = document.getElementById('distribuidorGlobal') ? document.getElementById('distribuidorGlobal').value : 'Ninguno';
    
    listaMovimientos.push({
        id: String(id),
        nombre: nombre,
        cantidad: cant,
        mantenerDist: false, 
        configDist: [{ nombre: distActual, cantidad: cant }] 
    });
}

function renderizarTablaLista() {
    const tbody = document.querySelector('#tablaListaProductos tbody');
    if (!tbody) return;
    
    const tipoEl = document.getElementById('tipoMovimiento');
    const tipo = tipoEl ? tipoEl.value : '';
    const distGlobalEl = document.getElementById('distribuidorGlobal');
    const distGlobal = distGlobalEl ? distGlobalEl.value : 'Ninguno';

    tbody.innerHTML = '';
    
    listaMovimientos.forEach((item, index) => {
        let distAsignado = '-';
        if (tipo === 'entrada') {
            if (item.mantenerDist) {
                distAsignado = item.configDist.map(d => `${d.nombre}(${d.cantidad})`).join(', ');
            } else {
                distAsignado = distGlobal;
            }
        }

        tbody.innerHTML += `
            <tr>
                <td>${item.nombre}</td>
                <td><input type="number" class="form-control form-control-sm" min="1" value="${item.cantidad}" onchange="cambiarCantidad(${index}, this.value)"></td>
                <td>
                    <span class="badge bg-secondary">${distAsignado}</span>
                    ${tipo === 'entrada' ? `<button type="button" class="btn btn-sm btn-outline-secondary ms-2" onclick="abrirConfigModal(${index})"><i class="fas fa-cog"></i></button>` : ''}
                </td>
                <td><button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarItem(${index})"><i class="fas fa-trash"></i></button></td>
            </tr>
        `;
    });
}

window.cambiarCantidad = function(index, nuevaCant) {
    listaMovimientos[index].cantidad = parseInt(nuevaCant);
    if (!listaMovimientos[index].mantenerDist) {
        const distGlobalEl = document.getElementById('distribuidorGlobal');
        listaMovimientos[index].configDist = [{ nombre: distGlobalEl ? distGlobalEl.value : 'Ninguno', cantidad: parseInt(nuevaCant) }];
    }
    renderizarTablaLista();
};

window.eliminarItem = function(index) {
    listaMovimientos.splice(index, 1);
    renderizarTablaLista();
};

let indexEditando = -1;

window.abrirConfigModal = function(index) {
    indexEditando = index;
    const item = listaMovimientos[index];
    
    document.getElementById('modalNombreProd').innerText = item.nombre;
    document.getElementById('totalRequerido').innerText = item.cantidad;
    document.getElementById('checkMantenerDist').checked = item.mantenerDist; 
    
    const tbody = document.querySelector('#tablaSplit tbody');
    tbody.innerHTML = '';
    
    if (item.configDist.length === 0) {
        const distGlobalEl = document.getElementById('distribuidorGlobal');
        item.configDist = [{ nombre: distGlobalEl ? distGlobalEl.value : 'Ninguno', cantidad: item.cantidad }];
    }

    item.configDist.forEach(d => agregarFilaSplitUI(d.nombre, d.cantidad));
    
    actualizarSumaSplit();
    new bootstrap.Modal(document.getElementById('modalConfigProducto')).show();
};

window.agregarFilaSplit = function() { agregarFilaSplitUI('Ninguno', 0); };

function agregarFilaSplitUI(nombre, cantidad) {
    const tbody = document.querySelector('#tablaSplit tbody');
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td>
            <select class="form-select form-select-sm select-dist-split">
                <option value="Ninguno" ${nombre === 'Ninguno' ? 'selected' : ''}>Ninguno</option>
                <option value="Distribuidora Escolar S.A." ${nombre === 'Distribuidora Escolar S.A.' ? 'selected' : ''}>Distribuidora Escolar S.A.</option>
                <option value="Papeles del Norte" ${nombre === 'Papeles del Norte' ? 'selected' : ''}>Papeles del Norte</option>
            </select>
        </td>
        <td><input type="number" class="form-control form-control-sm input-cant-split" value="${cantidad}" min="0" onchange="actualizarSumaSplit()"></td>
        <td><button type="button" class="btn btn-sm btn-danger" onclick="this.closest('tr').remove(); actualizarSumaSplit()"><i class="fas fa-times"></i></button></td>
    `;
    tbody.appendChild(tr);
}

window.actualizarSumaSplit = function() {
    let total = 0;
    document.querySelectorAll('.input-cant-split').forEach(input => total += parseInt(input.value) || 0);
    document.getElementById('totalAsignado').innerText = total;
};

window.guardarConfigProducto = function() {
    const item = listaMovimientos[indexEditando];
    const checkMantener = document.getElementById('checkMantenerDist').checked;
    
    let nuevaConfig = [];
    document.querySelectorAll('#tablaSplit tbody tr').forEach(tr => {
        const dist = tr.querySelector('.select-dist-split').value;
        const cant = parseInt(tr.querySelector('.input-cant-split').value);
        if (cant > 0) nuevaConfig.push({ nombre: dist, cantidad: cant });
    });

    if (nuevaConfig.reduce((sum, d) => sum + d.cantidad, 0) !== item.cantidad) {
        return alert("La suma de las cantidades debe ser igual a la cantidad total del producto.");
    }

    item.mantenerDist = checkMantener;
    item.configDist = nuevaConfig;
    
    bootstrap.Modal.getInstance(document.getElementById('modalConfigProducto')).hide();
    renderizarTablaLista();
};

document.getElementById('formMovimiento').addEventListener('submit', async function(e) {
    e.preventDefault();
    if (listaMovimientos.length === 0) return alert("Agrega productos.");
    
    const tipo = document.getElementById('tipoMovimiento').value;
    if (!tipo) return alert("Selecciona tipo de movimiento.");

    if (tipo === 'salida') {
        for (let item of listaMovimientos) {
            const prodOriginal = globalProductos.find(p => String(p.id) === String(item.id));
            if (item.cantidad > prodOriginal.stock) {
                return alert(`No puedes sacar ${item.cantidad} de ${item.nombre}. Solo hay ${prodOriginal.stock} en stock.`);
            }
        }
    }

    let itemsAEnviar = [];
    listaMovimientos.forEach(item => {
        if (tipo === 'entrada') {
            if (item.mantenerDist) {
                item.configDist.forEach(c => itemsAEnviar.push({ id: item.id, cantidad: c.cantidad, distribuidor: c.nombre }));
            } else {
                const distGlobal = document.getElementById('distribuidorGlobal').value;
                itemsAEnviar.push({ id: item.id, cantidad: item.cantidad, distribuidor: distGlobal });
            }
        } else {
            itemsAEnviar.push({ id: item.id, cantidad: item.cantidad, distribuidor: 'Ninguno' });
        }
    });

    const btnSubmit = document.getElementById('btnSubmit');
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = 'Procesando...';

    try {
        for (let p of itemsAEnviar) {
            await fetch('api_movimientos.php?action=create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tipo: tipo, distribuidor: p.distribuidor, items: [{ id: p.id, cantidad: p.cantidad }] })
            });
        }
        alert("Registrado con éxito.");
        listaMovimientos = [];
        renderizarTablaLista();
        cargarHistorial();
        await recargarListaProductos();
    } catch (error) {
        alert("Error al procesar.");
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '<i class="fas fa-save me-2"></i> Procesar Movimiento';
    }
});

async function cargarHistorial() {
    const tbody = document.getElementById('tablaMovimientos');
    if (!tbody) return;

    try {
        const res = await fetch('api_movimientos.php?action=list');
        const movimientos = await res.json();
        
        if (!Array.isArray(movimientos)) {
            tbody.innerHTML = '<tr><td colspan="3" class="text-center text-danger">Error de sesión o conexión.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        if (movimientos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">Sin movimientos.</td></tr>';
            return;
        }

        movimientos.slice(0, 10).forEach(m => {
            const badge = m.tipo === 'entrada' ? 'text-success' : 'text-danger';
            const signo = m.tipo === 'entrada' ? '+' : '-';
            tbody.innerHTML += `
                <tr>
                    <td class="small">${m.producto}</td>
                    <td class="${badge} fw-bold">${signo}${m.cantidad}</td>
                    <td class="small">${m.distribuidor}</td>
                </tr>`;
        });
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="3" class="text-center text-danger">Error de conexión.</td></tr>';
    }
}