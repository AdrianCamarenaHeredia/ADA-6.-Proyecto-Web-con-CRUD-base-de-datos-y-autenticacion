document.addEventListener("DOMContentLoaded", function() {
    
    // 1. Fecha Dinámica (Se ejecuta primero, sin esperar al servidor)
    const fechaElemento = document.getElementById('fechaActual');
    if (fechaElemento) {
        const fecha = new Date();
        const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        fechaElemento.innerText = fecha.toLocaleDateString('es-ES', opciones);
    }

    // 2. Cargar el resto de datos
    cargarDashboard();
});

async function cargarDashboard() {
    try {
        await checkSession(); 

        let carrito = JSON.parse(localStorage.getItem('carritoSurtir')) || [];
        const cartCount = document.getElementById('cartCount');
        if (cartCount) cartCount.innerText = carrito.length;

        const tablaAlertas = document.getElementById('tablaAlertas');
        if (!tablaAlertas) return;

        const response = await fetch('api_productos.php?action=low_stock');
        const productos = await response.json();
        tablaAlertas.innerHTML = '';

        if (!Array.isArray(productos) || productos.length === 0) {
            tablaAlertas.innerHTML = '<tr><td colspan="4" class="text-center text-success py-3"><i class="fas fa-check-circle me-2"></i> Todo el inventario está en orden (Sin alertas).</td></tr>';
            return;
        }

        productos.forEach(p => {
            // Comparación estricta convirtiendo a String para evitar bugs
            const enCarrito = carrito.some(item => String(item.id) === String(p.id));
            
            const btnCarrito = enCarrito 
                ? `<button class="btn btn-sm btn-success" disabled><i class="fas fa-check"></i> En Carrito</button>`
                : `<button class="btn btn-sm btn-warning text-dark fw-bold btn-add-cart" data-id="${p.id}" data-nombre="${p.nombre}"><i class="fas fa-cart-plus"></i> Surtir</button>`;

            tablaAlertas.innerHTML += `
                <tr>
                    <td>${p.nombre}</td>
                    <td class='text-danger fw-bold fs-5'>${p.stock}</td>
                    <td>${p.stock_minimo}</td>
                    <td>
                        ${btnCarrito}
                        <a href='movimientos.html?producto_id=${p.id}' class='btn btn-sm btn-outline-primary ms-1' title="Surtir solo este">
                            <i class="fas fa-bolt"></i>
                        </a>
                    </td>
                </tr>`;
        });

        // Asignar el evento click a los botones recién creados
        document.querySelectorAll('.btn-add-cart').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = String(this.getAttribute('data-id'));
                const nombre = this.getAttribute('data-nombre');
                agregarAlCarrito(id, nombre);
            });
        });

    } catch (error) {
        console.error(error);
    }
}

window.agregarAlCarrito = function(id, nombre) {
    let carrito = JSON.parse(localStorage.getItem('carritoSurtir')) || [];
    if (!carrito.some(item => String(item.id) === String(id))) {
        carrito.push({ id: String(id), nombre: nombre });
        localStorage.setItem('carritoSurtir', JSON.stringify(carrito));
        location.reload(); 
    }
};

window.irASurtirCarrito = function() {
    let carrito = JSON.parse(localStorage.getItem('carritoSurtir')) || [];
    if (carrito.length === 0) {
        alert("El carrito está vacío.");
        return;
    }
    window.location.href = 'movimientos.html?cart=true';
};

// Calculadora
window.calcInput = function(val) { let d = document.getElementById('calcDisplay'); if(d) d.value = (d.value === "0" || d.value === "Error") ? val : d.value + val; };
window.calcClear = function() { let d = document.getElementById('calcDisplay'); if(d) d.value = "0"; };
window.calcCalculate = function() { let d = document.getElementById('calcDisplay'); if(d) { try { d.value = new Function("return " + d.value)(); } catch (e) { d.value = "Error"; } } };